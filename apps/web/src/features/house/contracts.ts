import { normalize } from '../../lib/search';
import type { Recurrence } from '../today/schedule';

export const homeKinds = [
  'electricity',
  'gas',
  'water',
  'internet',
  'waste',
  'mortgage',
  'rent',
  'condominium',
  'home_insurance',
] as const;

export const personalKinds = [
  'mobile',
  'car_insurance',
  'health_insurance',
  'gym',
  'subscription',
] as const;

export const contractKinds = [...homeKinds, ...personalKinds, 'other'] as const;

export type ContractKind = (typeof contractKinds)[number];

export const frequencies = [
  'monthly',
  'bimonthly',
  'quarterly',
  'semiannual',
  'yearly',
  'once',
] as const;

export type Frequency = (typeof frequencies)[number];

export type ContractScope = 'home' | 'person';

export const isContractKind = (value: unknown): value is ContractKind =>
  contractKinds.some((kind) => kind === value);

export const isFrequency = (value: unknown): value is Frequency =>
  frequencies.some((frequency) => frequency === value);

export const scopeOf = (kind: ContractKind): ContractScope =>
  personalKinds.some((personal) => personal === kind) ? 'person' : 'home';

export const houseSlots = [
  'electricity',
  'gas',
  'water',
  'internet',
  'waste',
  'housing',
  'condominium',
  'home_insurance',
] as const;

export type HouseSlot = (typeof houseSlots)[number];

export const slotOf = (kind: ContractKind): HouseSlot | null => {
  if (kind === 'mortgage' || kind === 'rent') {
    return 'housing';
  }
  return houseSlots.find((slot) => slot === kind) ?? null;
};

const monthsBetween: Readonly<Record<Frequency, number>> = {
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
  once: 0,
};

export const recurrenceOf = (frequency: Frequency): Recurrence =>
  frequency === 'once' ? 'none' : frequency;

export const monthlyCents = (amountCents: number | null, frequency: Frequency | null): number => {
  if (amountCents === null || frequency === null || frequency === 'once') {
    return 0;
  }
  return Math.round(amountCents / monthsBetween[frequency]);
};

const addMonths = (isoDay: string, months: number): string => {
  const [year, month, day] = isoDay.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
};

export interface Installment {
  readonly dueOn: string;
  readonly amountCents: number | null;
}

export interface InstallmentPlan {
  readonly amountCents: number | null;
  readonly frequency: Frequency | null;
  readonly nextDueOn: string | null;
  readonly endsOn: string | null;
}

export const upcomingInstallments = (plan: InstallmentPlan, count: number): Installment[] => {
  if (plan.nextDueOn === null || plan.frequency === null) {
    return [];
  }
  const step = monthsBetween[plan.frequency];
  const dates: Installment[] = [];
  for (let index = 0; index < count; index += 1) {
    const dueOn = addMonths(plan.nextDueOn, step * index);
    if ((plan.endsOn !== null && dueOn > plan.endsOn) || (step === 0 && index > 0)) {
      break;
    }
    dates.push({ dueOn, amountCents: plan.amountCents });
  }
  return dates;
};

export interface Home {
  readonly id: string;
  readonly name: string;
  readonly address: string | null;
  readonly isPrimary: boolean;
}

const words = (value: string): string[] =>
  normalize(value)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1);

export const matchHome = (address: string | null, homes: readonly Home[]): Home | null => {
  const primary = homes.find((home) => home.isPrimary) ?? homes[0] ?? null;
  if (address === null || address.trim() === '') {
    return primary;
  }
  const wanted = new Set(words(address));
  let best: { home: Home; score: number } | null = null;
  for (const home of homes) {
    const score = words(home.address ?? '').filter((word) => wanted.has(word)).length;
    if (score > 1 && (best === null || score > best.score)) {
      best = { home, score };
    }
  }
  return best?.home ?? primary;
};

export interface Contract {
  readonly id: string;
  readonly documentId: string;
  readonly documentTitle: string;
  readonly homeId: string | null;
  readonly memberId: string | null;
  readonly kind: ContractKind;
  readonly provider: string;
  readonly reference: string | null;
  readonly startsOn: string | null;
  readonly endsOn: string | null;
  readonly autoRenew: boolean;
  readonly noticeDays: number | null;
  readonly installmentCents: number | null;
  readonly frequency: Frequency | null;
  readonly installments: number | null;
  readonly nextDueOn: string | null;
  readonly highlights: readonly string[];
}

export const isActive = (contract: Contract, today: string): boolean =>
  contract.endsOn === null || contract.endsOn >= today || contract.autoRenew;

export interface HouseView {
  readonly home: Home;
  readonly slots: readonly { readonly slot: HouseSlot; readonly contracts: readonly Contract[] }[];
  readonly others: readonly Contract[];
  readonly monthlyCents: number;
}

export interface PersonView {
  readonly memberId: string;
  readonly name: string;
  readonly contracts: readonly Contract[];
  readonly monthlyCents: number;
}

export interface Household {
  readonly houses: readonly HouseView[];
  readonly people: readonly PersonView[];
  readonly monthlyCents: number;
  readonly ended: readonly Contract[];
}

const monthly = (contracts: readonly Contract[]): number =>
  contracts.reduce(
    (total, contract) => total + monthlyCents(contract.installmentCents, contract.frequency),
    0,
  );

export const buildHousehold = (
  homes: readonly Home[],
  contracts: readonly Contract[],
  members: readonly { readonly id: string; readonly displayName: string }[],
  today: string,
): Household => {
  const active = contracts.filter((contract) => isActive(contract, today));
  const houses = [...homes]
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.name.localeCompare(b.name))
    .map((home): HouseView => {
      const own = active.filter((contract) => contract.homeId === home.id);
      return {
        home,
        slots: houseSlots.map((slot) => ({
          slot,
          contracts: own.filter((contract) => slotOf(contract.kind) === slot),
        })),
        others: own.filter((contract) => slotOf(contract.kind) === null),
        monthlyCents: monthly(own),
      };
    });
  const people = members
    .map((member): PersonView => {
      const own = active.filter((contract) => contract.memberId === member.id);
      return {
        memberId: member.id,
        name: member.displayName,
        contracts: own,
        monthlyCents: monthly(own),
      };
    })
    .filter((person) => person.contracts.length > 0);
  return {
    houses,
    people,
    monthlyCents: monthly(active),
    ended: contracts.filter((contract) => !isActive(contract, today)),
  };
};
