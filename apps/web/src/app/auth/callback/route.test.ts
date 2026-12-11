import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface State {
  error: { message: string } | null;
  codes: string[];
  token: string | null;
  updates: unknown[];
  people: { ok: boolean; body: unknown };
  fetched: string[];
}

const state = vi.hoisted((): State => ({
  error: null,
  codes: [],
  token: null,
  updates: [],
  people: { ok: true, body: {} },
  fetched: [],
}));

vi.mock('../../../adapters/supabase/server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      auth: {
        exchangeCodeForSession: (code: string) => {
          state.codes.push(code);
          return Promise.resolve({
            data: { session: state.token === null ? null : { provider_token: state.token } },
            error: state.error,
          });
        },
        updateUser: (change: unknown) => {
          state.updates.push(change);
          return Promise.resolve({ error: null });
        },
      },
    }),
}));

vi.stubGlobal('fetch', (url: string, init: { headers: Record<string, string> }) => {
  state.fetched.push(`${url} ${init.headers.Authorization ?? ''}`);
  return Promise.resolve({ ok: state.people.ok, json: () => Promise.resolve(state.people.body) });
});

const { GET } = await import('./route');

const request = (query: string): NextRequest =>
  new NextRequest(new URL(`/auth/callback${query}`, 'http://localhost:3100'));

describe('auth callback', () => {
  beforeEach(() => {
    state.error = null;
    state.codes.length = 0;
    state.token = null;
    state.updates.length = 0;
    state.fetched.length = 0;
    state.people = { ok: true, body: {} };
  });

  it('turns the emailed code into a session and goes home', async () => {
    const response = await GET(request('?code=abc'));
    expect(state.codes).toEqual(['abc']);
    expect(response.headers.get('location')).toBe('http://localhost:3100/');
  });

  it('goes to the invitation that was waiting', async () => {
    const path = `/invite/${'a'.repeat(64)}`;
    const response = await GET(request(`?code=abc&next=${encodeURIComponent(path)}`));
    expect(response.headers.get('location')).toBe(`http://localhost:3100${path}`);
  });

  it('never goes anywhere else', async () => {
    const response = await GET(request('?code=abc&next=https%3A%2F%2Fevil.example'));
    expect(response.headers.get('location')).toBe('http://localhost:3100/');
  });

  it('sends back to the login page without a code or when the code fails', async () => {
    expect((await GET(request(''))).headers.get('location')).toBe('http://localhost:3100/login');
    state.error = { message: 'expired' };
    expect((await GET(request('?code=abc'))).headers.get('location')).toBe(
      'http://localhost:3100/login',
    );
  });

  it('keeps the birth date Google knows, once, in the profile', async () => {
    state.token = 'google-token';
    state.people = {
      ok: true,
      body: { birthdays: [{ date: { year: 1992, month: 5, day: 24 } }] },
    };
    await GET(request('?code=abc'));
    expect(state.fetched[0]).toContain('people.googleapis.com');
    expect(state.fetched[0]).toContain('Bearer google-token');
    expect(state.updates).toEqual([{ data: { birth_date: '1992-05-24' } }]);
  });

  it('does nothing about the birth date when Google has none or refuses', async () => {
    state.token = 'google-token';
    await GET(request('?code=abc'));
    state.people = { ok: false, body: {} };
    await GET(request('?code=abc'));
    expect(state.updates).toEqual([]);
  });

  it('does not ask Google anything for a plain email sign in', async () => {
    await GET(request('?code=abc'));
    expect(state.fetched).toEqual([]);
  });
});
