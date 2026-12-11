import {
  askingInstructions,
  askingRequest,
  parseAnswer,
  type Answer,
} from '../../features/asking/question';
import { costUsd, isPeak, readTokenUsage, type UsageRecord } from '../../features/reading/usage';
import type { Locale } from '../../i18n/i18n';
import { deepSeekSettings, type DeepSeekSettings } from './document-reader';

export type AnswerFailure = 'unavailable' | 'declined' | 'failed';

export type AnswerOutcome =
  | { readonly ok: true; readonly answer: Answer }
  | { readonly ok: false; readonly reason: AnswerFailure };

export interface AnswerResult {
  readonly outcome: AnswerOutcome;
  readonly usage: UsageRecord | null;
}

export interface QuestionInput {
  readonly question: string;
  readonly snapshot: string;
  readonly documentIds: ReadonlySet<string>;
  readonly locale: Locale;
}

const unavailableStatuses = new Set([401, 402, 403]);

export const answerQuestion = async (
  input: QuestionInput,
  settings: DeepSeekSettings = deepSeekSettings(),
): Promise<AnswerResult> => {
  const apiKey = settings.apiKey?.trim() ?? '';
  if (apiKey === '') {
    return { outcome: { ok: false, reason: 'unavailable' }, usage: null };
  }
  const started = settings.clock();
  let response: Response;
  try {
    response = await settings.fetcher(`${settings.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.model,
        thinking: { type: 'disabled' },
        temperature: 0,
        max_tokens: 400,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: askingInstructions(input.locale) },
          { role: 'user', content: askingRequest(input.snapshot, input.question) },
        ],
      }),
    });
  } catch {
    return { outcome: { ok: false, reason: 'failed' }, usage: null };
  }
  if (!response.ok) {
    return {
      outcome: {
        ok: false,
        reason: unavailableStatuses.has(response.status) ? 'unavailable' : 'failed',
      },
      usage: null,
    };
  }
  const body = (await response.json().catch(() => ({}))) as {
    model?: unknown;
    usage?: unknown;
    choices?: readonly { finish_reason?: unknown; message?: { content?: unknown } }[];
  };
  const finished = settings.clock();
  const tokens = readTokenUsage(body.usage);
  const model = typeof body.model === 'string' ? body.model : settings.model;
  const choice = body.choices?.[0];
  let outcome: AnswerOutcome;
  if (choice?.finish_reason === 'content_filter') {
    outcome = { ok: false, reason: 'declined' };
  } else {
    let parsed: unknown;
    try {
      parsed =
        typeof choice?.message?.content === 'string' ? JSON.parse(choice.message.content) : null;
    } catch {
      parsed = null;
    }
    const answer = parseAnswer(parsed, input.documentIds);
    outcome = answer === null ? { ok: false, reason: 'failed' } : { ok: true, answer };
  }
  return {
    outcome,
    usage: {
      provider: 'deepseek',
      model,
      purpose: 'answer_question',
      outcome: outcome.ok ? 'ok' : outcome.reason === 'declined' ? 'declined' : 'failed',
      tokens,
      costUsd: costUsd(tokens, model, started),
      peak: isPeak(started),
      durationMs: Math.max(finished.getTime() - started.getTime(), 0),
    },
  };
};
