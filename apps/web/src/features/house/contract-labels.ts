import type { Translate } from '../../i18n/i18n';
import {
  contractKinds,
  frequencies,
  paymentMethods,
  type ContractKind,
  type Frequency,
  type PaymentMethod,
} from '@kotelo/home';

export interface ContractLabels {
  readonly kind: string;
  readonly provider: string;
  readonly reference: string;
  readonly owner: string;
  readonly noHome: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly autoRenew: string;
  readonly notice: string;
  readonly amount: string;
  readonly frequency: string;
  readonly none: string;
  readonly billOf: string;
  readonly billOfHint: string;
  readonly count: string;
  readonly nextDueOn: string;
  readonly highlights: string;
  readonly schedule: string;
  readonly kinds: Readonly<Record<ContractKind, string>>;
  readonly frequencies: Readonly<Record<Frequency, string>>;
  readonly paymentMethod: string;
  readonly paymentMethods: Readonly<Record<PaymentMethod, string>>;
}

export const contractKindLabels = (t: Translate): Readonly<Record<ContractKind, string>> =>
  Object.fromEntries(contractKinds.map((kind) => [kind, t(`contract.kind.${kind}`)])) as Record<
    ContractKind,
    string
  >;

export const contractEditorLabels = (t: Translate): ContractLabels => ({
  kind: t('contract.form.kind'),
  provider: t('contract.form.provider'),
  reference: t('contract.reference'),
  owner: t('contract.form.owner'),
  noHome: t('contract.form.noHome'),
  startsOn: t('contract.form.startsOn'),
  endsOn: t('contract.form.endsOn'),
  autoRenew: t('contract.autoRenew'),
  notice: t('contract.form.notice'),
  amount: t('contract.form.amount'),
  frequency: t('contract.form.frequency'),
  none: t('contract.form.none'),
  billOf: t('contract.billOf'),
  billOfHint: t('contract.billOfHint'),
  count: t('contract.form.count'),
  nextDueOn: t('contract.form.nextDueOn'),
  highlights: t('contract.highlights'),
  schedule: t('contract.schedule'),
  kinds: contractKindLabels(t),
  frequencies: Object.fromEntries(
    frequencies.map((frequency) => [frequency, t(`contract.frequency.${frequency}`)]),
  ) as Record<Frequency, string>,
  paymentMethod: t('contract.paymentMethod'),
  paymentMethods: Object.fromEntries(
    paymentMethods.map((method) => [method, t(`contract.paymentMethod.${method}`)]),
  ) as Record<PaymentMethod, string>,
});
