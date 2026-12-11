import { describe, expect, it } from 'vitest';
import {
  buildHousehold,
  isContractKind,
  isActive,
  isFrequency,
  lastDayOf,
  matchContract,
  matchHome,
  monthlyCents,
  recurrenceOf,
  scopeOf,
  slotOf,
  suggestContract,
  upcomingInstallments,
  type Contract,
  type Home,
} from './contracts';

const homes: Home[] = [
  { id: 'h-sea', name: 'Mare', address: 'Lungomare Colombo 3, Alassio', isPrimary: false },
  { id: 'h-main', name: 'Casa', address: 'Via dei Mille 12, Milano', isPrimary: true },
];

const contract = (overrides: Partial<Contract> = {}): Contract => ({
  id: 'c1',
  documentId: 'd1',
  documentTitle: 'Contratto luce',
  homeId: 'h-main',
  memberId: null,
  kind: 'electricity',
  provider: 'Energia Verde',
  reference: null,
  startsOn: '2025-02-01',
  endsOn: null,
  autoRenew: true,
  noticeDays: 30,
  installmentCents: 8700,
  frequency: 'bimonthly',
  installments: null,
  nextDueOn: '2026-12-20',
  paymentMethod: null,
  highlights: [],
  terminatedOn: null,
  terminationDocumentId: null,
  ...overrides,
});

describe('kinds', () => {
  it('puts utilities in the home and phones or gyms on the person', () => {
    expect(scopeOf('electricity')).toBe('home');
    expect(scopeOf('mortgage')).toBe('home');
    expect(scopeOf('other')).toBe('home');
    expect(scopeOf('mobile')).toBe('person');
    expect(scopeOf('gym')).toBe('person');
  });

  it('groups rent and mortgage as housing', () => {
    expect(slotOf('rent')).toBe('housing');
    expect(slotOf('mortgage')).toBe('housing');
    expect(slotOf('gas')).toBe('gas');
    expect(slotOf('gym')).toBeNull();
  });

  it('recognises kinds and frequencies', () => {
    expect(isContractKind('water')).toBe(true);
    expect(isContractKind('pizza')).toBe(false);
    expect(isFrequency('semiannual')).toBe(true);
    expect(isFrequency('daily')).toBe(false);
  });
});

describe('money', () => {
  it('turns any frequency into a monthly cost', () => {
    expect(monthlyCents(8700, 'bimonthly')).toBe(4350);
    expect(monthlyCents(21300, 'yearly')).toBe(1775);
    expect(monthlyCents(72000, 'monthly')).toBe(72000);
    expect(monthlyCents(5000, 'once')).toBe(0);
    expect(monthlyCents(null, 'monthly')).toBe(0);
    expect(monthlyCents(100, null)).toBe(0);
  });

  it('maps frequencies to deadline recurrences', () => {
    expect(recurrenceOf('bimonthly')).toBe('bimonthly');
    expect(recurrenceOf('once')).toBe('none');
  });
});

describe('upcomingInstallments', () => {
  it('lists the next payments keeping the day of the month', () => {
    expect(
      upcomingInstallments(
        { amountCents: 72000, frequency: 'monthly', nextDueOn: '2027-01-31', endsOn: null },
        3,
      ),
    ).toEqual([
      { dueOn: '2027-01-31', amountCents: 72000 },
      { dueOn: '2027-02-28', amountCents: 72000 },
      { dueOn: '2027-03-31', amountCents: 72000 },
    ]);
  });

  it('stops at the end of the contract and after a single payment', () => {
    expect(
      upcomingInstallments(
        {
          amountCents: 3900,
          frequency: 'quarterly',
          nextDueOn: '2027-03-01',
          endsOn: '2027-08-31',
        },
        6,
      ).map((item) => item.dueOn),
    ).toEqual(['2027-03-01', '2027-06-01']);
    expect(
      upcomingInstallments(
        { amountCents: 5000, frequency: 'once', nextDueOn: '2027-03-01', endsOn: null },
        6,
      ),
    ).toHaveLength(1);
  });

  it('needs a date and a frequency', () => {
    expect(
      upcomingInstallments(
        { amountCents: 1, frequency: null, nextDueOn: '2027-01-01', endsOn: null },
        3,
      ),
    ).toEqual([]);
    expect(
      upcomingInstallments(
        { amountCents: 1, frequency: 'monthly', nextDueOn: null, endsOn: null },
        3,
      ),
    ).toEqual([]);
  });
});

describe('matchHome', () => {
  it('finds the home at the same address', () => {
    expect(matchHome('VIA DEI MILLE, 12 - 20100 MILANO (MI)', homes)?.id).toBe('h-main');
    expect(matchHome('Lungomare Colombo 3 Alassio', homes)?.id).toBe('h-sea');
  });

  it('falls back to the primary home', () => {
    expect(matchHome(null, homes)?.id).toBe('h-main');
    expect(matchHome('Piazza Duomo 1, Roma', homes)?.id).toBe('h-main');
    expect(matchHome('x', homes.slice(0, 1))?.id).toBe('h-sea');
    expect(matchHome('Via dei Mille 12', [])).toBeNull();
  });
});

