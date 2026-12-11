import { describe, expect, it } from 'vitest';
import { formatDate, formatLongDate, formatMoney, isoDateIn } from './format';

describe('format', () => {
  it('formats a date in the locale', () => {
    expect(formatDate('it', '2026-12-25')).toBe('25 dic 2026');
    expect(formatDate('en', '2026-12-25')).toBe('Dec 25, 2026');
  });

  it('formats a long date with the weekday', () => {
    expect(formatLongDate('it', '2026-12-11')).toBe('venerdì 11 dicembre');
  });

  it('formats cents as euros', () => {
    expect(formatMoney('it', 18450).replace(/\s/g, ' ')).toBe('184,50 €');
    expect(formatMoney('en', 72000)).toBe('€720.00');
  });

  it('gives the calendar date in a time zone', () => {
    const lateEvening = new Date('2026-12-11T23:30:00Z');

    expect(isoDateIn(lateEvening, 'Europe/Rome')).toBe('2026-12-12');
    expect(isoDateIn(lateEvening, 'UTC')).toBe('2026-12-11');
  });
});
