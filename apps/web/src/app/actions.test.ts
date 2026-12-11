import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  signInError: null as { message: string } | null,
  credentials: [] as unknown[],
  signedOut: false,
  redirects: [] as string[],
}));

vi.mock('../adapters/supabase/server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      auth: {
        signInWithPassword: (credentials: unknown) => {
          state.credentials.push(credentials);
          return Promise.resolve({ error: state.signInError });
        },
        signOut: () => {
          state.signedOut = true;
          return Promise.resolve({ error: null });
        },
      },
    }),
}));

vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    state.redirects.push(path);
  },
}));

const { signIn, signOut } = await import('./actions');

const form = (entries: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(entries).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

describe('signIn', () => {
  beforeEach(() => {
    state.signInError = null;
    state.credentials.length = 0;
    state.redirects.length = 0;
  });

  it('signs in and goes to today', async () => {
    await signIn(
      { failed: false, email: '' },
      form({ email: 'anna@kotelo.local', password: 'secret' }),
    );

    expect(state.credentials).toEqual([{ email: 'anna@kotelo.local', password: 'secret' }]);
    expect(state.redirects).toEqual(['/']);
  });

  it('returns to the invitation the person came from, and only to that', async () => {
    const token = 'a'.repeat(64);
    await signIn(
      { failed: false, email: '' },
      form({ email: 'a@b.c', password: 'x', next: `/invite/${token}` }),
    );
    await signIn(
      { failed: false, email: '' },
      form({ email: 'a@b.c', password: 'x', next: 'https://evil.example' }),
    );
    expect(state.redirects).toEqual([`/invite/${token}`, '/']);
  });

  it('reports a failure without revealing the reason', async () => {
    state.signInError = { message: 'Invalid login credentials' };

    const result = await signIn(
      { failed: false, email: '' },
      form({ email: 'a@b.c', password: 'wrong' }),
    );

    expect(result).toEqual({ failed: true, email: 'a@b.c' });
    expect(state.redirects).toEqual([]);
  });

  it('rejects a submission with missing fields', async () => {
    expect(await signIn({ failed: false, email: '' }, form({ email: 'a@b.c' }))).toEqual({
      failed: true,
      email: 'a@b.c',
    });
    expect(state.credentials).toEqual([]);
  });
});

it('rejects a submission without an email', async () => {
  expect(await signIn({ failed: false, email: '' }, form({ password: 'x' }))).toEqual({
    failed: true,
    email: '',
  });
});

describe('signOut', () => {
  it('signs out and goes to the login page', async () => {
    await signOut();

    expect(state.signedOut).toBe(true);
    expect(state.redirects).toContain('/login');
  });
});
