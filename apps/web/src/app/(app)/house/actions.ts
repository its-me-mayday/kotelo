'use server';

import { revalidatePath } from 'next/cache';
import { loadHomes, loadViewer } from '../../../adapters/supabase/readers';
import { createHome } from '../../../adapters/supabase/writers';
import { canContribute } from '../../../features/documents/detail';
import { readHomeForm, type HomeProblem } from '../../../features/house/home-draft';

export interface HomeState {
  readonly errors: { readonly name?: HomeProblem; readonly address?: HomeProblem };
  readonly failure: 'forbidden' | 'database' | null;
  readonly added: number;
}

export async function addHome(previous: HomeState, form: FormData): Promise<HomeState> {
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  if (membership === null || !canContribute(membership)) {
    return { ...previous, errors: {}, failure: 'forbidden' };
  }
  const result = readHomeForm(form);
  if (!result.ok) {
    return { ...previous, errors: result.errors, failure: null };
  }
  const homes = await loadHomes();
  const created = await createHome(membership, {
    ...result.home,
    isPrimary: !homes.some((home) => home.isPrimary),
  });
  if (!created.ok) {
    return { ...previous, errors: {}, failure: 'database' };
  }
  revalidatePath('/house');
  return { errors: {}, failure: null, added: previous.added + 1 };
}
