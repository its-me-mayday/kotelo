import type { FamilyMember } from '../../features/documents/detail';
import {
  parseProposal,
  readableKind,
  readingInstructions,
  readingRequest,
  type Proposal,
  type ReadingRefusal,
} from '../../features/reading/proposal';
import { costUsd, isPeak, readTokenUsage, type UsageRecord } from '../../features/reading/usage';
import type { Locale } from '../../i18n/i18n';

export type ReadingFailure = ReadingRefusal | 'unavailable' | 'declined' | 'failed';

export type ReadingOutcome =
  | { readonly ok: true; readonly proposal: Proposal }
  | { readonly ok: false; readonly reason: ReadingFailure };

export interface ReadingResult {
  readonly outcome: ReadingOutcome;
  readonly usage: UsageRecord | null;
}

export interface ReadingInput {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly type: string;
  readonly name: string;
  readonly members: readonly FamilyMember[];
  readonly locale: Locale;
  readonly today: string;
}

export interface DeepSeekSettings {
  readonly apiKey: string | undefined;
  readonly baseUrl: string;
  readonly model: string;
  readonly fetcher: typeof fetch;
  readonly clock: () => Date;
}

export const deepSeekSettings = (): DeepSeekSettings => ({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseUrl: process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com',
  model: process.env.OIVA_MODEL ?? 'deepseek-flash',
  fetcher: fetch,
  clock: () => new Date(),
});

class ProviderError extends Error {
  constructor(readonly status: number) {
    super(`deepseek answered ${String(status)}`);
  }
}

const unavailableStatuses = new Set([401, 402, 403]);

const failure = (reason: ReadingFailure): ReadingOutcome => ({ ok: false, reason });

export const readDocument = async (
  input: ReadingInput,
  settings: DeepSeekSettings = deepSeekSettings(),
): Promise<ReadingResult> => {
  const readable = readableKind(input.type, input.bytes.byteLength);
  if (!readable.ok) {
    return { outcome: readable, usage: null };
  }
  const apiKey = settings.apiKey?.trim() ?? '';
  if (apiKey === '') {
    return { outcome: failure('unavailable'), usage: null };
  }
  const call = (path: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    headers.set('Authorization', `Bearer ${apiKey}`);
    return settings.fetcher(`${settings.baseUrl}${path}`, { ...init, headers });
  };

  const started = settings.clock();
  let uploaded: string | null = null;
  try {
    let documentPart: Record<string, unknown>;
    if (readable.kind === 'pdf') {
      const form = new FormData();
      form.set('purpose', 'text_recognition');
      form.set(
        'file',
        new Blob([input.bytes], { type: 'application/pdf' }),
        input.name || 'document.pdf',
      );
      const upload = await call('/files', { method: 'POST', body: form });
      if (!upload.ok) {
        throw new ProviderError(upload.status);
      }
      const file = (await upload.json()) as { id?: unknown };
      if (typeof file.id !== 'string') {
        throw new ProviderError(502);
      }
      uploaded = file.id;
      documentPart = { type: 'file', file_id: uploaded };
    } else {
      documentPart = {
        type: 'image_url',
        image_url: {
          url: `data:${input.type};base64,${Buffer.from(input.bytes).toString('base64')}`,
          detail: 'high',
        },
      };
    }

    const response = await call('/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.model,
        thinking: { type: 'disabled' },
        temperature: 0,
        max_tokens: 600,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: readingInstructions(input.locale) },
          {
            role: 'user',
            content: [
              documentPart,
              { type: 'text', text: readingRequest(input.members, input.today) },
            ],
          },
        ],
      }),
    });
    if (!response.ok) {
      throw new ProviderError(response.status);
    }
    const body = (await response.json()) as {
      model?: unknown;
      usage?: unknown;
      choices?: readonly { finish_reason?: unknown; message?: { content?: unknown } }[];
    };
    const finished = settings.clock();
    const tokens = readTokenUsage(body.usage);
    const model = typeof body.model === 'string' ? body.model : settings.model;
    const choice = body.choices?.[0];
    let outcome: ReadingOutcome;
    if (choice?.finish_reason === 'content_filter') {
      outcome = failure('declined');
    } else if (choice?.finish_reason !== 'stop' || typeof choice.message?.content !== 'string') {
      outcome = failure('failed');
    } else {
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(choice.message.content);
      } catch {
        parsed = null;
      }
      const proposal = parseProposal(parsed, input.members);
      outcome = proposal === null ? failure('failed') : { ok: true, proposal };
    }
    return {
      outcome,
      usage: {
        provider: 'deepseek',
        model,
        purpose: 'read_document',
        outcome: outcome.ok ? 'ok' : outcome.reason === 'declined' ? 'declined' : 'failed',
        tokens,
        costUsd: costUsd(tokens, model, started),
        peak: isPeak(started),
        durationMs: Math.max(finished.getTime() - started.getTime(), 0),
      },
    };
  } catch (error) {
    const unavailable = error instanceof ProviderError && unavailableStatuses.has(error.status);
    return { outcome: failure(unavailable ? 'unavailable' : 'failed'), usage: null };
  } finally {
    if (uploaded !== null) {
      await call(`/files/${encodeURIComponent(uploaded)}`, { method: 'DELETE' }).catch(
        () => undefined,
      );
    }
  }
};
