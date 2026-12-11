import type { Translate } from '../../i18n/i18n';

export const categoryGroups = [
  'bill',
  'vehicle',
  'identity',
  'health',
  'home',
  'contract',
  'work',
  'note',
  'other',
] as const;

export type CategoryGroup = (typeof categoryGroups)[number];

export const relativeDays = (t: Translate, days: number): string =>
  days < 0 ? t('today.late', { count: -days }) : t('today.in', { count: days });

export const categoryGroup = (category: string): CategoryGroup => {
  const prefix = category.split('.')[0];
  return categoryGroups.find((group) => group === prefix) ?? 'other';
};
