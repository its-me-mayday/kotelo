import { beforeEach, describe, expect, it, vi } from 'vitest';

interface State {
  membership: object | null | undefined;
  outcome: object;
  usage: object | null;
  asked: { question: string; snapshot: string }[];
  recorded: unknown[];
  recordFails: boolean;
}

const state = vi.hoisted((): State => ({
  membership: { memberId: 'm1', familyId: 'f1', role: 'owner' },
  outcome: { ok: true, answer: { text: 'Energia Verde.', documentIds: ['d1'] } },
  usage: null,
  asked: [],
  recorded: [],
  recordFails: false,
}));

vi.mock('../../../adapters/deepseek/question-answerer', () => ({
  answerQuestion: (input: { question: string; snapshot: string }) => {
    state.asked.push(input);
    return Promise.resolve({ outcome: state.outcome, usage: state.usage });
  },
}));

vi.mock('../../../adapters/supabase/readers', () => ({
  loadViewer: () =>
    Promise.resolve(
      state.membership === undefined
        ? null
        : { userId: 'u1', displayName: 'Luca', membership: state.membership },
    ),
  loadMembers: () =>
    Promise.resolve([
      { id: 'm1', displayName: 'Luca', hasAccount: true, birthDate: '1992-05-10' },
      { id: 'm3', displayName: 'Edoardo', hasAccount: false, birthDate: '2019-08-30' },
    ]),
  loadRelations: () => Promise.resolve([{ fromId: 'm1', toId: 'm3', kind: 'parent' }]),
  loadGuardianships: () => Promise.resolve([{ guardianId: 'm1', wardId: 'm3' }]),
  loadHomes: () =>
    Promise.resolve([{ id: 'h1', name: 'Casa', address: 'Via delle Mimose 4', isPrimary: true }]),
  loadContracts: () => Promise.resolve([]),
  loadDeadlines: () => Promise.resolve([]),
  loadFacts: () => Promise.resolve([]),
  loadDocuments: () =>
    Promise.resolve([
      {
        id: 'd1',
        title: 'Contratto luce',
        category: 'contract',
        visibility: 'family',
        sensitive: false,
        expiresOn: null,
        subjectName: null,
        createdAt: '2026-12-01T00:00:00Z',
      },
    ]),
}));

vi.mock('../../../adapters/supabase/writers', () => ({
  recordUsage: (_membership: unknown, usage: unknown) => {
    state.recorded.push(usage);
    return state.recordFails ? Promise.reject(new Error('down')) : Promise.resolve(true);
  },
}));

vi.mock('../../../i18n/server', () => ({
  requestLocale: () => Promise.resolve('it'),
  appTimeZone: () => 'Europe/Rome',
}));

const { askOiva } = await import('./actions');

const ask = (question: unknown) => {
  const form = new FormData();
  if (typeof question === 'string') {
    form.set('question', question);
  }
  return askOiva(form);
};

describe('askOiva', () => {
  beforeEach(() => {
    state.membership = { memberId: 'm1', familyId: 'f1', role: 'owner' };
    state.outcome = { ok: true, answer: { text: 'Energia Verde.', documentIds: ['d1'] } };
    state.usage = null;
    state.asked.length = 0;
    state.recorded.length = 0;
    state.recordFails = false;
  });

  it('answers from what the family keeps and links the documents', async () => {
    expect(await ask(' Che luce ho? ')).toEqual({
      ok: true,
      question: 'Che luce ho?',
      answer: 'Energia Verde.',
      documents: [{ id: 'd1', title: 'Contratto luce' }],
    });
    expect(state.asked[0]?.snapshot).toContain('Casa | Via delle Mimose 4');
    expect(state.asked[0]?.snapshot).toContain('[d1] Contratto luce');
  });

  it('refuses empty questions and strangers', async () => {
    expect(await ask('  ')).toEqual({ ok: false, reason: 'empty' });
    expect(await ask(undefined)).toEqual({ ok: false, reason: 'empty' });
    state.membership = null;
    expect(await ask('ciao')).toEqual({ ok: false, reason: 'forbidden' });
    state.membership = undefined;
    expect(await ask('ciao')).toEqual({ ok: false, reason: 'forbidden' });
    expect(state.asked).toEqual([]);
  });

  it('records the cost even when the answer fails', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    state.outcome = { ok: false, reason: 'failed' };
    state.usage = { purpose: 'answer_question', costUsd: 0.0001 };
    state.recordFails = true;
    expect(await ask('Che luce ho?')).toEqual({ ok: false, reason: 'failed' });
    expect(state.recorded).toHaveLength(1);
    expect(String(write.mock.calls[0]?.[0])).toContain('"event":"oiva.question"');
    expect(String(write.mock.calls[0]?.[0])).toContain('"recorded":false');
    write.mockRestore();
  });

  it('keeps unknown document ids out of the links', async () => {
    state.outcome = { ok: true, answer: { text: 'Boh.', documentIds: ['zz'] } };
    expect(await ask('?')).toMatchObject({ documents: [{ id: 'zz', title: '' }] });
  });
});
