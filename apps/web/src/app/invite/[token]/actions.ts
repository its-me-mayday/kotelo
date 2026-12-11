'use server';

import { redirect } from 'next/navigation';
import { acceptInvitation } from '../../../adapters/supabase/writers';
import { readToken } from '../../../features/family/invite-draft';

export async function acceptInvite(form: FormData): Promise<void> {
  const token = readToken(form.get('token'));
  if (token === null || !(await acceptInvitation(token))) {
    redirect(`/invite/${token ?? 'invalid'}?failed=1`);
  }
  redirect('/');
}
