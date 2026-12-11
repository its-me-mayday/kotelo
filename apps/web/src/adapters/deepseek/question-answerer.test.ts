import { describe, expect, it, vi } from 'vitest';
import type { DeepSeekSettings } from './document-reader';
import { answerQuestion, type QuestionInput } from './question-answerer';

const input: QuestionInput = {
  question: 'Che luce ho?',
  snapshot: '- [d-luce] electricity | Energia Verde',
  documentIds: new Set(['d-luce']),
  locale: 'it',
};

const reply = (choice: Record<string, unknown>, status = 200) =>
  new Response(
    JSON.stringify({
      model: 'deepseek-flash',
      choices: [choice],
      usage: { prompt_cache_hit_tokens: 800, prompt_cache_miss_tokens: 100, completion_tokens: 40 },
    }),
    { status },
  );

const settings = (
  respond: () => Response | Promise<Response>,
  apiKey: string | undefined = 'sk-test',
) => {
  const calls: { url: string; body: string }[] = [];
  const fetcher = vi.fn((url: string, init: RequestInit) => {
    calls.push({ url, body: typeof init.body === 'string' ? init.body : '' });
    return Promise.resolve(respond());
  });
  const value: DeepSeekSettings = {
    apiKey,
    baseUrl: 'https://deepseek.test',
    model: 'deepseek-flash',
    fetcher: fetcher as unknown as typeof fetch,
    clock: () => new Date('2026-12-11T20:00:00Z'),
  };
  return { value, calls };
};

const ok = (content: string) => reply({ finish_reason: 'stop', message: { content } });

describe('answerQuestion', () => {
  it('asks with the records and returns the answer with its cost', async () => {
    const { value, calls } = settings(() =>
      ok(JSON.stringify({ answer: 'Energia Verde.', documents: ['d-luce', 'x'] })),
    );
    const result = await answerQuestion(input, value);

    expect(result.outcome).toEqual({
      ok: true,
      answer: { text: 'Energia Verde.', documentIds: ['d-luce'] },
    });
    expect(result.usage).toMatchObject({
      purpose: 'answer_question',
      outcome: 'ok',
      tokens: { cachedInput: 800, uncachedInput: 100, output: 40 },
      peak: false,
    });
    expect(calls[0]?.url).toBe('https://deepseek.test/chat/completions');
    const body = JSON.parse(calls[0]?.body ?? '{}') as { messages: { content: string }[] };
    expect(body.messages[1]?.content).toContain('Question: Che luce ho?');
  });

  it('explains why there is no answer', async () => {
    expect((await answerQuestion(input, settings(() => ok('{}'), '').value)).outcome).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect((await answerQuestion(input, settings(() => reply({}, 402)).value)).outcome).toEqual({
      ok: false,
      reason: 'unavailable',
    });
    expect((await answerQuestion(input, settings(() => reply({}, 500)).value)).outcome).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(
      (
        await answerQuestion(
          input,
          settings(() => reply({ finish_reason: 'content_filter' })).value,
        )
      ).usage?.outcome,
    ).toBe('declined');
    expect((await answerQuestion(input, settings(() => ok('not json')).value)).outcome).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(
      (await answerQuestion(input, settings(() => Promise.reject(new Error('offline'))).value))
        .outcome,
    ).toEqual({ ok: false, reason: 'failed' });
    expect(
      (await answerQuestion(input, settings(() => new Response('oops')).value)).outcome,
    ).toEqual({ ok: false, reason: 'failed' });
  });
});
