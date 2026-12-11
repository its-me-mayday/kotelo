import { describe, expect, it } from 'vitest';
import { emptyWorkFields, workFieldsOf } from './fields';

describe('workFieldsOf', () => {
  it('writes a proposal into form fields', () => {
    expect(
      workFieldsOf({
        kind: 'payslip',
        employer: 'Acme',
        period: '2026-11',
        grossCents: 245000,
        netCents: 185000,
        contractType: 'permanent',
        role: 'Dev',
        startsOn: '2026-01-01',
        endsOn: '2027-01-01',
      }),
    ).toEqual({
      kind: 'payslip',
      employer: 'Acme',
      period: '2026-11',
      gross: '2450.00',
      net: '1850.00',
      contractType: 'permanent',
      role: 'Dev',
      startsOn: '2026-01-01',
      endsOn: '2027-01-01',
    });
  });

  it('leaves missing values empty', () => {
    expect(
      workFieldsOf({
        kind: 'employment_contract',
        employer: 'Acme',
        period: null,
        grossCents: null,
        netCents: null,
        contractType: null,
        role: null,
        startsOn: null,
        endsOn: null,
      }),
    ).toEqual({ ...emptyWorkFields, kind: 'employment_contract', employer: 'Acme' });
  });
});
