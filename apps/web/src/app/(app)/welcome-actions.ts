'use server';

import { revalidatePath } from 'next/cache';
import { supabaseServerClient } from '../../adapters/supabase/server-client';
import { readFamilyDraft } from '../../features/family/family-draft';
import type { WelcomeState } from '../../features/family/family-state';

export async function createFamily(_previous: WelcomeState, form: FormData): Promise<WelcomeState> {
  const read = readFamilyDraft(form);
  const typed = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value : '';
  };
  const familyName = typed('familyName');
  const yourName = typed('yourName');
  if (!read.ok) {
    return { errors: read.errors, failed: false, familyName, yourName };
  }
  const supabase = await supabaseServerClient();
  const { error } = await supabase.rpc('create_family', {
    family_name: read.draft.familyName,
    owner_display_name: read.draft.yourName,
  });
  if (error !== null) {
    return { errors: {}, failed: true, familyName, yourName };
  }
  revalidatePath('/', 'layout');
  return { errors: {}, failed: false, familyName: '', yourName: '' };
}
