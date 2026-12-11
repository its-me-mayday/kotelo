import Anthropic from '@anthropic-ai/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { oivaModel, readDocument, type ReadingInput } from './document-reader';

const input: ReadingInput = {
  bytes: new TextEncoder().encode('%PDF-1.4'),
  type: 'application/pdf',
  members: [{ id: 'm-luca', displayName: 'Luca', hasAccount: true }],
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

const reply = (overrides: Record<string, unknown> = {}) => ({
  stop_reason: 'end_turn',
  content: [
    { type: 'thinking', thinking: '' },
    { type: 'text', text: JSON.stringify(answer) },
  ],
  ...overrides,
});

const clientWith = (result: () => Promise<unknown>) => {
  const create = vi.fn<(request: unknown) => Promise<unknown>>(() => result());
  return { create, client: () => ({ create }) as never };
};

describe('readDocument', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sends a pdf as a document and returns the proposal', async () => {
    const { create, client } = clientWith(() => Promise.resolve(reply()));

    const outcome = await readDocument(input, client);

    expect(outcome).toMatchObject({
      ok: true,
      proposal: { title: 'Carta d’identità Luca', subjectId: 'm-luca', visibility: 'personal' },
    });
    const request = create.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(request).toMatchObject({
      model: 'claude-opus-5-5',
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema' } },
    });
    expect(JSON.stringify(request.messages)).toContain(
      '"source":{"type":"base64","media_type":"application/pdf","data":"JVBERi0xLjQ="}',
    );
  });

  it('sends images as images', async () => {
    const { create, client } = clientWith(() => Promise.resolve(reply()));

    await readDocument({ ...input, type: 'image/png' }, client);

    expect(JSON.stringify(create.mock.calls[0])).toContain('"type":"image"');
  });

  it('does not call Claude for files it cannot read', async () => {
    const { create, client } = clientWith(() => Promise.resolve(reply()));

    expect(await readDocument({ ...input, type: 'image/heic' }, client)).toEqual({
      ok: false,
      reason: 'unsupported',
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('reports a refusal', async () => {
    const { client } = clientWith(() => Promise.resolve(reply({ stop_reason: 'refusal' })));

    expect(await readDocument(input, client)).toEqual({ ok: false, reason: 'declined' });
  });

  it('reports cut or empty answers', async () => {
    const cut = clientWith(() => Promise.resolve(reply({ stop_reason: 'max_tokens' })));
    expect(await readDocument(input, cut.client)).toEqual({ ok: false, reason: 'failed' });
    const empty = clientWith(() => Promise.resolve(reply({ content: [] })));
    expect(await readDocument(input, empty.client)).toEqual({ ok: false, reason: 'failed' });
  });

  it('reports answers that do not describe a document', async () => {
    const { client } = clientWith(() =>
      Promise.resolve(reply({ content: [{ type: 'text', text: '{"title":""}' }] })),
    );

    expect(await readDocument(input, client)).toEqual({ ok: false, reason: 'failed' });
  });

  it('treats missing credentials as unavailable', async () => {
    const auth = clientWith(() =>
      Promise.reject(new Anthropic.AuthenticationError(401, undefined, 'no key', new Headers())),
    );
    expect(await readDocument(input, auth.client)).toEqual({ ok: false, reason: 'unavailable' });

    const missing = () => {
      throw new Anthropic.AnthropicError('missing credentials');
    };
    expect(await readDocument(input, missing)).toEqual({ ok: false, reason: 'unavailable' });
  });

  it('treats other errors as failures', async () => {
    const { client } = clientWith(() =>
      Promise.reject(new Anthropic.RateLimitError(429, undefined, 'slow down', new Headers())),
    );

    expect(await readDocument(input, client)).toEqual({ ok: false, reason: 'failed' });
  });

  it('lets the environment choose the model', () => {
    expect(oivaModel()).toBe('claude-opus-5-5');
    vi.stubEnv('OIVA_MODEL', 'claude-sonnet-5-5');
    expect(oivaModel()).toBe('claude-sonnet-5-5');
  });
});
