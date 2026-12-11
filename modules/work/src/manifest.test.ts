import { createRegistry } from '@kotelo/module-sdk';
import { describe, expect, it } from 'vitest';
import { workModule } from './manifest';

describe('workModule', () => {
  it('registers on its own', () => {
    const result = createRegistry({ modules: [workModule], enabled: ['work'] });
    expect(result.ok && result.value.has('work.profile')).toBe(true);
    expect(result.ok && result.value.documentKinds()).toEqual(['payslip', 'employment_contract']);
  });

  it('is absent when switched off', () => {
    const result = createRegistry({ modules: [workModule], enabled: [] });
    expect(result.ok && result.value.has('work.profile')).toBe(false);
  });
});
