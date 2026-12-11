import { describe, expect, it } from 'vitest';
import { addMonths, validDate } from './dates.js';
import { formatAmountInput, parseAmount } from './money.js';
import { isRecurrence, recurrences } from './recurrence.js';
import { normalize } from './text.js';

describe('normalize', () => {
  it('lowercases, drops accents and apostrophes', () => {
    expect(normalize('  Carta d’Identità ')).toBe('carta d identita');
  });
});

describe('validDate', () => {
  it('accepts real calendar days only', () => {
    expect(validDate('2026-12-11')).toBe(true);
    expect(validDate('2026-02-30')).toBe(false);
    expect(validDate('11/12/2026')).toBe(false);
  });
});

describe('addMonths', () => {
  it('keeps the day when it exists and clamps it otherwise', () => {
    expect(addMonths('2026-10-31', 2)).toBe('2026-12-31');
    expect(addMonths('2026-12-31', 2)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-03-15', 12)).toBe('2027-03-15');
  });
});

describe('amounts', () => {
  it('reads European and plain notation into cents', () => {
    expect(parseAmount('87,35')).toBe(8735);
    expect(parseAmount('1.234,50 €')).toBe(123450);
    expect(parseAmount('87.35')).toBe(8735);
    expect(parseAmount('720')).toBe(72000);
  });

  it('tells empty from invalid', () => {
    expect(parseAmount('  ')).toBeNull();
    expect(parseAmount('dieci')).toBeUndefined();
    expect(parseAmount('-5')).toBeUndefined();
    expect(parseAmount('1,234')).toBeUndefined();
  });

  it('writes cents back the way a form expects them', () => {
    expect(formatAmountInput(8735)).toBe('87.35');
    expect(formatAmountInput(72000)).toBe('720.00');
  });
});

describe('recurrence', () => {
  it('knows its values', () => {
    expect(recurrences).toContain('quarterly');
    expect(isRecurrence('yearly')).toBe(true);
    expect(isRecurrence('weekly')).toBe(false);
    expect(isRecurrence(undefined)).toBe(false);
  });
});
