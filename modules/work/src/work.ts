import { fact, normalize, parseAmount, validDate, type FactDraft } from '@kotelo/module-sdk';

export const workKinds = ['payslip', 'employment_contract'] as const;

export type WorkKind = (typeof workKinds)[number];

export const contractTypes = ['permanent', 'fixed_term', 'apprenticeship', 'other'] as const;

export type ContractType = (typeof contractTypes)[number];

export const isWorkKind = (value: unknown): value is WorkKind =>
  workKinds.some((kind) => kind === value);

export const isContractType = (value: unknown): value is ContractType =>
  contractTypes.some((type) => type === value);

export interface WorkProposal {
  readonly kind: WorkKind;
  readonly employer: string;
  readonly period: string | null;
  readonly grossCents: number | null;
  readonly netCents: number | null;
  readonly contractType: ContractType | null;
  readonly role: string | null;
  readonly startsOn: string | null;
  readonly endsOn: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const text = (value: unknown, limit: number): string =>
  typeof value === 'string' ? value.trim().slice(0, limit) : '';

const optionalText = (value: unknown, limit: number): string | null => {
  const found = text(value, limit);
  return found === '' ? null : found;
};

const day = (value: unknown): string | null =>
  typeof value === 'string' && validDate(value) ? value : null;

const month = (value: unknown): string | null =>
  typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : null;

const cents = (value: unknown): number | null =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;

export const readWork = (value: unknown): WorkProposal | null => {
  if (!isRecord(value) || !isWorkKind(value.kind)) {
    return null;
  }
  const employer = text(value.employer, 120);
  const startsOn = day(value.starts_on);
  const endsOn = day(value.ends_on);
  const gross = cents(value.gross_cents);
  const net = cents(value.net_cents);
  return {
    kind: value.kind,
    employer,
    period: month(value.period),
    grossCents: gross,
    netCents: net !== null && gross !== null && net > gross ? null : net,
    contractType: isContractType(value.contract_type) ? value.contract_type : null,
    role: optionalText(value.role, 120),
    startsOn,
    endsOn: endsOn !== null && startsOn !== null && endsOn < startsOn ? null : endsOn,
  };
};

export const workExample = JSON.stringify({
  kind: 'payslip',
  employer: 'Acme S.r.l.',
  period: '2026-11',
  gross_cents: 245000,
  net_cents: 185000,
  contract_type: 'permanent',
  role: 'Software developer',
  starts_on: null,
  ends_on: null,
});

export const workInstructions = (): string[] => [
  'work: when the document is a payslip (busta paga, cedolino) or an employment contract (contratto di lavoro, lettera di assunzione), describe it; otherwise null. Use category work for these documents.',
  '  kind: payslip or employment_contract. employer: copy the company name exactly as printed in the document as the one paying the salary. If it is not clearly printed, use an empty string: never guess and never use a name you merely know. Poste Italiane, banks and payment services are not the employer unless the document says the employee works for them. Never the employee and never an address or a VAT number.',
  '  period: for a payslip the month it pays as YYYY-MM, otherwise null. gross_cents and net_cents: monthly gross (lordo) and net (netto in busta) in euro cents for a payslip, otherwise null.',
  `  contract_type: one of ${contractTypes.join(', ')}, or null. role: the job title, or null. starts_on and ends_on: contract dates, or null.`,
  `  A payslip looks like this: ${workExample}`,
];

const lastDay = (period: string): string => {
  const [year, monthNumber] = period.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
};

export interface WorkSource {
  readonly documentId: string;
  readonly subjectId: string | null;
}

const employerFact = (
  origin: Pick<FactDraft, 'module' | 'documentId' | 'subjectId' | 'status'>,
  work: WorkProposal,
  window: { readonly from?: string | null; readonly to?: string | null },
): FactDraft[] =>
  work.employer === '' ? [] : [fact(origin, 'work.employer', { text: work.employer }, window)];

export const workFacts = (work: WorkProposal, source: WorkSource): FactDraft[] => {
  const origin = {
    module: 'work',
    documentId: source.documentId,
    subjectId: source.subjectId,
    status: 'documented',
  } as const;
  if (work.kind === 'payslip') {
    const window =
      work.period === null ? {} : { from: `${work.period}-01`, to: lastDay(work.period) };
    return [
      ...employerFact(origin, work, window),
      ...(work.grossCents === null
        ? []
        : [
            fact(
              origin,
              'payslip.gross_monthly',
              { number: work.grossCents / 100, unit: 'EUR' },
              window,
            ),
          ]),
      ...(work.netCents === null
        ? []
        : [
            fact(
              origin,
              'payslip.net_monthly',
              { number: work.netCents / 100, unit: 'EUR' },
              window,
            ),
          ]),
    ];
  }
  const window = { from: work.startsOn, to: work.endsOn };
  return [
    ...employerFact(origin, work, window),
    ...(work.contractType === null
      ? []
      : [fact(origin, 'work.contract_type', { text: work.contractType }, window)]),
    ...(work.role === null ? [] : [fact(origin, 'work.role', { text: work.role }, window)]),
  ];
};

export type WorkProblem = 'employer' | 'amount' | 'date' | 'period';

export type WorkFormResult =
  | { readonly ok: true; readonly work: WorkProposal | null }
  | { readonly ok: false; readonly problem: WorkProblem };

const field = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
};

export const readWorkForm = (form: FormData): WorkFormResult => {
  if (form.get('withWork') !== 'on') {
    return { ok: true, work: null };
  }
  const kind = field(form, 'workKind');
  const employer = field(form, 'workEmployer').slice(0, 120);
  if (!isWorkKind(kind) || normalize(employer) === '') {
    return { ok: false, problem: 'employer' };
  }
  const period = field(form, 'workPeriod');
  if (period !== '' && month(period) === null) {
    return { ok: false, problem: 'period' };
  }
  const gross = parseAmount(field(form, 'workGross'));
  const net = parseAmount(field(form, 'workNet'));
  if (gross === undefined || net === undefined || (gross !== null && net !== null && net > gross)) {
    return { ok: false, problem: 'amount' };
  }
  const startsOn = field(form, 'workStartsOn');
  const endsOn = field(form, 'workEndsOn');
  if (
    (startsOn !== '' && !validDate(startsOn)) ||
    (endsOn !== '' && !validDate(endsOn)) ||
    (startsOn !== '' && endsOn !== '' && endsOn < startsOn)
  ) {
    return { ok: false, problem: 'date' };
  }
  const type = field(form, 'workContractType');
  return {
    ok: true,
    work: {
      kind,
      employer,
      period: period === '' ? null : period,
      grossCents: gross,
      netCents: net,
      contractType: isContractType(type) ? type : null,
      role: optionalText(field(form, 'workRole'), 120),
      startsOn: startsOn === '' ? null : startsOn,
      endsOn: endsOn === '' ? null : endsOn,
    },
  };
};
