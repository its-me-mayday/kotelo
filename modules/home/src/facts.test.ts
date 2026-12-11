import { describe, expect, it } from 'vitest';
import type { ContractDraft } from './contract-draft';
import { contractFacts } from './facts';

const draft: ContractDraft = {
  kind: 'internet',
  provider: 'FibraCasa',
  reference: null,
  startsOn: '2025-06-10',
  endsOn: '2027-06-10',
  autoRenew: true,
  noticeDays: 30,
  installmentCents: 17940,
  frequency: 'bimonthly',
  installments: null,
  nextDueOn: null,
  paymentMethod: null,
  highlights: [],
  homeId: 'h1',
  memberId: null,
};

const source = { documentId: 'd1', subjectId: null };

describe('contractFacts', () => {
  it('publishes what the contract says, with its source and validity', () => {
    const facts = contractFacts(draft, source);
    expect(facts.map((item) => item.kind)).toEqual([
      'contract.provider',
      'contract.kind',
      'contract.monthly_cost',
      'contract.installment',
      'contract.notice_days',
    ]);
    expect(facts.every((item) => item.module === 'home' && item.documentId === 'd1')).toBe(true);
    expect(facts.every((item) => item.status === 'documented')).toBe(true);
    expect(facts[0]).toMatchObject({
      text: 'FibraCasa',
      validFrom: '2025-06-10',
      validTo: '2027-06-10',
    });
    expect(facts[2]).toMatchObject({ number: 89.7, unit: 'EUR' });
    expect(facts[3]).toMatchObject({ number: 179.4, unit: 'EUR/bimonthly' });
    expect(facts[4]).toMatchObject({ number: 30, unit: 'days' });
  });

  it('skips what the contract does not state', () => {
    const facts = contractFacts(
      { ...draft, installmentCents: null, frequency: null, noticeDays: null },
      { documentId: 'd2', subjectId: 'm1' },
    );
    expect(facts.map((item) => item.kind)).toEqual(['contract.provider', 'contract.kind']);
    expect(facts[0]?.subjectId).toBe('m1');
  });

  it('gives no monthly cost for one-off payments', () => {
    const facts = contractFacts({ ...draft, frequency: 'once' }, source);
    expect(facts.map((item) => item.kind)).not.toContain('contract.monthly_cost');
    expect(facts.map((item) => item.kind)).toContain('contract.installment');
  });
});
