'use server';

import { redirect } from 'next/navigation';
import { supabaseServerClient } from '../adapters/supabase/server-client';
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
