import { describe, expect, it } from 'vitest';
import { readWork, readWorkForm, workFacts, workInstructions, type WorkProposal } from './work';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.append(name, value);
  });
  return data;
};

const payslip: WorkProposal = {
  kind: 'payslip',
  employer: 'Acme',
  period: '2026-11',
  grossCents: 245000,
  netCents: 185000,
  contractType: null,
  role: null,
  startsOn: null,
  endsOn: null,
};

describe('readWork', () => {
  it('reads a payslip', () => {
    expect(
      readWork({
        kind: 'payslip',
        employer: ' Acme S.r.l. ',
        period: '2026-11',
        gross_cents: 245000,
        net_cents: 185000,
        contract_type: 'permanent',
        role: 'Developer',
        starts_on: null,
        ends_on: null,
      }),
    ).toEqual({
      kind: 'payslip',
      employer: 'Acme S.r.l.',
      period: '2026-11',
      grossCents: 245000,
      netCents: 185000,
      contractType: 'permanent',
      role: 'Developer',
      startsOn: null,
      endsOn: null,
    });
  });

  it('refuses what is not a work document and leaves an unprinted employer empty', () => {
    expect(readWork(null)).toBeNull();
    expect(readWork([])).toBeNull();
    expect(readWork({ kind: 'invoice', employer: 'x' })).toBeNull();
    expect(readWork({ kind: 'payslip', employer: '  ' })).toMatchObject({ employer: '' });
    expect(readWork({ kind: 'payslip' })).toMatchObject({ employer: '' });
  });

  it('drops values that cannot be right', () => {
    expect(
      readWork({
        kind: 'employment_contract',
        employer: 'Acme',
        period: '2026-13',
        gross_cents: 1000,
        net_cents: 2000,
        contract_type: 'weird',
        starts_on: '2026-05-01',
        ends_on: '2026-01-01',
      }),
    ).toMatchObject({
      period: null,
      netCents: null,
      contractType: null,
      startsOn: '2026-05-01',
      endsOn: null,
    });
    expect(
      readWork({ kind: 'payslip', employer: 'A', gross_cents: -1, net_cents: 1.5, starts_on: 'x' }),
    ).toMatchObject({ grossCents: null, netCents: null, startsOn: null });
  });
});

describe('workInstructions', () => {
  it('describes the work object for the reader', () => {
    expect(workInstructions().join('\n')).toContain('payslip');
  });
});

describe('workFacts', () => {
  const source = { documentId: 'd1', subjectId: 'm1' };

  it('turns a payslip into facts valid for its month', () => {
    const facts = workFacts(payslip, source);
    expect(facts.map((item) => item.kind)).toEqual([
      'work.employer',
      'payslip.gross_monthly',
      'payslip.net_monthly',
    ]);
    expect(facts[2]).toMatchObject({
      module: 'work',
      number: 1850,
      unit: 'EUR',
      validFrom: '2026-11-01',
      validTo: '2026-11-30',
      status: 'documented',
      documentId: 'd1',
      subjectId: 'm1',
    });
  });

  it('leaves the window open when the period is unknown and skips missing amounts', () => {
    const facts = workFacts({ ...payslip, period: null, grossCents: null, netCents: null }, source);
    expect(facts).toHaveLength(1);
    expect(facts[0]).toMatchObject({ validFrom: null, validTo: null });
    expect(
      workFacts({ ...payslip, employer: '', grossCents: null, netCents: null }, source),
    ).toEqual([]);
    expect(workFacts({ ...payslip, kind: 'employment_contract', employer: '' }, source)).toEqual(
      [],
    );
  });

  it('turns an employment contract into facts valid for its term', () => {
    const facts = workFacts(
      {
        ...payslip,
        kind: 'employment_contract',
        period: null,
        contractType: 'fixed_term',
        role: 'Nurse',
        startsOn: '2026-01-01',
        endsOn: '2027-01-01',
      },
      source,
    );
    expect(facts.map((item) => item.kind)).toEqual([
      'work.employer',
      'work.contract_type',
      'work.role',
    ]);
    expect(facts[1]).toMatchObject({
      text: 'fixed_term',
      validFrom: '2026-01-01',
      validTo: '2027-01-01',
    });
    expect(
      workFacts({ ...payslip, kind: 'employment_contract', period: null }, source).map(
        (item) => item.kind,
      ),
    ).toEqual(['work.employer']);
  });
});

describe('readWorkForm', () => {
  const complete = {
    withWork: 'on',
    workKind: 'payslip',
    workEmployer: ' Acme ',
    workPeriod: '2026-11',
    workGross: '2.450,00',
    workNet: '1850',
    workContractType: 'permanent',
    workRole: ' Dev ',
    workStartsOn: '2026-01-01',
    workEndsOn: '2027-01-01',
  };

  it('has nothing to read when the section is off', () => {
    expect(readWorkForm(form({}))).toEqual({ ok: true, work: null });
  });

  it('reads a confirmed work document', () => {
    expect(readWorkForm(form(complete))).toEqual({
      ok: true,
      work: {
        kind: 'payslip',
        employer: 'Acme',
        period: '2026-11',
        grossCents: 245000,
        netCents: 185000,
        contractType: 'permanent',
        role: 'Dev',
        startsOn: '2026-01-01',
        endsOn: '2027-01-01',
      },
    });
  });

  it('accepts empty optional fields', () => {
    expect(
      readWorkForm(form({ withWork: 'on', workKind: 'employment_contract', workEmployer: 'Acme' })),
    ).toEqual({
      ok: true,
      work: {
        kind: 'employment_contract',
        employer: 'Acme',
        period: null,
        grossCents: null,
        netCents: null,
        contractType: null,
        role: null,
        startsOn: null,
        endsOn: null,
      },
    });
  });

  it('names what is wrong', () => {
    const bad = (change: Record<string, string>) => readWorkForm(form({ ...complete, ...change }));
    expect(bad({ workEmployer: ' ' })).toEqual({ ok: false, problem: 'employer' });
    expect(bad({ workKind: 'x' })).toEqual({ ok: false, problem: 'employer' });
    expect(bad({ workPeriod: '2026-13' })).toEqual({ ok: false, problem: 'period' });
    expect(bad({ workGross: 'tanto' })).toEqual({ ok: false, problem: 'amount' });
    expect(bad({ workNet: '9999' })).toEqual({ ok: false, problem: 'amount' });
    expect(bad({ workStartsOn: '2026-02-30' })).toEqual({ ok: false, problem: 'date' });
    expect(bad({ workEndsOn: '2025-01-01' })).toEqual({ ok: false, problem: 'date' });
  });
});
