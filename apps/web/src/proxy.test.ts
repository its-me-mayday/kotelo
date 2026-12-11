import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface CookieOptions {
  setAll: (cookies: { name: string; value: string; options: object }[]) => void;
}

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  renew: false,
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, config: { cookies: CookieOptions }) => ({
    auth: {
      getUser: () => {
        if (state.renew) {
          config.cookies.setAll([{ name: 'sb-token', value: 'renewed', options: { path: '/' } }]);
        }
        return Promise.resolve({ data: { user: state.user } });
      },
    },
  }),
}));

const { proxy } = await import('./proxy');

const request = (path: string): NextRequest =>
  new NextRequest(new URL(path, 'http://localhost:3100'));

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    state.user = null;
    state.renew = false;
  });

  it('sends anonymous visitors to the login page', async () => {
    const response = await proxy(request('/today'));

    expect(response.headers.get('location')).toBe('http://localhost:3100/login');
  });

  it('lets anonymous visitors open the login page', async () => {
    const response = await proxy(request('/login'));

    expect(response.headers.get('location')).toBeNull();
  });

  it('sends signed in users away from the login page', async () => {
    state.user = { id: 'u1' };

    const response = await proxy(request('/login'));

    expect(response.headers.get('location')).toBe('http://localhost:3100/');
  });

  it('lets signed in users through and keeps renewed session cookies', async () => {
    state.user = { id: 'u1' };
    state.renew = true;

    const response = await proxy(request('/documents'));

    expect(response.headers.get('location')).toBeNull();
    expect(response.cookies.get('sb-token')?.value).toBe('renewed');
  });

  it('lets anonymous visitors register and confirm their email', async () => {
    expect((await proxy(request('/signup'))).headers.get('location')).toBeNull();
    expect((await proxy(request('/auth/callback?code=x'))).headers.get('location')).toBeNull();
  });

  it('sends signed in users away from the registration page but not from the callback', async () => {
    state.user = { id: 'u1' };
    expect((await proxy(request('/signup'))).headers.get('location')).toBe(
      'http://localhost:3100/',
    );
    expect((await proxy(request('/auth/callback?code=x'))).headers.get('location')).toBeNull();
  });

  it('brings people back to their invitation after signing in', async () => {
    const path = `/invite/${'a'.repeat(64)}`;
    expect((await proxy(request(path))).headers.get('location')).toBe(
      `http://localhost:3100/login?next=${encodeURIComponent(path)}`,
    );
  });
});
