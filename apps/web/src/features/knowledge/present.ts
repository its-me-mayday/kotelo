import type { Locale, Translate } from '../../i18n/i18n';
import { formatDate, formatMoney } from '../../lib/format';
import { valueOf, type Fact } from './facts';

const known = [
  'contract.provider',
  'contract.kind',
  'contract.monthly_cost',
  'contract.installment',
  'contract.notice_days',
  'work.employer',
  'work.contract_type',
  'work.role',
  'payslip.gross_monthly',
  'payslip.net_monthly',
] as const;

type KnownKind = (typeof known)[number];

const isKnown = (kind: string): kind is KnownKind => known.some((item) => item === kind);

export const factLabel = (t: Translate, kind: string): string =>
  isKnown(kind) ? t(`fact.${kind}`) : kind;

export const factValue = (t: Translate, locale: Locale, fact: Fact): string => {
  if (fact.kind === 'contract.kind' && fact.text !== null) {
    return t(`contract.kind.${fact.text}` as Parameters<Translate>[0]);
  }
  if (fact.kind === 'work.contract_type' && fact.text !== null) {
    return t(`work.type.${fact.text}` as Parameters<Translate>[0]);
  }
  if (fact.number !== null && fact.unit?.startsWith('EUR') === true) {
    const frequency = fact.unit.split('/')[1];
    const money = formatMoney(locale, Math.round(fact.number * 100));
    return frequency === undefined
      ? money
      : `${money} · ${t(`contract.frequency.${frequency}` as Parameters<Translate>[0])}`;
  }
  if (fact.unit === 'days' && fact.number !== null) {
    return t('fact.days', { count: fact.number });
  }
  return valueOf(fact);
};

export const factValidity = (locale: Locale, fact: Fact): string | null => {
  if (fact.validFrom !== null && fact.validTo !== null) {
    return `${formatDate(locale, fact.validFrom)} → ${formatDate(locale, fact.validTo)}`;
  }
  if (fact.validFrom !== null) {
    return formatDate(locale, fact.validFrom);
  }
  return fact.validTo === null ? null : `→ ${formatDate(locale, fact.validTo)}`;
};
