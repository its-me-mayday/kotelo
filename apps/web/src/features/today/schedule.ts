export type Recurrence = 'none' | 'monthly' | 'bimonthly' | 'quarterly' | 'semiannual' | 'yearly';

export interface Deadline {
  readonly id: string;
  readonly title: string;
  readonly dueOn: string;
  readonly recurrence: Recurrence;
  readonly amountCents: number | null;
  readonly documentId: string | null;
  readonly documentTitle: string | null;
  readonly completed: boolean;
  readonly autoPay: boolean;
  readonly repeatUntil: string | null;
}

export interface ScheduledDeadline extends Deadline {
  readonly days: number;
}

export type GroupKey = 'overdue' | 'week' | 'month' | 'later';

export interface DeadlineGroup {
  readonly key: GroupKey;
  readonly items: readonly ScheduledDeadline[];
}

const dayInMs = 86_400_000;
const groupOrder: readonly GroupKey[] = ['overdue', 'week', 'month', 'later'];

const toUtcDay = (isoDate: string): number => Date.parse(`${isoDate}T00:00:00Z`);

export const daysBetween = (from: string, to: string): number =>
  Math.round((toUtcDay(to) - toUtcDay(from)) / dayInMs);

const groupOf = (days: number): GroupKey => {
  if (days < 0) {
    return 'overdue';
  }
  if (days <= 7) {
    return 'week';
  }
  return days <= 30 ? 'month' : 'later';
};

export const addMonths = (isoDay: string, months: number): string => {
  const [year, month, day] = isoDay.split('-').map(Number) as [number, number, number];
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return target.toISOString().slice(0, 10);
};

export const monthsBetweenRepeats: Readonly<Record<Recurrence, number>> = {
  none: 0,
  monthly: 1,
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

export const settle = (deadline: Deadline, today: string): Deadline | null => {
  if (!deadline.autoPay || deadline.dueOn >= today) {
    return deadline;
  }
  const step = monthsBetweenRepeats[deadline.recurrence];
  if (step === 0) {
    return null;
  }
  let repeats = 1;
  while (addMonths(deadline.dueOn, step * repeats) < today) {
    repeats += 1;
  }
  return { ...deadline, dueOn: addMonths(deadline.dueOn, step * repeats) };
};

const stillRuns = (deadline: Deadline): boolean =>
  deadline.repeatUntil === null || deadline.dueOn <= deadline.repeatUntil;

export const scheduleOpen = (deadlines: readonly Deadline[], today: string): ScheduledDeadline[] =>
  deadlines
    .filter((deadline) => !deadline.completed)
    .map((deadline) => settle(deadline, today))
    .filter((deadline) => deadline !== null)
    .filter(stillRuns)
    .map((deadline) => ({ ...deadline, days: daysBetween(today, deadline.dueOn) }))
    .sort((first, second) => first.days - second.days);

export const groupDeadlines = (deadlines: readonly Deadline[], today: string): DeadlineGroup[] => {
  const scheduled = scheduleOpen(deadlines, today);
  return groupOrder
    .map((key) => ({ key, items: scheduled.filter((item) => groupOf(item.days) === key) }))
    .filter((group) => group.items.length > 0);
};

export const nextDeadline = (
  deadlines: readonly Deadline[],
  today: string,
): ScheduledDeadline | undefined => scheduleOpen(deadlines, today)[0];

export const upcomingCount = (
  deadlines: readonly Deadline[],
  today: string,
  windowDays: number,
): number =>
  scheduleOpen(deadlines, today).filter(
    (deadline) => !deadline.autoPay && deadline.days <= windowDays,
  ).length;
