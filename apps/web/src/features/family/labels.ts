import type { Translate } from '../../i18n/i18n';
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
