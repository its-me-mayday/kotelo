import type { ContractProposal } from '../reading/proposal';
import { formatAmountInput } from '../today/deadline-draft';
import type { Recurrence } from '../today/schedule';
import {
  matchHome,
  recurrenceOf,
  scopeOf,
  type ContractKind,
  type Frequency,
  type Home,
  type PaymentMethod,
} from './contracts';

export interface ContractFields {
  readonly kind: ContractKind | '';
  readonly provider: string;
  readonly reference: string;
  readonly startsOn: string;
  readonly endsOn: string;
  readonly autoRenew: boolean;
  readonly noticeDays: string;
  readonly amount: string;
  readonly frequency: Frequency | '';
  readonly count: string;
  readonly nextDueOn: string;
  readonly paymentMethod: PaymentMethod | '';
  readonly highlights: readonly string[];
  readonly owner: string;
}

export const emptyContractFields: ContractFields = {
  kind: '',
  provider: '',
  reference: '',
  startsOn: '',
  endsOn: '',
  autoRenew: false,
  noticeDays: '',
  amount: '',
  frequency: '',
  count: '',
  nextDueOn: '',
  paymentMethod: '',
  highlights: [],
  owner: '',
};

export const ownerFor = (
  kind: ContractKind,
  address: string | null,
  homes: readonly Home[],
  personId: string,
): string => {
  const home = scopeOf(kind) === 'home' ? matchHome(address, homes) : null;
  if (home !== null) {
    return `home:${home.id}`;
  }
  return personId === '' ? '' : `member:${personId}`;
};

export const contractFieldsFrom = (
  contract: ContractProposal,
  homes: readonly Home[],
  personId: string,
): ContractFields => ({
  kind: contract.kind,
  provider: contract.provider,
  reference: contract.reference ?? '',
  startsOn: contract.startsOn ?? '',
  endsOn: contract.endsOn ?? '',
  autoRenew: contract.autoRenew,
  noticeDays: contract.noticeDays === null ? '' : String(contract.noticeDays),
  amount: contract.installment === null ? '' : formatAmountInput(contract.installment.amountCents),
  frequency: contract.installment?.frequency ?? '',
  count: String(contract.installment?.count ?? ''),
  nextDueOn: contract.installment?.nextDueOn ?? '',
  paymentMethod: contract.paymentMethod ?? '',
  highlights: contract.highlights,
  owner: ownerFor(contract.kind, contract.address, homes, personId),
});

export interface DeadlineFromContract {
  readonly title: string;
  readonly dueOn: string;
  readonly amount: string;
  readonly recurrence: Recurrence;
  readonly autoPay: boolean;
}

export const deadlineFromContract = (
  fields: ContractFields,
  title: string,
): DeadlineFromContract | null =>
  fields.nextDueOn === '' || fields.frequency === ''
    ? null
    : {
        title,
        dueOn: fields.nextDueOn,
        amount: fields.amount,
        recurrence: recurrenceOf(fields.frequency),
        autoPay: fields.paymentMethod === 'direct_debit',
      };

export const contractFormEntries = (
  fields: ContractFields,
): readonly (readonly [string, string])[] => [
  ['withContract', 'on'],
  ['contractKind', fields.kind],
  ['contractProvider', fields.provider],
  ['contractReference', fields.reference],
  ['contractStartsOn', fields.startsOn],
  ['contractEndsOn', fields.endsOn],
  ...(fields.autoRenew ? [['contractAutoRenew', 'on'] as const] : []),
  ['contractNoticeDays', fields.noticeDays],
  ['contractAmount', fields.amount],
  ['contractFrequency', fields.frequency],
  ['contractInstallments', fields.count],
  ['contractNextDueOn', fields.nextDueOn],
  ['contractPaymentMethod', fields.paymentMethod],
  ...fields.highlights.map((highlight) => ['contractHighlights', highlight] as const),
  ['contractOwner', fields.owner],
];
