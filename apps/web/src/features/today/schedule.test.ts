import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  groupDeadlines,
  nextDeadline,
  settle,
  upcomingCount,
  type Deadline,
} from './schedule';

const deadline = (id: string, dueOn: string, completed = false): Deadline => ({
  id,
  title: id,
  dueOn,
  recurrence: 'none',
  amountCents: null,
  documentId: null,
  documentTitle: null,
  completed,
  autoPay: false,
  repeatUntil: null,
});

const today = '2026-12-11';

describe('daysBetween', () => {
  it('counts calendar days between two dates', () => {
    expect(daysBetween(today, '2026-12-11')).toBe(0);
    expect(daysBetween(today, '2026-12-12')).toBe(1);
    expect(daysBetween(today, '2027-01-10')).toBe(30);
    expect(daysBetween(today, '2026-12-01')).toBe(-10);
  });
});

describe('groupDeadlines', () => {
  it('groups open deadlines by urgency and sorts them by date', () => {
    const groups = groupDeadlines(
      [
        deadline('later', '2027-03-01'),
        deadline('week', '2026-12-18'),
        deadline('overdue', '2026-12-09'),
        deadline('month', '2027-01-10'),
        deadline('today', '2026-12-11'),
        deadline('done', '2026-12-12', true),
      ],
      today,
    );

    expect(groups.map((group) => [group.key, group.items.map((item) => item.id)])).toEqual([
      ['overdue', ['overdue']],
      ['week', ['today', 'week']],
      ['month', ['month']],
      ['later', ['later']],
    ]);
  });

  it('omits empty groups', () => {
    expect(
      groupDeadlines([deadline('later', '2027-06-01')], today).map((group) => group.key),
    ).toEqual(['later']);
  });

  it('adds the distance in days to each item', () => {
    const [group] = groupDeadlines([deadline('week', '2026-12-14')], today);

    expect(group?.items[0]?.days).toBe(3);
  });
});

describe('nextDeadline', () => {
  it('returns the earliest open deadline, overdue first', () => {
    const next = nextDeadline(
      [
        deadline('soon', '2026-12-20'),
        deadline('late', '2026-12-01'),
        deadline('done', '2026-11-01', true),
      ],
      today,
    );

    expect(next?.id).toBe('late');
    expect(next?.days).toBe(-10);
  });

  it('returns undefined without open deadlines', () => {
    expect(nextDeadline([deadline('done', '2026-12-20', true)], today)).toBeUndefined();
  });
});

describe('upcomingCount', () => {
  it('counts open deadlines due within the window, overdue included', () => {
    const deadlines = [
      deadline('late', '2026-12-01'),
      deadline('soon', '2026-12-20'),
      deadline('edge', '2027-01-10'),
      deadline('far', '2027-01-11'),
      deadline('done', '2026-12-12', true),
    ];

    expect(upcomingCount(deadlines, today, 30)).toBe(3);
  });
});

describe('automatic payments', () => {
  const debit = (dueOn: string, recurrence: Deadline['recurrence']): Deadline => ({
    ...deadline('rid', dueOn),
    recurrence,
    autoPay: true,
    repeatUntil: null,
  });

  it('moves a paid debit to its next installment instead of flagging it', () => {
    expect(settle(debit('2026-10-31', 'monthly'), today)?.dueOn).toBe('2026-12-31');
    expect(settle(debit('2026-11-20', 'bimonthly'), today)?.dueOn).toBe('2027-01-20');
    expect(settle(debit('2026-12-11', 'monthly'), today)?.dueOn).toBe('2026-12-11');
    expect(settle(debit('2026-12-01', 'none'), today)).toBeNull();
    expect(settle(deadline('manual', '2026-12-01'), today)?.dueOn).toBe('2026-12-01');
  });

  it('never puts debits among overdue deadlines nor in the count of things to do', () => {
    const list = [
      debit('2026-12-01', 'monthly'),
      debit('2026-12-13', 'monthly'),
      deadline('a', '2026-12-14'),
    ];
    expect(groupDeadlines(list, today).find((group) => group.key === 'overdue')).toBeUndefined();
    expect(upcomingCount(list, today, 30)).toBe(1);
  });

  it('stops a series after the day its contract ends', () => {
    const closing = { ...debit('2026-12-20', 'monthly'), repeatUntil: '2027-01-31' };
    expect(nextDeadline([closing], today)?.dueOn).toBe('2026-12-20');
    const last = { ...debit('2026-12-01', 'monthly'), repeatUntil: '2026-12-20' };
    expect(nextDeadline([last], today)).toBeUndefined();
    const manual = {
      ...deadline('fee', '2026-12-15'),
      recurrence: 'monthly' as const,
      repeatUntil: '2026-12-10',
    };
    expect(nextDeadline([manual], today)).toBeUndefined();
    expect(upcomingCount([closing], today, 30)).toBe(0);
  });
});
