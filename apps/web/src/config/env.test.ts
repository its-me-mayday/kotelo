import { describe, expect, it } from 'vitest';
import { parsePublicEnv } from './env';

describe('parsePublicEnv', () => {
  it('reads the Supabase url and publishable key', () => {
    const env = parsePublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_key',
    });

    expect(env).toEqual({
      supabaseUrl: 'http://127.0.0.1:54321',
      supabasePublishableKey: 'sb_publishable_key',
    });
  });

  it('lists every missing variable', () => {
    expect(() => parsePublicEnv({})).toThrow(
      'missing environment variables: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    );
  });

  it('rejects an invalid url', () => {
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'not a url',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'key',
      }),
    ).toThrow('NEXT_PUBLIC_SUPABASE_URL must be an http or https url');
  });

  it('treats blank values as missing', () => {
    expect(() =>
      parsePublicEnv({
        NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '  ',
      }),
    ).toThrow('missing environment variables: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  });
});
