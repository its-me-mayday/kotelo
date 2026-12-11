import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  error: null as { message: string } | null,
  codes: [] as string[],
}));

vi.mock('../../../adapters/supabase/server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      auth: {
        exchangeCodeForSession: (code: string) => {
          state.codes.push(code);
          return Promise.resolve({ error: state.error });
        },
      },
    }),
}));

const { GET } = await import('./route');

const request = (query: string): NextRequest =>
  new NextRequest(new URL(`/auth/callback${query}`, 'http://localhost:3100'));

describe('auth callback', () => {
  beforeEach(() => {
    state.error = null;
    state.codes.length = 0;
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
});
