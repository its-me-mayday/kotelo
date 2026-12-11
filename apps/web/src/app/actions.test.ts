import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  signInError: null as { message: string } | null,
  credentials: [] as unknown[],
  signedOut: false,
  oauth: [] as unknown[],
  oauthError: null as { message: string } | null,
  origin: null as string | null,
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
        signInWithOAuth: (request: unknown) => {
          state.oauth.push(request);
          return Promise.resolve(
            state.oauthError === null
              ? { data: { url: 'https://accounts.google.com/o/oauth2/auth?x=1' }, error: null }
              : { data: { url: null }, error: state.oauthError },
          );
        },
        signOut: () => {
          state.signedOut = true;
          return Promise.resolve({ error: null });
        },
      },
    }),
}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve({ get: () => state.origin }),
}));

vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    state.redirects.push(path);
  },
}));

const { signIn, signInWithGoogle, signOut } = await import('./actions');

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

describe('signInWithGoogle', () => {
  beforeEach(() => {
    vi.stubEnv('GOOGLE_SIGN_IN', 'true');
    state.oauth.length = 0;
    state.redirects.length = 0;
    state.oauthError = null;
    state.origin = 'http://localhost:3100';
  });

  it('sends the person to Google asking for profile and birthday only', async () => {
    await signInWithGoogle(form({}));
    expect(state.redirects).toEqual(['https://accounts.google.com/o/oauth2/auth?x=1']);
    expect(state.oauth[0]).toMatchObject({
      provider: 'google',
      options: { redirectTo: 'http://localhost:3100/auth/callback?next=%2F' },
    });
    expect(JSON.stringify(state.oauth[0])).toContain('user.birthday.read');
    expect(JSON.stringify(state.oauth[0])).not.toContain('drive');
  });

  it('keeps the invitation to open afterwards, and a default origin', async () => {
    const path = `/invite/${'a'.repeat(64)}`;
    state.origin = null;
    await signInWithGoogle(form({ next: path }));
    expect(JSON.stringify(state.oauth[0])).toContain(encodeURIComponent(path));
  });

  it('comes back to the login page when Google is not available', async () => {
    state.oauthError = { message: 'provider disabled' };
    await signInWithGoogle(form({}));
    expect(state.redirects).toEqual(['/login?failed=google']);
  });

  it('does not even try while Google is switched off', async () => {
    vi.stubEnv('GOOGLE_SIGN_IN', '');
    await signInWithGoogle(form({}));
    expect(state.oauth).toEqual([]);
    expect(state.redirects).toEqual(['/login?failed=google']);
  });
});
