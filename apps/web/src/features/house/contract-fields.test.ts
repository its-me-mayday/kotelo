import { describe, expect, it } from 'vitest';
import type { ContractProposal } from '../reading/proposal';
import { readContractForm } from './contract-draft';
import {
  contractFieldsFrom,
  contractFormEntries,
  deadlineFromContract,
  emptyContractFields,
  ownerFor,
} from './contract-fields';
import type { Home } from './contracts';

const homes: Home[] = [
  { id: 'h-main', name: 'Casa', address: 'Via dei Mille 12, Milano', isPrimary: true },
  { id: 'h-sea', name: 'Mare', address: 'Lungomare Colombo 3, Alassio', isPrimary: false },
];

const fibre: ContractProposal = {
  kind: 'internet',
  provider: 'FibraCasa',
  reference: '7781203',
  address: 'Lungomare Colombo 3, Alassio',
  startsOn: '2025-06-10',
  endsOn: '2027-06-10',
  autoRenew: true,
  noticeDays: 30,
  installment: { amountCents: 2990, frequency: 'monthly', count: 24, nextDueOn: '2026-12-16' },
  paymentMethod: 'direct_debit',
  highlights: ['Vincolo di 24 mesi'],
  terminatesOn: null,
};

describe('ownerFor', () => {
  it('puts home contracts in the matching home and the rest on the person', () => {
    expect(ownerFor('gas', 'Via dei Mille 12', homes, 'm-luca')).toBe('home:h-main');
    expect(ownerFor('mobile', 'Via dei Mille 12', homes, 'm-luca')).toBe('member:m-luca');
    expect(ownerFor('gas', null, [], 'm-luca')).toBe('member:m-luca');
    expect(ownerFor('gym', null, homes, '')).toBe('');
  });
});

describe('contractFieldsFrom', () => {
  it('turns what oiva read into form fields', () => {
    expect(contractFieldsFrom(fibre, homes, 'm-luca')).toEqual({
      kind: 'internet',
      provider: 'FibraCasa',
      reference: '7781203',
      startsOn: '2025-06-10',
      endsOn: '2027-06-10',
      autoRenew: true,
      noticeDays: '30',
      amount: '29.90',
      frequency: 'monthly',
      count: '24',
      nextDueOn: '2026-12-16',
      paymentMethod: 'direct_debit',
      highlights: ['Vincolo di 24 mesi'],
      owner: 'home:h-sea',
    });
  });

  it('leaves unknown values empty', () => {
    expect(
      contractFieldsFrom(
        {
          ...fibre,
          reference: null,
          startsOn: null,
          endsOn: null,
          noticeDays: null,
          installment: null,
        },
        homes,
        'm-luca',
      ),
    ).toMatchObject({
      reference: '',
      noticeDays: '',
      amount: '',
      frequency: '',
      count: '',
      nextDueOn: '',
    });
    expect(
      contractFieldsFrom(
        {
          ...fibre,
          installment: { amountCents: 100, frequency: 'once', count: null, nextDueOn: null },
        },
        homes,
        'm-luca',
      ).count,
    ).toBe('');
  });
});

describe('deadlineFromContract', () => {
  it('turns the next installment into a repeating deadline', () => {
    const fields = contractFieldsFrom(fibre, homes, 'm-luca');
    expect(deadlineFromContract(fields, 'Internet · FibraCasa')).toEqual({
      title: 'Internet · FibraCasa',
      dueOn: '2026-12-16',
      amount: '29.90',
      recurrence: 'monthly',
      autoPay: true,
    });
    expect(deadlineFromContract(emptyContractFields, 'x')).toBeNull();
  });
});

describe('contractFormEntries', () => {
  it('writes fields the server reads back identically', () => {
    const fields = contractFieldsFrom(fibre, homes, 'm-luca');
    const form = new FormData();
    contractFormEntries(fields).forEach(([name, value]) => {
      form.append(name, value);
    });
    expect(readContractForm(form, { homeIds: ['h-sea'], memberIds: [] })).toMatchObject({
      kind: 'internet',
      installmentCents: 2990,
      autoRenew: true,
      paymentMethod: 'direct_debit',
      highlights: ['Vincolo di 24 mesi'],
      homeId: 'h-sea',
    });
    expect(
      Object.fromEntries(contractFormEntries({ ...fields, autoRenew: false })),
    ).not.toHaveProperty('contractAutoRenew');
  });
});
