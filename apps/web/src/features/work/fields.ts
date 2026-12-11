import { formatAmountInput } from '@kotelo/domain';
import type { WorkProposal } from '@kotelo/work';

export interface WorkFields {
  readonly kind: 'payslip' | 'employment_contract';
  readonly employer: string;
  readonly period: string;
  readonly gross: string;
  readonly net: string;
  readonly contractType: string;
  readonly role: string;
  readonly startsOn: string;
  readonly endsOn: string;
}

export const emptyWorkFields: WorkFields = {
  kind: 'payslip',
  employer: '',
  period: '',
  gross: '',
  net: '',
  contractType: '',
  role: '',
  startsOn: '',
  endsOn: '',
};

export const workFieldsOf = (work: WorkProposal): WorkFields => ({
  kind: work.kind,
  employer: work.employer,
  period: work.period ?? '',
  gross: work.grossCents === null ? '' : formatAmountInput(work.grossCents),
  net: work.netCents === null ? '' : formatAmountInput(work.netCents),
  contractType: work.contractType ?? '',
  role: work.role ?? '',
  startsOn: work.startsOn ?? '',
  endsOn: work.endsOn ?? '',
});

export interface WorkLabels {
  readonly toggle: string;
  readonly hint: string;
  readonly invalid: string;
  readonly kind: string;
  readonly kinds: Readonly<Record<WorkFields['kind'], string>>;
  readonly employer: string;
  readonly period: string;
  readonly gross: string;
  readonly net: string;
  readonly contractType: string;
  readonly contractTypes: Readonly<Record<string, string>>;
  readonly none: string;
  readonly role: string;
  readonly startsOn: string;
  readonly endsOn: string;
}
