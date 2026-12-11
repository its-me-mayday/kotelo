'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { supabaseServerClient } from '../adapters/supabase/server-client';
import { googleEnabled, googleScopes } from '../features/auth/google';
import { safeNext } from '../features/auth/signup-draft';

export interface SignInState {
  readonly failed: boolean;
  readonly email: string;
}

export async function signIn(_previous: SignInState, form: FormData): Promise<SignInState> {
  const email = form.get('email');
  const password = form.get('password');
  if (typeof email !== 'string' || typeof password !== 'string') {
    return { failed: true, email: typeof email === 'string' ? email : '' };
  }
  const supabase = await supabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error !== null) {
    return { failed: true, email };
  }
  redirect(safeNext(form.get('next')));
}

export async function signOut(): Promise<void> {
  const supabase = await supabaseServerClient();
  await supabase.auth.signOut();
  redirect('/login');
}

export async function signInWithGoogle(form: FormData): Promise<void> {
  if (!googleEnabled(process.env)) {
    return redirect('/login?failed=google');
  }
  const origin = (await headers()).get('origin') ?? 'http://localhost:3100';
  const next = safeNext(form.get('next'));
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
      scopes: googleScopes,
      skipBrowserRedirect: true,
      queryParams: { access_type: 'online', prompt: 'select_account' },
    },
  });
  redirect(error === null ? data.url : '/login?failed=google');
}
