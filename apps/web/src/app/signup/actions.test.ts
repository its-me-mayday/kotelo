import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialSignUpState } from '../../features/auth/signup-state';

interface State {
  error: { message: string } | null;
  requests: unknown[];
  origin: string | null;
}

const state = vi.hoisted((): State => ({
  error: null,
  requests: [],
  origin: 'http://localhost:3100',
}));

vi.mock('../../adapters/supabase/server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      auth: {
        signUp: (request: unknown) => {
          state.requests.push(request);
          return Promise.resolve({ error: state.error });
        },
      },
    }),
}));

vi.mock('next/headers', () => ({
  headers: () => Promise.resolve({ get: () => state.origin }),
}));

const { signUp } = await import('./actions');

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.append(name, value);
  });
  return data;
};

const valid = { email: 'Nonna@Example.it', password: 'x'.repeat(12) };

describe('signUp', () => {
  beforeEach(() => {
    state.error = null;
    state.requests.length = 0;
    state.origin = 'http://localhost:3100';
  });

  it('asks for confirmation by email and comes back to the app', async () => {
    expect(await signUp(initialSignUpState, form(valid))).toEqual({
      status: 'sent',
      problem: null,
      email: 'nonna@example.it',
    });
    expect(state.requests).toEqual([
      {
        email: 'nonna@example.it',
        password: 'x'.repeat(12),
        options: { emailRedirectTo: 'http://localhost:3100/auth/callback?next=%2F' },
      },
    ]);
  });

  it('keeps the invitation to open after confirming', async () => {
    const path = `/invite/${'a'.repeat(64)}`;
    state.origin = null;
    await signUp(initialSignUpState, form({ ...valid, next: path }));
    expect(state.requests[0]).toMatchObject({
      options: {
        emailRedirectTo: `http://localhost:3100/auth/callback?next=${encodeURIComponent(path)}`,
      },
    });
  });

  it('refuses a bad form without calling the service', async () => {
    expect(await signUp(initialSignUpState, form({ email: 'x', password: 'y' }))).toEqual({
      status: 'invalid',
      problem: 'email',
      email: 'x',
    });
    expect(
      await signUp(initialSignUpState, form({ email: 'a@b.it', password: 'y' })),
    ).toMatchObject({
      problem: 'password',
    });
    expect(state.requests).toEqual([]);
  });

  it('reports a failure', async () => {
    state.error = { message: 'x' };
    expect(await signUp(initialSignUpState, form(valid))).toMatchObject({ status: 'failed' });
  });
});
