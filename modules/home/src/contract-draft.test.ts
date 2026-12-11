import { describe, expect, it } from 'vitest';
import { readContractForm, readTerminationForm } from './contract-draft.js';

const owners = { homeIds: ['h-main'], memberIds: ['m-luca'] };

const form = (fields: Record<string, string | string[]>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    (Array.isArray(value) ? value : [value]).forEach((item) => {
      data.append(name, item);
    });
  });
  return data;
};

const complete = {
  withContract: 'on',
  contractKind: 'internet',
  contractProvider: ' FibraCasa ',
  contractReference: '7781203',
  contractStartsOn: '2025-06-10',
  contractEndsOn: '2027-06-10',
  contractAutoRenew: 'on',
  contractNoticeDays: '30',
  contractAmount: '29,90',
  contractFrequency: 'monthly',
  contractInstallments: '24',
  contractNextDueOn: '2026-12-16',
  contractPaymentMethod: 'direct_debit',
  contractHighlights: ['Vincolo di 24 mesi', ' ', 'Penale di 49 euro'],
  contractOwner: 'home:h-main',
};

describe('readContractForm', () => {
  it('returns nothing when no contract is wanted', () => {
    expect(readContractForm(form({ ...complete, withContract: '' }), owners)).toBeNull();
  });

  it('reads a complete contract for a home', () => {
    expect(readContractForm(form(complete), owners)).toEqual({
      kind: 'internet',
      provider: 'FibraCasa',
      reference: '7781203',
      startsOn: '2025-06-10',
      endsOn: '2027-06-10',
      autoRenew: true,
      noticeDays: 30,
      installmentCents: 2990,
      frequency: 'monthly',
      installments: 24,
      nextDueOn: '2026-12-16',
      paymentMethod: 'direct_debit',
      highlights: ['Vincolo di 24 mesi', 'Penale di 49 euro'],
      homeId: 'h-main',
      memberId: null,
    });
  });

  it('reads a minimal contract for a person', () => {
    expect(
      readContractForm(
        form({
          withContract: 'on',
          contractKind: 'mobile',
          contractProvider: 'Mobilia',
          contractOwner: 'member:m-luca',
        }),
        owners,
      ),
    ).toEqual({
      kind: 'mobile',
      provider: 'Mobilia',
      reference: null,
      startsOn: null,
      endsOn: null,
      autoRenew: false,
      noticeDays: null,
      installmentCents: null,
      frequency: null,
      installments: null,
      nextDueOn: null,
      paymentMethod: null,
      highlights: [],
      homeId: null,
      memberId: 'm-luca',
    });
  });

  it('rejects anything malformed', () => {
    const broken: Record<string, string>[] = [
      { contractKind: 'boat' },
      { contractProvider: '' },
      { contractFrequency: 'daily' },
      { contractStartsOn: '2025-13-01' },
      { contractEndsOn: '2024-01-01' },
      { contractNextDueOn: 'soon' },
      { contractNoticeDays: '-1' },
      { contractNoticeDays: '999' },
      { contractInstallments: '0' },
      { contractAmount: 'tanti' },
      { contractOwner: 'home:elsewhere' },
      { contractOwner: 'member:stranger' },
      { contractOwner: '' },
      { contractPaymentMethod: 'barter' },
    ];
    broken.forEach((change) => {
      expect(readContractForm(form({ ...complete, ...change }), owners)).toBeUndefined();
    });
  });
});

describe('readTerminationForm', () => {
  const read = (entries: Record<string, string>) => {
    const data = new FormData();
    Object.entries(entries).forEach(([name, value]) => {
      data.set(name, value);
    });
    return readTerminationForm(data, ['c-gas']);
  };

  it('reads which contract closes and when', () => {
    expect(read({})).toBeNull();
    expect(read({ terminateContract: '' })).toBeNull();
    expect(read({ terminateContract: 'c-gas', terminateOn: '2027-01-31' })).toEqual({
      contractId: 'c-gas',
      on: '2027-01-31',
    });
    expect(read({ terminateContract: 'c-other', terminateOn: '2027-01-31' })).toBeUndefined();
    expect(read({ terminateContract: 'c-gas', terminateOn: 'soon' })).toBeUndefined();
    expect(read({ terminateContract: 'c-gas' })).toBeUndefined();
  });
});
