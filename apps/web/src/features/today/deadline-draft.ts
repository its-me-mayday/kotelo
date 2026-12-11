import type { Recurrence } from './schedule';

export interface DeadlineDraft {
  readonly title: string;
  readonly dueOn: string;
  readonly amountCents: number | null;
  readonly recurrence: Recurrence;
  readonly autoPay: boolean;
}

const recurrences: readonly Recurrence[] = [
  'none',
  'monthly',
  'bimonthly',
  'quarterly',
  'semiannual',
  'yearly',
];

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export const validDate = (value: string): boolean => {
  if (!isoDate.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

export const parseAmount = (value: string): number | null | undefined => {
  const cleaned = value.trim().replace(/\s|€/g, '');
  if (cleaned === '') {
    return null;
  }
  const decimal = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
  if (!/^\d+(\.\d{1,2})?$/.test(decimal)) {
    return undefined;
  }
  return Math.round(Number(decimal) * 100);
};

export const formatAmountInput = (cents: number): string => (cents / 100).toFixed(2);

export const readDeadlineForm = (form: FormData): DeadlineDraft | null | undefined => {
  if (form.get('withDeadline') !== 'on') {
    return null;
  }
  const field = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim() : '';
  };
  const title = field('deadlineTitle').slice(0, 200);
  const dueOn = field('deadlineDueOn');
  const amountCents = parseAmount(field('deadlineAmount'));
  const wanted = field('deadlineRecurrence');
  const recurrence = recurrences.find((item) => item === (wanted === '' ? 'none' : wanted));
  if (title === '' || !validDate(dueOn) || amountCents === undefined || recurrence === undefined) {
    return undefined;
  }
  return { title, dueOn, amountCents, recurrence, autoPay: form.get('deadlineAutoPay') === 'on' };
};
