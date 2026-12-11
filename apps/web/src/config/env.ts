export interface PublicEnv {
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
}

const required = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'] as const;

const isHttpUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

export const parsePublicEnv = (source: Readonly<Record<string, string | undefined>>): PublicEnv => {
  const missing = required.filter((name) => (source[name] ?? '').trim() === '');
  if (missing.length > 0) {
    throw new Error(`missing environment variables: ${missing.join(', ')}`);
  }
  const supabaseUrl = (source.NEXT_PUBLIC_SUPABASE_URL ?? '').trim();
  if (!isHttpUrl(supabaseUrl)) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL must be an http or https url');
  }
  return {
    supabaseUrl,
    supabasePublishableKey: (source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim(),
  };
};

export const publicEnv = (): PublicEnv =>
  parsePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
