import { validDate } from '../today/deadline-draft';
import type { Membership } from '../documents/detail';
import type { Relation } from './relations';

export const canManageFamily = (membership: Membership): boolean =>
  membership.role === 'owner' || membership.role === 'admin';

export interface PersonInput {
  readonly name: string;
  readonly birthDate: string | null;
}

export type PersonProblem = 'required' | 'tooLong' | 'invalidDate' | 'future';

export type PersonResult =
  | { readonly ok: true; readonly person: PersonInput }
  | {
      readonly ok: false;
      readonly errors: { readonly name?: PersonProblem; readonly birthDate?: PersonProblem };
    };

export const readPersonForm = (form: FormData, today: string): PersonResult => {
  const text = (field: string): string => {
    const value = form.get(field);
    return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  };
  const name = text('name');
  const birthDate = text('birthDate');
  const nameProblem: PersonProblem | null =
    name === '' ? 'required' : name.length > 100 ? 'tooLong' : null;
  let dateProblem: PersonProblem | null = null;
  if (birthDate !== '') {
    dateProblem = !validDate(birthDate) ? 'invalidDate' : birthDate > today ? 'future' : null;
  }
  if (nameProblem !== null || dateProblem !== null) {
    return {
      ok: false,
      errors: {
        ...(nameProblem === null ? {} : { name: nameProblem }),
        ...(dateProblem === null ? {} : { birthDate: dateProblem }),
      },
    };
  }
  return { ok: true, person: { name, birthDate: birthDate === '' ? null : birthDate } };
};

export const linkRoles = ['parent', 'child', 'partner', 'guardian'] as const;
export type LinkRole = (typeof linkRoles)[number];

export const isLinkRole = (value: unknown): value is LinkRole =>
  linkRoles.some((role) => role === value);

export interface LinkInput {
  readonly role: LinkRole;
  readonly otherId: string;
}

export const readLinkForm = (form: FormData, memberIds: readonly string[]): LinkInput | null => {
  const role = form.get('role');
  const otherId = form.get('otherId');
  return isLinkRole(role) && typeof otherId === 'string' && memberIds.includes(otherId)
    ? { role, otherId }
    : null;
};

export type LinkRow =
  | { readonly table: 'relation'; readonly relation: Relation }
  | { readonly table: 'guardianship'; readonly guardianId: string; readonly wardId: string };

export const linkRow = (personId: string, link: LinkInput): LinkRow | null => {
  if (personId === link.otherId) {
    return null;
  }
  switch (link.role) {
    case 'parent':
      return {
        table: 'relation',
        relation: { fromId: link.otherId, toId: personId, kind: 'parent' },
      };
    case 'child':
      return {
        table: 'relation',
        relation: { fromId: personId, toId: link.otherId, kind: 'parent' },
      };
    case 'partner': {
      const [fromId, toId] = [personId, link.otherId].sort() as [string, string];
      return { table: 'relation', relation: { fromId, toId, kind: 'partner' } };
    }
    case 'guardian':
      return { table: 'guardianship', guardianId: link.otherId, wardId: personId };
  }
};
