import { beforeEach, describe, expect, it, vi } from 'vitest';

interface CookieOptions {
  getAll: () => unknown;
  setAll: (cookies: { name: string; value: string; options: object }[]) => void;
}

const state = vi.hoisted(() => ({
  options: undefined as CookieOptions | undefined,
  url: '',
  key: '',
  stored: [] as string[],
  failOnSet: false,
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: (url: string, key: string, config: { cookies: CookieOptions }) => {
    state.url = url;
    state.key = key;
    state.options = config.cookies;
    return { kind: 'client' };
  },
}));

vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      getAll: () => [{ name: 'sb', value: 'session' }],
      set: (name: string, value: string) => {
        if (state.failOnSet) {
          throw new Error('cookies are read-only in server components');
        }
        state.stored.push(`${name}=${value}`);
      },
    }),
}));

const { supabaseServerClient } = await import('./server-client');

describe('supabaseServerClient', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'publishable');
    state.stored.length = 0;
    state.failOnSet = false;
  });

  it('creates a client from the environment', async () => {
    expect(await supabaseServerClient()).toEqual({ kind: 'client' });
    expect([state.url, state.key]).toEqual(['http://127.0.0.1:54321', 'publishable']);
  });

  it('reads and writes the request cookies', async () => {
    await supabaseServerClient();

    expect(state.options?.getAll()).toEqual([{ name: 'sb', value: 'session' }]);
    state.options?.setAll([{ name: 'sb', value: 'renewed', options: {} }]);
    expect(state.stored).toEqual(['sb=renewed']);
  });

  it('ignores cookie writes where cookies are read-only', async () => {
    await supabaseServerClient();
    state.failOnSet = true;

    expect(() => state.options?.setAll([{ name: 'sb', value: 'x', options: {} }])).not.toThrow();
  });
});
