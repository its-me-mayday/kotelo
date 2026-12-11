import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  groupDeadlines,
  nextDeadline,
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
