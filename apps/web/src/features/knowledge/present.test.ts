import { describe, expect, it } from 'vitest';
import type { Translate } from '../../i18n/i18n';
import type { Fact } from './facts';
import { factLabel, factValidity, factValue } from './present';

const t: Translate = (key, params) =>
  params === undefined ? `<${key}>` : `<${key}:${JSON.stringify(params)}>`;

const fact = (over: Partial<Fact>): Fact => ({
  id: 'f',
  subjectId: null,
  documentId: 'd',
  module: 'home',
  kind: 'contract.provider',
  text: null,
  number: null,
  unit: null,
  validFrom: null,
  validTo: null,
  status: 'documented',
  version: 1,
  supersedes: null,
  extractedAt: '2026-12-12T09:00:00Z',
  ...over,
});

describe('factLabel', () => {
  it('names the kinds it knows and shows the others as they are', () => {
    expect(factLabel(t, 'payslip.net_monthly')).toBe('<fact.payslip.net_monthly>');
    expect(factLabel(t, 'custom.thing')).toBe('custom.thing');
  });
});

describe('factValue', () => {
  it('translates kinds and contract types', () => {
    expect(factValue(t, 'it', fact({ kind: 'contract.kind', text: 'internet' }))).toBe(
      '<contract.kind.internet>',
    );
    expect(factValue(t, 'it', fact({ kind: 'work.contract_type', text: 'permanent' }))).toBe(
      '<work.type.permanent>',
    );
  });

  it('writes money, with the rhythm of a payment when there is one', () => {
    expect(factValue(t, 'it', fact({ number: 1850, unit: 'EUR' }))).toContain('1850,00');
    expect(factValue(t, 'it', fact({ number: 179.4, unit: 'EUR/bimonthly' }))).toContain(
      '<contract.frequency.bimonthly>',
    );
  });

  it('writes days and plain values', () => {
    expect(factValue(t, 'it', fact({ number: 30, unit: 'days' }))).toBe('<fact.days:{"count":30}>');
    expect(factValue(t, 'it', fact({ text: 'FibraCasa' }))).toBe('FibraCasa');
  });
});

describe('factValidity', () => {
  it('shows the window a fact holds for', () => {
    expect(factValidity('it', fact({}))).toBeNull();
    expect(factValidity('it', fact({ validFrom: '2026-11-01', validTo: '2026-11-30' }))).toContain(
      '→',
    );
    expect(factValidity('it', fact({ validFrom: '2026-11-01' }))).toContain('2026');
    expect(factValidity('it', fact({ validTo: '2027-01-01' }))).toMatch(/^→ /);
  });
});
