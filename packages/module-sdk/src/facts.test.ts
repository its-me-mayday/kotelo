import { describe, expect, it } from 'vitest';
import { fact, factStatuses } from './facts';

const source = { module: 'home', documentId: 'd1', subjectId: null, status: 'documented' } as const;

describe('fact', () => {
  it('builds a numeric fact with a unit and validity', () => {
    expect(
      fact(source, 'contract.monthly_cost', { number: 87.35, unit: 'EUR' }, { from: '2026-01-01' }),
    ).toEqual({
      ...source,
      kind: 'contract.monthly_cost',
      text: null,
      number: 87.35,
      unit: 'EUR',
      validFrom: '2026-01-01',
      validTo: null,
    });
  });

  it('builds a text fact open on both sides', () => {
    expect(fact(source, 'contract.provider', { text: 'Acme' })).toMatchObject({
      text: 'Acme',
      number: null,
      unit: null,
      validFrom: null,
      validTo: null,
    });
  });

  it('knows its statuses', () => {
    expect(factStatuses).toContain('inferred');
  });
});
