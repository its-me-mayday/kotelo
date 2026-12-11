import type { Translate } from '../../i18n/i18n';
import type { PersonProblem } from './person-draft';
import { kinshipOf, type Relation } from './relations';

export const kinshipLabels = (
  viewerId: string,
  memberIds: readonly string[],
  relations: readonly Relation[],
  t: Translate,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    memberIds.map((id) => {
      const kinship = kinshipOf(viewerId, id, relations);
      return [id, kinship === 'other' ? '' : t(`family.kinship.${kinship}`)];
    }),
  );

export type FamilyFailure = 'forbidden' | 'database' | 'rejected';

const failures = (t: Translate): Readonly<Record<FamilyFailure, string>> => ({
  forbidden: t('family.failure.forbidden'),
  database: t('family.failure.database'),
  rejected: t('family.failure.rejected'),
});

export interface FormLabels {
  readonly name: string;
  readonly birthDate: string;
  readonly relation: string;
  readonly relations: Readonly<{ none: string; child: string; partner: string; parent: string }>;
  readonly save: string;
  readonly problems: Readonly<Record<PersonProblem, string>>;
  readonly failures: Readonly<Record<FamilyFailure, string>>;
}

export const formLabels = (t: Translate): FormLabels => ({
  name: t('family.field.name'),
  birthDate: t('family.field.birthDate'),
  relation: t('family.field.relation'),
  relations: {
    none: t('family.relation.none'),
    child: t('family.relation.child'),
    partner: t('family.relation.partner'),
    parent: t('family.relation.parent'),
  },
  save: t('family.save'),
  problems: {
    required: t('family.problem.required'),
    tooLong: t('family.problem.tooLong'),
    invalidDate: t('family.problem.invalidDate'),
    future: t('family.problem.future'),
  },
  failures: failures(t),
});

export interface LinkLabels {
  readonly is: string;
  readonly of: string;
  readonly choose: string;
  readonly roles: Readonly<{ parent: string; child: string; partner: string; guardian: string }>;
  readonly save: string;
  readonly failures: Readonly<Record<FamilyFailure, string>>;
}

export const linkLabels = (t: Translate, name: string): LinkLabels => ({
  is: t('family.link.is'),
  of: t('family.link.of', { name }),
  choose: t('family.link.choose'),
  roles: {
    parent: t('family.link.parent'),
    child: t('family.link.child'),
    partner: t('family.link.partner'),
    guardian: t('family.link.guardian'),
  },
  save: t('family.save'),
  failures: failures(t),
});
