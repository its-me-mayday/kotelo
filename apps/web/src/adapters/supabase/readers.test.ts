import { beforeEach, describe, expect, it, vi } from 'vitest';

interface QueryResult {
  readonly data: unknown;
  readonly error: { message: string } | null;
}

const state = vi.hoisted(() => ({
  user: null as { id: string; email?: string } | null,
  results: new Map<string, QueryResult>(),
  calls: [] as string[],
}));

const builder = (table: string) => {
  const chain = {
    select: (columns: string) => {
      state.calls.push(`${table}.select(${columns.split(',')[0] ?? ''})`);
      return chain;
    },
    eq: () => chain,
    is: () => chain,
    limit: () => chain,
    order: () => chain,
    maybeSingle: () => Promise.resolve(state.results.get(table)),
    overrideTypes: () => Promise.resolve(state.results.get(table)),
  };
  return chain;
};

vi.mock('./server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      auth: { getUser: () => Promise.resolve({ data: { user: state.user } }) },
      from: builder,
    }),
}));

const { loadDeadlines, loadDocuments, loadViewer } = await import('./readers');

describe('readers', () => {
  beforeEach(() => {
    state.user = null;
    state.results.clear();
    state.calls.length = 0;
  });

  it('returns no viewer when nobody is signed in', async () => {
    expect(await loadViewer()).toBeNull();
  });

  it('returns the member name of the signed in user', async () => {
    state.user = { id: 'u1', email: 'anna@kotelo.local' };
    state.results.set('family_members', { data: { display_name: 'Anna' }, error: null });

    expect(await loadViewer()).toEqual({ userId: 'u1', displayName: 'Anna' });
  });

  it('falls back to the email when the user has no active membership', async () => {
    state.user = { id: 'u2', email: 'frank@kotelo.local' };
    state.results.set('family_members', { data: null, error: null });

    expect(await loadViewer()).toEqual({ userId: 'u2', displayName: 'frank@kotelo.local' });
  });

  it('falls back to an empty name without email', async () => {
    state.user = { id: 'u3' };
    state.results.set('family_members', { data: null, error: null });

    expect((await loadViewer())?.displayName).toBe('');
  });

  it('loads and maps deadlines', async () => {
    state.results.set('deadlines', {
      data: [
        {
          id: 'x1',
          title: 'Bollo',
          due_on: '2026-12-31',
          recurrence: 'yearly',
          amount_cents: 100,
          document_id: null,
          completed_at: null,
          documents: null,
        },
      ],
      error: null,
    });

    expect((await loadDeadlines()).map((deadline) => deadline.title)).toEqual(['Bollo']);
    expect(state.calls).toEqual(['deadlines.select(id)']);
  });

  it('fails loudly when deadlines cannot be loaded', async () => {
    state.results.set('deadlines', { data: null, error: { message: 'boom' } });

    await expect(loadDeadlines()).rejects.toThrow('deadlines could not be loaded: boom');
  });

  it('loads and maps documents', async () => {
    state.results.set('documents', {
      data: [
        {
          id: 'd1',
          title: 'Bolletta',
          category: 'bill',
          visibility: 'family',
          sensitive: false,
          expires_on: null,
          created_at: '2026-12-01T10:00:00Z',
          subject: null,
        },
      ],
      error: null,
    });

    expect((await loadDocuments()).map((document) => document.title)).toEqual(['Bolletta']);
  });

  it('fails loudly when documents cannot be loaded', async () => {
    state.results.set('documents', { data: null, error: { message: 'denied' } });

    await expect(loadDocuments()).rejects.toThrow('documents could not be loaded: denied');
  });
});
