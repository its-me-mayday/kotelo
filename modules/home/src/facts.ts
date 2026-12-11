import { fact, type FactDraft } from '@kotelo/module-sdk';
import { monthlyCents, type Frequency } from './contracts';
import type { ContractDraft } from './contract-draft';

export interface ContractSource {
  readonly documentId: string;
  readonly subjectId: string | null;
}

const euros = (cents: number): number => Math.round(cents) / 100;

export const contractFacts = (draft: ContractDraft, source: ContractSource): FactDraft[] => {
  const origin = {
    module: 'home',
    documentId: source.documentId,
    subjectId: source.subjectId,
    status: 'documented',
  } as const;
  const validity = { from: draft.startsOn, to: draft.endsOn };
  const monthly = monthlyCents(draft.installmentCents, draft.frequency);
  return [
    fact(origin, 'contract.provider', { text: draft.provider }, validity),
    fact(origin, 'contract.kind', { text: draft.kind }, validity),
    ...(monthly > 0
      ? [fact(origin, 'contract.monthly_cost', { number: euros(monthly), unit: 'EUR' }, validity)]
      : []),
    ...(draft.installmentCents === null || draft.frequency === null
      ? []
      : [
          fact(
            origin,
            'contract.installment',
            { number: euros(draft.installmentCents), unit: unitOf(draft.frequency) },
            validity,
          ),
        ]),
    ...(draft.noticeDays === null
      ? []
      : [
          fact(
            origin,
            'contract.notice_days',
            { number: draft.noticeDays, unit: 'days' },
            validity,
          ),
        ]),
  ];
};

const unitOf = (frequency: Frequency): string => `EUR/${frequency}`;
