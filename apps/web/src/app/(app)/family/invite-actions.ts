'use server';

import { loadViewer } from '../../../adapters/supabase/readers';
import { createInvitation } from '../../../adapters/supabase/writers';
import { readInviteForm, invitePath } from '../../../features/family/invite-draft';
import type { InviteState } from '../../../features/family/invite-state';
import { canManageFamily } from '../../../features/family/person-draft';

export async function inviteMember(previous: InviteState, form: FormData): Promise<InviteState> {
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  if (membership === null || !canManageFamily(membership)) {
    return { ...previous, errors: {}, failure: 'forbidden', link: null };
  }
  const read = readInviteForm(form);
  if (!read.ok) {
    return { ...previous, errors: read.errors, failure: null, link: null };
  }
  const created = await createInvitation(membership, read.invite);
  if (!created.ok) {
    return { ...previous, errors: {}, failure: created.reason, link: null };
  }
  return { errors: {}, failure: null, link: invitePath(created.token), sent: previous.sent + 1 };
}
