export const recurrences = [
  'none',
  'monthly',
  'bimonthly',
  'quarterly',
  'semiannual',
  'yearly',
] as const;

export type Recurrence = (typeof recurrences)[number];

export const isRecurrence = (value: unknown): value is Recurrence =>
  recurrences.some((recurrence) => recurrence === value);
