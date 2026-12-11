'use server';

import { revalidatePath } from 'next/cache';
import { loadMembers, loadViewer } from '../../../adapters/supabase/readers';
import {
  addLink,
  createPerson,
  removeLink,
  updatePerson,
  type LinkOutcome,
} from '../../../adapters/supabase/writers';
import type { Membership } from '../../../features/documents/detail';
import {
  canManageFamily,
  linkRow,
  readLinkForm,
  readPersonForm,
  type PersonProblem,
} from '../../../features/family/person-draft';
import { isMinorOn } from '../../../features/family/relations';
import { appTimeZone } from '../../../i18n/server';
import { isoDateIn } from '../../../lib/format';

export type FamilyFailure = 'forbidden' | 'database' | 'rejected';

export interface FamilyState {
  readonly errors: { readonly name?: PersonProblem; readonly birthDate?: PersonProblem };
  readonly failure: FamilyFailure | null;
  readonly saved: number;
}

export const initialFamilyState: FamilyState = { errors: {}, failure: null, saved: 0 };

const manager = async (): Promise<Membership | null> => {
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  return membership !== null && canManageFamily(membership) ? membership : null;
};

const today = (): string => isoDateIn(new Date(), appTimeZone());

const failed = (previous: FamilyState, failure: FamilyFailure): FamilyState => ({
  ...previous,
  errors: {},
  failure,
});

const done = (previous: FamilyState, paths: readonly string[]): FamilyState => {
  paths.forEach((path) => {
    revalidatePath(path);
  });
  return { errors: {}, failure: null, saved: previous.saved + 1 };
};

const reasonOf = (outcome: Extract<LinkOutcome, { ok: false }>): FamilyFailure => outcome.reason;

const relationToViewer = (form: FormData): 'child' | 'partner' | 'parent' | null => {
  const value = form.get('relation');
  return value === 'child' || value === 'partner' || value === 'parent' ? value : null;
};

export async function addPerson(previous: FamilyState, form: FormData): Promise<FamilyState> {
  const membership = await manager();
  if (membership === null) {
    return failed(previous, 'forbidden');
  }
  const result = readPersonForm(form, today());
  if (!result.ok) {
    return { ...previous, errors: result.errors, failure: null };
  }
  const created = await createPerson(membership, result.person);
  if (!created.ok) {
    return failed(previous, 'database');
  }
  const relation = relationToViewer(form);
  if (relation !== null) {
    const role = relation === 'child' ? 'parent' : relation === 'parent' ? 'child' : 'partner';
    const row = linkRow(created.id, { role, otherId: membership.memberId });
    const linked = row === null ? null : await addLink(membership, row);
    if (linked !== null && !linked.ok) {
      return failed(previous, reasonOf(linked));
    }
    if (relation === 'child' && isMinorOn(result.person.birthDate, today())) {
      const guardian = linkRow(created.id, { role: 'guardian', otherId: membership.memberId });
      const guarded = guardian === null ? null : await addLink(membership, guardian);
      if (guarded !== null && !guarded.ok) {
        return failed(previous, reasonOf(guarded));
      }
    }
  }
  return done(previous, ['/family']);
}

export async function editPerson(previous: FamilyState, form: FormData): Promise<FamilyState> {
  const membership = await manager();
  const id = form.get('id');
  if (membership === null) {
    return failed(previous, 'forbidden');
  }
  const members = await loadMembers();
  if (typeof id !== 'string' || !members.some((member) => member.id === id)) {
    return failed(previous, 'database');
  }
  const result = readPersonForm(form, today());
  if (!result.ok) {
    return { ...previous, errors: result.errors, failure: null };
  }
  const updated = await updatePerson(id, result.person);
  return updated.ok ? done(previous, ['/family', `/family/${id}`]) : failed(previous, 'database');
}

export async function linkPerson(previous: FamilyState, form: FormData): Promise<FamilyState> {
  const membership = await manager();
  const id = form.get('id');
  if (membership === null) {
    return failed(previous, 'forbidden');
  }
  const members = await loadMembers();
  const ids = members.map((member) => member.id);
  const link = readLinkForm(form, ids);
  const personId = typeof id === 'string' ? id : '';
  const row = ids.includes(personId) && link !== null ? linkRow(personId, link) : null;
  if (row === null) {
    return failed(previous, 'rejected');
  }
  const added = await addLink(membership, row);
  return added.ok
    ? done(previous, ['/family', `/family/${personId}`])
    : failed(previous, reasonOf(added));
}

export async function unlinkPerson(form: FormData): Promise<void> {
  const membership = await manager();
  const id = form.get('id');
  if (membership === null || typeof id !== 'string') {
    return;
  }
  const members = await loadMembers();
  const ids = members.map((member) => member.id);
  const link = readLinkForm(form, ids);
  const row = ids.includes(id) && link !== null ? linkRow(id, link) : null;
  if (row === null) {
    return;
  }
  await removeLink(row);
  revalidatePath('/family');
  revalidatePath(`/family/${id}`);
}
