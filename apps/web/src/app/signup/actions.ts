'use server';

import { headers } from 'next/headers';
import { supabaseServerClient } from '../../adapters/supabase/server-client';
import { readSignUpForm, safeNext } from '../../features/auth/signup-draft';
import type { SignUpState } from '../../features/auth/signup-state';

export async function signUp(_previous: SignUpState, form: FormData): Promise<SignUpState> {
  const read = readSignUpForm(form);
  if (!read.ok) {
    return { status: 'invalid', problem: read.problem, email: read.email };
  }
  const origin = (await headers()).get('origin') ?? 'http://localhost:3100';
  const next = safeNext(form.get('next'));
  const supabase = await supabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: read.email,
    password: read.password,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  return { status: error === null ? 'sent' : 'failed', problem: null, email: read.email };
}
