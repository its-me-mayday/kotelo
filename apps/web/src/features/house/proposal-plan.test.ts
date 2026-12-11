import { describe, expect, it } from 'vitest';
import type { ContractProposal, Proposal } from '../reading/proposal';
import type { Contract, Home } from '@kotelo/home';
import { planProposal, type PlanContext } from './proposal-plan';

const home: Home = {
  id: 'h1',
  name: 'Via dei Mille',
  address: 'Via dei Mille 12, Milano',
  isPrimary: true,
};

const gas: Contract = {
  id: 'c-gas',
  documentId: 'd1',
  documentTitle: 'Contratto gas',
  homeId: 'h1',
  memberId: null,
  kind: 'gas',
  provider: 'Energia Verde',
  reference: 'PDR 1234567890',
  startsOn: '2025-01-01',
  endsOn: null,
  autoRenew: true,
  noticeDays: null,
  installmentCents: null,
  frequency: null,
  installments: null,
  nextDueOn: null,
  paymentMethod: null,
  highlights: [],
  terminatedOn: null,
  terminationDocumentId: null,
};

const context: PlanContext = {
  homes: [home],
  contracts: [gas],
  today: '2026-12-11',
  viewerId: 'm1',
  kindLabel: (kind) => kind.toUpperCase(),
};

const contract: ContractProposal = {
  kind: 'water',
  provider: 'Acqua Spa',
  reference: null,
  address: 'Via dei Mille 12, Milano',
  startsOn: null,
  endsOn: null,
  autoRenew: true,
  noticeDays: 30,
  installment: { amountCents: 5400, frequency: 'quarterly', count: null, nextDueOn: '2027-01-15' },
  paymentMethod: 'direct_debit',
  terminatesOn: null,
  highlights: [],
};

const proposal = (overrides: Partial<Proposal>): Proposal => ({
  title: 'Contratto acqua',
  category: 'contract',
  subjectId: null,
  sensitive: false,
  visibility: 'family',
  issuedOn: null,
  expiresOn: null,
  payment: null,
  contract: null,
  work: null,
  summary: '',
  confidence: 'high',
  ...overrides,
});

describe('planProposal', () => {
  it('plans a single deadline for a plain payment', () => {
    const plan = planProposal(
      proposal({
        payment: { title: 'Bollo', amountCents: 12000, dueOn: '2027-01-31', directDebit: false },
      }),
      context,
    );
    expect(plan).toEqual({
      contract: null,
      termination: null,
      deadline: {
        title: 'Bollo',
        dueOn: '2027-01-31',
        amount: '120.00',
        recurrence: 'none',
        autoPay: false,
      },
    });
  });

  it('plans nothing when the document has no payment and no contract', () => {
    expect(planProposal(proposal({}), context)).toEqual({
      contract: null,
      termination: null,
      deadline: null,
    });
  });

  it('plans the contract and a recurring auto-paying deadline built from it', () => {
    const plan = planProposal(proposal({ contract }), context);
    expect(plan.contract).toMatchObject({ kind: 'water', provider: 'Acqua Spa', owner: 'home:h1' });
    expect(plan.termination).toBeNull();
    expect(plan.deadline).toEqual({
      title: 'WATER · Acqua Spa',
      dueOn: '2027-01-15',
      amount: '54.00',
      recurrence: 'quarterly',
      autoPay: true,
    });
  });

  it('keeps the payment of the document and adds the recurrence of the contract', () => {
    const plan = planProposal(
      proposal({
        contract,
        payment: { title: 'Acqua', amountCents: 5400, dueOn: '2027-01-15', directDebit: false },
      }),
      context,
    );
    expect(plan.deadline).toEqual({
      title: 'Acqua',
      dueOn: '2027-01-15',
      amount: '54.00',
      recurrence: 'quarterly',
      autoPay: true,
    });
  });

  it('drops an empty provider from the deadline title', () => {
    const plan = planProposal(proposal({ contract: { ...contract, provider: '' } }), context);
    expect(plan.deadline?.title).toBe('WATER');
  });

  it('plans a termination against the matching contract and nothing else', () => {
    const plan = planProposal(
      proposal({
        contract: {
          ...contract,
          kind: 'gas',
          provider: 'Energia Verde',
          terminatesOn: '2027-01-31',
        },
      }),
      context,
    );
    expect(plan).toEqual({
      contract: null,
      termination: { contractId: 'c-gas', on: '2027-01-31' },
      deadline: null,
    });
  });

  it('plans a termination without a target when nothing matches', () => {
    const plan = planProposal(
      proposal({ contract: { ...contract, kind: 'mobile', terminatesOn: '2027-01-31' } }),
      context,
    );
    expect(plan.termination).toEqual({ contractId: '', on: '2027-01-31' });
  });
});
