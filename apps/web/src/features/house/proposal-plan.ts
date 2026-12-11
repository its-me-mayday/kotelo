import type { Proposal } from '../reading/proposal';
import { formatAmountInput } from '../today/deadline-draft';
import {
  matchContract,
  recurrenceOf,
  type Contract,
  type ContractKind,
  type Home,
} from './contracts';
import {
  contractFieldsFrom,
  deadlineFromContract,
  type ContractFields,
  type DeadlineFromContract,
} from './contract-fields';

export interface PlanContext {
  readonly homes: readonly Home[];
  readonly contracts: readonly Contract[];
  readonly today: string;
  readonly viewerId: string;
  readonly kindLabel: (kind: ContractKind) => string;
}

export interface TerminationPlan {
  readonly contractId: string;
  readonly on: string;
}

export interface ProposalPlan {
  readonly contract: ContractFields | null;
  readonly termination: TerminationPlan | null;
  readonly deadline: DeadlineFromContract | null;
}

const none: ProposalPlan = { contract: null, termination: null, deadline: null };

export const planProposal = (proposal: Proposal, context: PlanContext): ProposalPlan => {
  const source = proposal.contract;
  if (source === null) {
    return {
      ...none,
      deadline:
        proposal.payment === null
          ? null
          : {
              title: proposal.payment.title,
              dueOn: proposal.payment.dueOn,
              amount: formatAmountInput(proposal.payment.amountCents),
              recurrence: 'none',
              autoPay: proposal.payment.directDebit,
            },
    };
  }
  if (source.terminatesOn !== null) {
    const target = matchContract(source, context.contracts, context.today);
    return { ...none, termination: { contractId: target?.id ?? '', on: source.terminatesOn } };
  }
  const contract = contractFieldsFrom(
    source,
    context.homes,
    proposal.subjectId ?? context.viewerId,
  );
  const installment = source.installment;
  if (proposal.payment !== null) {
    return {
      contract,
      termination: null,
      deadline: {
        title: proposal.payment.title,
        dueOn: proposal.payment.dueOn,
        amount: formatAmountInput(proposal.payment.amountCents),
        recurrence: installment === null ? 'none' : recurrenceOf(installment.frequency),
        autoPay: proposal.payment.directDebit || contract.paymentMethod === 'direct_debit',
      },
    };
  }
  const title = [context.kindLabel(source.kind), contract.provider]
    .filter((part) => part !== '')
    .join(' · ');
  return { contract, termination: null, deadline: deadlineFromContract(contract, title) };
};
