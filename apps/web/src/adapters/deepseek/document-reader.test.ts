import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  deepSeekSettings,
  readDocument,
  type DeepSeekSettings,
  type ReadingInput,
} from './document-reader';

const input: ReadingInput = {
  bytes: new TextEncoder().encode('%PDF-1.4'),
  type: 'application/pdf',
  name: 'carta.pdf',
  members: [{ id: 'm-luca', displayName: 'Luca', hasAccount: true, birthDate: null }],
  locale: 'it',
  today: '2026-12-11',
};

const answer = {
  title: 'Carta d’identità Luca',
  category: 'identity',
  subject: 'Luca',
  sensitive: true,
  issued_on: '2019-05-02',
  expires_on: '2029-05-02',
  payment: null,
  summary: 'Carta d’identità elettronica.',
  confidence: 'high',
};

const completion = (overrides: Record<string, unknown> = {}, content = JSON.stringify(answer)) => ({
  model: 'deepseek-flash',
  choices: [{ finish_reason: 'stop', message: { content } }],
  usage: {
    prompt_tokens: 900,
    prompt_cache_hit_tokens: 640,
    prompt_cache_miss_tokens: 260,
    completion_tokens: 120,
  },
  ...overrides,
});

interface Call {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: unknown;
}

const server = (
  routes: Partial<Record<'upload' | 'chat' | 'delete', () => Response | Promise<Response>>>,
) => {
  const calls: Call[] = [];
  const fetcher = vi.fn((url: string, init: RequestInit) => {
    const method = init.method ?? 'GET';
    calls.push({
      url,
      method,
      headers: new Headers(init.headers),
      body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body,
    });
    if (url.endsWith('/files') && method === 'POST') {
      return Promise.resolve(routes.upload?.() ?? Response.json({ id: 'file-api-1' }));
    }
    if (url.endsWith('/chat/completions')) {
      return Promise.resolve(routes.chat?.() ?? Response.json(completion()));
    }
    return Promise.resolve(routes.delete?.() ?? Response.json({ deleted: true }));
  });
  let tick = Date.parse('2026-12-12T12:00:00Z');
  const settings: DeepSeekSettings = {
    apiKey: 'sk-test',
    baseUrl: 'https://deepseek.test',
    model: 'deepseek-flash',
    fetcher: fetcher as unknown as typeof fetch,
    clock: () => {
      tick += 1500;
      return new Date(tick);
    },
  };
  return { calls, settings };
};

describe('readDocument', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('uploads a pdf for text recognition, reads it, deletes it and prices the call', async () => {
    const { calls, settings } = server({});

    const result = await readDocument(input, settings);

    expect(result.outcome).toMatchObject({
      ok: true,
      proposal: { subjectId: 'm-luca', visibility: 'personal' },
    });
    expect(calls.map((call) => `${call.method} ${call.url}`)).toEqual([
      'POST https://deepseek.test/files',
      'POST https://deepseek.test/chat/completions',
      'DELETE https://deepseek.test/files/file-api-1',
    ]);
    expect(calls[0]?.headers.get('Authorization')).toBe('Bearer sk-test');
    expect(calls[1]?.headers.get('Content-Type')).toBe('application/json');
    const upload = calls[0]?.body as FormData;
    expect(upload.get('purpose')).toBe('text_recognition');
    expect((upload.get('file') as File).name).toBe('carta.pdf');
    expect(calls[1]?.body).toMatchObject({
      model: 'deepseek-flash',
      thinking: { type: 'disabled' },
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system' },
        { role: 'user', content: [{ type: 'file', file_id: 'file-api-1' }, { type: 'text' }] },
      ],
    });
    expect(result.usage).toEqual({
      provider: 'deepseek',
      model: 'deepseek-flash',
      purpose: 'read_document',
      outcome: 'ok',
      tokens: { cachedInput: 640, uncachedInput: 260, output: 120 },
      costUsd: 0.00011292,
      peak: false,
      durationMs: 1500,
    });
  });

  it('sends images inline at high detail', async () => {
    const { calls, settings } = server({});

    await readDocument({ ...input, type: 'image/png', name: 'scan.png' }, settings);

    expect(calls).toHaveLength(1);
    expect(JSON.stringify(calls[0]?.body)).toContain(
      '"image_url":{"url":"data:image/png;base64,JVBERi0xLjQ=","detail":"high"}',
    );
  });

  it('does not call deepseek for files it cannot read or without a key', async () => {
    const heic = server({});
    expect(await readDocument({ ...input, type: 'image/heic' }, heic.settings)).toEqual({
      outcome: { ok: false, reason: 'unsupported' },
      usage: null,
    });
    const keyless = server({});
    expect(await readDocument(input, { ...keyless.settings, apiKey: ' ' })).toEqual({
      outcome: { ok: false, reason: 'unavailable' },
      usage: null,
    });
    expect([...heic.calls, ...keyless.calls]).toEqual([]);
  });

  it('records filtered, cut and unreadable answers', async () => {
    const filtered = server({
      chat: () => Response.json(completion({ choices: [{ finish_reason: 'content_filter' }] })),
    });
    const declined = await readDocument(input, filtered.settings);
    expect(declined.outcome).toEqual({ ok: false, reason: 'declined' });
    expect(declined.usage?.outcome).toBe('declined');

    const cut = server({
      chat: () =>
        Response.json(completion({ choices: [{ finish_reason: 'length', message: {} }] })),
    });
    expect((await readDocument(input, cut.settings)).usage?.outcome).toBe('failed');

    const garbled = server({ chat: () => Response.json(completion({}, 'not json')) });
    expect((await readDocument(input, garbled.settings)).outcome).toEqual({
      ok: false,
      reason: 'failed',
    });

    const odd = server({ chat: () => Response.json({ choices: [] }) });
    const result = await readDocument(input, odd.settings);
    expect(result.usage).toMatchObject({ model: 'deepseek-flash', costUsd: 0 });
  });

  it('treats a rejected key or an empty balance as unavailable', async () => {
    for (const status of [401, 402]) {
      const { settings } = server({ upload: () => new Response('', { status }) });
      expect(await readDocument(input, settings)).toEqual({
        outcome: { ok: false, reason: 'unavailable' },
        usage: null,
      });
    }
  });

  it('treats other errors as failures and still deletes the upload', async () => {
    const busy = server({ chat: () => new Response('', { status: 503 }) });
    expect((await readDocument(input, busy.settings)).outcome).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(busy.calls.at(-1)?.method).toBe('DELETE');

    const anonymous = server({ upload: () => Response.json({}) });
    expect((await readDocument(input, anonymous.settings)).outcome).toEqual({
      ok: false,
      reason: 'failed',
    });

    const offline = server({ delete: () => Promise.reject(new Error('offline')) });
    expect((await readDocument(input, offline.settings)).outcome.ok).toBe(true);
  });

  it('reads its settings from the environment', () => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'sk-env');
    vi.stubEnv('OIVA_MODEL', 'deepseek-v4-pro');
    expect(deepSeekSettings()).toMatchObject({
      apiKey: 'sk-env',
      baseUrl: 'https://api.deepseek.com',
      model: 'deepseek-v4-pro',
    });
    expect(deepSeekSettings().clock()).toBeInstanceOf(Date);
  });
});
