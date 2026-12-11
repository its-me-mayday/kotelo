import { formatAmountInput, parseAmount } from '@kotelo/domain';
import { describe, expect, it } from 'vitest';
import { readDeadlineForm } from './deadline-draft';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

describe('parseAmount', () => {
  it('reads euro amounts written the italian or the english way', () => {
    expect(parseAmount('87,35')).toBe(8735);
    expect(parseAmount('1.234,50 €')).toBe(123450);
    expect(parseAmount('87.35')).toBe(8735);
    expect(parseAmount('720')).toBe(72000);
  });

  it('treats an empty amount as none and rejects nonsense', () => {
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('dieci')).toBeUndefined();
    expect(parseAmount('-5')).toBeUndefined();
    expect(parseAmount('1,234')).toBeUndefined();
  });

  it('writes cents back as an input value', () => {
    expect(formatAmountInput(8735)).toBe('87.35');
  });
});

describe('readDeadlineForm', () => {
  const complete = {
    withDeadline: 'on',
    deadlineTitle: ' Pagare la bolletta luce ',
    deadlineDueOn: '2026-12-20',
    deadlineAmount: '87,35',
  };

  it('returns nothing when no deadline is wanted', () => {
    expect(readDeadlineForm(form({ ...complete, withDeadline: '' }))).toBeNull();
  });

  it('reads a wanted deadline', () => {
    expect(readDeadlineForm(form(complete))).toEqual({
      title: 'Pagare la bolletta luce',
      dueOn: '2026-12-20',
      amountCents: 8735,
      recurrence: 'none',
      autoPay: false,
    });
    expect(readDeadlineForm(form({ ...complete, deadlineAutoPay: 'on' }))?.autoPay).toBe(true);
    expect(
      readDeadlineForm(form({ ...complete, deadlineRecurrence: 'bimonthly' }))?.recurrence,
    ).toBe('bimonthly');
    expect(readDeadlineForm(form({ ...complete, deadlineAmount: '' }))?.amountCents).toBeNull();
  });

  it('rejects an incomplete deadline', () => {
    expect(readDeadlineForm(form({ ...complete, deadlineTitle: '' }))).toBeUndefined();
    expect(readDeadlineForm(form({ ...complete, deadlineDueOn: '2026-13-01' }))).toBeUndefined();
    expect(readDeadlineForm(form({ ...complete, deadlineAmount: 'tanti' }))).toBeUndefined();
    expect(readDeadlineForm(form({ withDeadline: 'on' }))).toBeUndefined();
    expect(readDeadlineForm(form({ ...complete, deadlineRecurrence: 'daily' }))).toBeUndefined();
  });
});