describe('buildHousehold', () => {
  const members = [
    { id: 'm-luca', displayName: 'Luca' },
    { id: 'm-nicole', displayName: 'Nicole' },
  ];

  it('fills the house, the people and the monthly totals', () => {
    const household = buildHousehold(
      homes,
      [
        contract(),
        contract({ id: 'c2', kind: 'mortgage', installmentCents: 72000, frequency: 'monthly' }),
        contract({ id: 'c3', kind: 'other', installmentCents: null }),
        contract({
          id: 'c4',
          homeId: null,
          memberId: 'm-luca',
          kind: 'mobile',
          installmentCents: 999,
          frequency: 'monthly',
        }),
        contract({ id: 'c5', endsOn: '2026-01-01', autoRenew: false }),
      ],
      members,
      '2026-12-11',
    );

    expect(household.houses.map((house) => house.home.id)).toEqual(['h-main', 'h-sea']);
    const main = household.houses[0];
    expect(main?.slots.find((slot) => slot.slot === 'electricity')?.contracts).toHaveLength(1);
    expect(main?.slots.find((slot) => slot.slot === 'housing')?.contracts[0]?.id).toBe('c2');
    expect(main?.slots.map((slot) => slot.slot)).toEqual(['electricity', 'housing']);
    expect(main?.others.map((item) => item.id)).toEqual(['c3']);
    expect(main?.monthlyCents).toBe(4350 + 72000);
    expect(household.people).toEqual([
      expect.objectContaining({ name: 'Luca', monthlyCents: 999 }),
    ]);
    expect(household.monthlyCents).toBe(4350 + 72000 + 999);
    expect(household.ended.map((item) => item.id)).toEqual(['c5']);
  });

  it('orders homes by name after the primary one', () => {
    const household = buildHousehold(
      [
        { id: 'b', name: 'Baita', address: null, isPrimary: false },
        { id: 'a', name: 'Appartamento', address: null, isPrimary: false },
      ],
      [],
      [],
      '2026-12-11',
    );
    expect(household.houses.map((house) => house.home.name)).toEqual(['Appartamento', 'Baita']);
  });
});

describe('termination', () => {
  const today = '2026-12-11';

  it('keeps a terminated contract active until its last day', () => {
    expect(isActive(contract({ terminatedOn: '2026-12-31' }), today)).toBe(true);
    expect(isActive(contract({ terminatedOn: '2026-12-11' }), today)).toBe(true);
    expect(isActive(contract({ terminatedOn: '2026-12-10' }), today)).toBe(false);
    expect(lastDayOf(contract({ terminatedOn: '2026-12-31' }))).toBe('2026-12-31');
    expect(lastDayOf(contract({ endsOn: '2027-06-10', autoRenew: false }))).toBe('2027-06-10');
    expect(lastDayOf(contract({ endsOn: '2027-06-10' }))).toBeNull();
  });

  it('finds the contract a termination letter refers to', () => {
    const list = [
      contract(),
      contract({ id: 'c2', kind: 'gas', provider: 'Gas Nord', reference: 'PDR 00881234567890' }),
      contract({ id: 'c3', kind: 'mobile', provider: 'Mobilia', homeId: null, memberId: 'm' }),
      contract({ id: 'c4', kind: 'mobile', provider: 'Telefonix', homeId: null, memberId: 'n' }),
      contract({ id: 'c5', kind: 'water', provider: 'Acque', terminatedOn: '2026-01-01' }),
    ];
    const find = (clue: Partial<Parameters<typeof matchContract>[0]>) =>
      matchContract({ kind: 'other', provider: '', reference: null, ...clue }, list, today)?.id ??
      null;
    expect(find({ reference: '00881234567890' })).toBe('c2');
    expect(find({ kind: 'mobile', provider: 'MOBILIA S.p.A.' })).toBe('c3');
    expect(find({ kind: 'mobile', provider: 'Sconosciuto' })).toBeNull();
    expect(find({ kind: 'electricity', provider: 'Altro fornitore' })).toBe('c1');
    expect(find({ kind: 'water', provider: 'Acque' })).toBeNull();
  });
});

describe('suggestContract', () => {
  const luce = contract({ id: 'luce', provider: 'Energia Verde' });
  const gas = contract({ id: 'gas', kind: 'gas', provider: 'Gas Sole' });

  it('finds the one contract whose provider is named in the text', () => {
    expect(suggestContract([luce, gas], 'Fattura Energia Verde S.p.A. ottobre', '2026-12-01')).toBe(
      luce,
    );
  });

  it('stays quiet when nothing or more than one contract fits', () => {
    expect(suggestContract([luce, gas], 'Bolletta del condominio', '2026-12-01')).toBeNull();
    expect(
      suggestContract([luce, gas], 'Energia Verde e Gas Sole insieme', '2026-12-01'),
    ).toBeNull();
  });

  it('ignores contracts that ended and very short provider names', () => {
    const ended = contract({ id: 'old', provider: 'Energia Verde', terminatedOn: '2026-01-01' });
    expect(suggestContract([ended], 'Energia Verde', '2026-12-01')).toBeNull();
    expect(suggestContract([contract({ provider: 'AB' })], 'AB ab', '2026-12-01')).toBeNull();
  });
});
