import { describe, expect, it } from 'vitest';
import { translator } from '../../i18n/i18n';
import { categoryGroup, relativeDays } from './labels';

describe('relativeDays', () => {
  const t = translator('it');

  it('describes today, tomorrow and future days', () => {
    expect(relativeDays(t, 0)).toBe('oggi');
    expect(relativeDays(t, 1)).toBe('domani');
    expect(relativeDays(t, 9)).toBe('tra 9 giorni');
  });

  it('describes overdue days', () => {
    expect(relativeDays(t, -1)).toBe('in ritardo di 1 giorno');
    expect(relativeDays(t, -4)).toBe('in ritardo di 4 giorni');
  });
});

describe('categoryGroup', () => {
  it('maps a category to its known group', () => {
    expect(categoryGroup('vehicle.tax')).toBe('vehicle');
    expect(categoryGroup('health')).toBe('health');
  });

  it('maps unknown categories to other', () => {
    expect(categoryGroup('garden.tools')).toBe('other');
  });
});
