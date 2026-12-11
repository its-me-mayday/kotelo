import { parseAmount, validDate } from '../today/deadline-draft';
import {
  isContractKind,
  isFrequency,
  isPaymentMethod,
  type ContractKind,
  type Frequency,
  type PaymentMethod,
} from './contracts';

export interface ContractDraft {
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
  readonly paymentMethod: PaymentMethod | null;
  readonly highlights: readonly string[];
  readonly homeId: string | null;
  readonly memberId: string | null;
}

export interface ContractOwners {
  readonly homeIds: readonly string[];
  readonly memberIds: readonly string[];
}

const wholeNumber = (value: string, min: number, max: number): number | null | undefined => {
  if (value === '') {
    return null;
  }
  if (!/^\d+$/.test(value)) {
    return undefined;
  }
  const parsed = Number(value);
  return parsed >= min && parsed <= max ? parsed : undefined;
};

const optionalDate = (value: string): string | null | undefined => {
  if (value === '') {
    return null;
  }
  return validDate(value) ? value : undefined;
};

const ownerOf = (
  value: string,
  owners: ContractOwners,
): { homeId: string | null; memberId: string | null } | undefined => {
  const [scope, id = ''] = value.split(':');
  if (scope === 'home' && owners.homeIds.includes(id)) {
    return { homeId: id, memberId: null };
  }
  if (scope === 'member' && owners.memberIds.includes(id)) {
    return { homeId: null, memberId: id };
  }
  return undefined;
};

export const readContractForm = (
  form: FormData,
  owners: ContractOwners,
): ContractDraft | null | undefined => {
  if (form.get('withContract') !== 'on') {
    return null;
  }
  const field = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const kind = field('contractKind');
  const provider = field('contractProvider').slice(0, 120);
  const frequencyValue = field('contractFrequency');
  const frequency = frequencyValue === '' ? null : frequencyValue;
  const startsOn = optionalDate(field('contractStartsOn'));
  const endsOn = optionalDate(field('contractEndsOn'));
  const nextDueOn = optionalDate(field('contractNextDueOn'));
  const noticeDays = wholeNumber(field('contractNoticeDays'), 0, 730);
  const installments = wholeNumber(field('contractInstallments'), 1, 600);
  const installmentCents = parseAmount(field('contractAmount'));
  const owner = ownerOf(field('contractOwner'), owners);
  const method = field('contractPaymentMethod');
  if (
    !isContractKind(kind) ||
    provider === '' ||
    (frequency !== null && !isFrequency(frequency)) ||
    startsOn === undefined ||
    endsOn === undefined ||
    nextDueOn === undefined ||
    noticeDays === undefined ||
    installments === undefined ||
    installmentCents === undefined ||
    owner === undefined ||
    (method !== '' && !isPaymentMethod(method)) ||
    (startsOn !== null && endsOn !== null && endsOn < startsOn)
  ) {
    return undefined;
  }
  const reference = field('contractReference').slice(0, 80);
  return {
    kind,
    provider,
    reference: reference === '' ? null : reference,
    startsOn,
    endsOn,
    autoRenew: form.get('contractAutoRenew') === 'on',
    noticeDays,
    installmentCents,
    frequency,
    installments,
    nextDueOn,
    paymentMethod: isPaymentMethod(method) ? method : null,
    highlights: form
      .getAll('contractHighlights')
      .filter((item) => typeof item === 'string')
      .map((item) => item.trim().slice(0, 240))
      .filter((item) => item !== '')
      .slice(0, 6),
    ...owner,
  };
};

export interface TerminationDraft {
  readonly contractId: string;
  readonly on: string;
}

export const readTerminationForm = (
  form: FormData,
  contractIds: readonly string[],
): TerminationDraft | null | undefined => {
  const contractId = form.get('terminateContract');
  if (typeof contractId !== 'string' || contractId === '') {
    return null;
  }
  const on = form.get('terminateOn');
  return contractIds.includes(contractId) && typeof on === 'string' && validDate(on)
    ? { contractId, on }
    : undefined;
};
