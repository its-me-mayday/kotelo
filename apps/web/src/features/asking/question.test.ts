import { describe, expect, it } from 'vitest';
import type { Contract } from '@kotelo/home';
import {
  askingInstructions,
  askingRequest,
  familySnapshot,
  parseAnswer,
  questionLimit,
  readQuestion,
  type FamilyFacts,
} from './question';

const contract = (overrides: Partial<Contract> = {}): Contract => ({
  id: 'c1',
  documentId: 'd-luce',
  documentTitle: 'Contratto luce',
  homeId: 'h1',
  memberId: null,
  kind: 'electricity',
  provider: 'Energia Verde',
  reference: 'POD IT001',
  startsOn: '2025-02-01',
  endsOn: null,
  autoRenew: true,
  noticeDays: 30,
  installmentCents: 8735,
  frequency: 'bimonthly',
  installments: null,
  nextDueOn: '2026-12-29',
  paymentMethod: 'direct_debit',
  highlights: ['Prezzo fisso'],
  terminatedOn: null,
  terminationDocumentId: null,
  ...overrides,
});

const facts: FamilyFacts = {
  today: '2026-12-11',
  viewer: 'Luca',
  viewerId: 'm1',
  members: [
    { id: 'm1', displayName: 'Luca', hasAccount: true, birthDate: '1992-05-10' },
    { id: 'm2', displayName: 'Nicole', hasAccount: true, birthDate: '1993-02-01' },
    { id: 'm3', displayName: 'Edoardo', hasAccount: false, birthDate: '2019-08-30' },
  ],
  relations: [
    { fromId: 'm1', toId: 'm2', kind: 'partner' },
    { fromId: 'm1', toId: 'm3', kind: 'parent' },
    { fromId: 'm2', toId: 'm3', kind: 'parent' },
  ],
  guardianships: [{ guardianId: 'm1', wardId: 'm3' }],
  homes: [
    { id: 'h1', name: 'Casa', address: 'Via delle Mimose 4, Milano', isPrimary: true },
    { id: 'h2', name: 'Mare', address: null, isPrimary: false },
  ],
  contracts: [
    contract(),
    contract({
      id: 'c2',
      documentId: 'd-tel',
      homeId: null,
      memberId: 'm1',
      kind: 'mobile',
      provider: 'Mobilia',
      reference: null,
      installmentCents: null,
      frequency: null,
      nextDueOn: null,
      paymentMethod: null,
      autoRenew: false,
      noticeDays: null,
      startsOn: null,
      highlights: [],
      terminatedOn: '2026-12-01',
    }),
    contract({ id: 'c3', homeId: null, memberId: 'gone' }),
  ],
  deadlines: [
    {
      id: 'x1',
      title: 'Bolletta luce',
      dueOn: '2026-12-29',
      recurrence: 'bimonthly',
      amountCents: 8735,
      documentId: 'd-luce',
      documentTitle: 'Contratto luce',
      completed: false,
      autoPay: true,
      repeatUntil: null,
    },
    {
      id: 'x2',
      title: 'Fatto',
      dueOn: '2026-01-01',
      recurrence: 'none',
      amountCents: null,
      documentId: null,
      documentTitle: null,
      completed: true,
      autoPay: false,
      repeatUntil: null,
    },
  ],
  documents: [
    {
      id: 'd-luce',
      title: 'Contratto luce',
      category: 'contract.electricity',
      visibility: 'family',
      sensitive: false,
      expiresOn: null,
      subjectId: null,
      subjectName: null,
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'd-pass',
      title: 'Passaporto',
      category: 'identity.passport',
      visibility: 'personal',
      sensitive: true,
      expiresOn: '2027-02-19',
      subjectId: null,
      subjectName: 'Nicole',
      createdAt: '2026-11-01T10:00:00Z',
    },
  ],
};

describe('readQuestion', () => {
  it('accepts a tidy question and refuses empty or huge ones', () => {
    expect(readQuestion('  quale   luce ho? ')).toBe('quale luce ho?');
    expect(readQuestion('   ')).toBeNull();
    expect(readQuestion(7)).toBeNull();
    expect(readQuestion('x'.repeat(questionLimit + 1))).toBeNull();
  });
});

describe('familySnapshot', () => {
  const snapshot = familySnapshot(facts);

  it('tells who is who in the family, from the point of view of whoever asks', () => {
    expect(snapshot).toContain(
      '- Luca | the person asking | 34 years old | partner of Nicole | parent of Edoardo',
    );
    expect(snapshot).toContain(
      "- Edoardo | asker's child | 7 years old | child of Luca and Nicole | looked after by Luca until 18 | no account",
    );
    expect(snapshot).toContain("- Nicole | asker's partner | 33 years old | partner of Luca");
  });

  it('rolls automatic payments forward, counts the days and drops ended series', () => {
    const base = facts.deadlines[0];
    if (base === undefined) {
      throw new Error('fixture');
    }
    const text = familySnapshot({
      ...facts,
      deadlines: [
        { ...base, dueOn: '2026-11-29' },
        { ...base, id: 'x3', title: 'Chiuso', repeatUntil: '2026-12-01' },
        { ...base, id: 'x4', title: 'Manuale', autoPay: false, dueOn: '2026-12-05' },
        { ...base, id: 'x5', title: 'Oggi', autoPay: false, dueOn: '2026-12-11' },
      ],
    });
    expect(text).toContain('- 2027-01-29 Bolletta luce | in 49 days');
    expect(text).not.toContain('Chiuso');
    expect(text).toContain('- 2026-12-05 Manuale | 6 days overdue');
    expect(text).toContain('- 2026-12-11 Oggi | due today');
  });

  it('lists what the family knows with its trust and source, apart from what contracts already say', () => {
    const base = {
      subjectId: null,
      documentId: null,
      text: null,
      number: null,
      unit: null,
      validFrom: null,
      validTo: null,
      version: 1,
      supersedes: null,
      extractedAt: '2026-12-01T00:00:00Z',
    };
    const text = familySnapshot({
      ...facts,
      facts: [
        {
          ...base,
          id: 'f1',
          module: 'work',
          kind: 'payslip.net_monthly',
          number: 1850,
          unit: 'EUR',
          subjectId: 'm1',
          documentId: 'd9',
          status: 'documented',
        },
        {
          ...base,
          id: 'f2',
          module: 'work',
          kind: 'work.employer',
          text: 'Acme',
          validTo: '2026-06-30',
          status: 'declared',
        },
        {
          ...base,
          id: 'f3',
          module: 'home',
          kind: 'contract.provider',
          text: 'Hidden',
          status: 'documented',
        },
        {
          ...base,
          id: 'f4',
          module: 'work',
          kind: 'work.contract_type',
          text: 'old',
          status: 'inferred',
        },
        {
          ...base,
          id: 'f5',
          module: 'work',
          kind: 'work.contract_type',
          text: 'permanent',
          version: 2,
          supersedes: 'f4',
          status: 'unverified',
        },
      ],
    });
    expect(text).toContain('- payslip.net_monthly | 1850 EUR | about Luca | documented | [d9]');
    expect(text).toContain('- work.employer | Acme | until 2026-06-30 | declared | expired');
    expect(text).toContain('- work.contract_type | permanent | unverified');
    expect(text).not.toContain('Hidden');
    expect(text).not.toContain('| old');
    expect(snapshot).toContain('Knowledge:');
  });

  it('describes homes, contracts, deadlines and documents in plain lines', () => {
    expect(snapshot).toContain('Today: 2026-12-11. Asking: Luca.');
    expect(snapshot).toContain('- Casa | Via delle Mimose 4, Milano | primary home');
    expect(snapshot).toContain(
      '- [d-luce] electricity | Energia Verde | home Casa (Via delle Mimose 4, Milano) | code POD IT001 | 87.35 EUR | bimonthly | next payment 2026-12-29 | paid by direct_debit | from 2025-02-01 | renews automatically | notice 30 days | active | notes: Prezzo fisso',
    );
    expect(snapshot).toContain(
      '- [d-tel] mobile | Mobilia | person Luca | cancelled, active until 2026-12-01 | ended',
    );
    expect(snapshot).toContain('person unknown');
    expect(snapshot).toContain(
      '- 2026-12-29 Bolletta luce | in 18 days | 87.35 EUR | repeats bimonthly | paid automatically | [d-luce]',
    );
    expect(snapshot).not.toContain('Fatto');
    expect(snapshot).toContain(
      '- [d-pass] Passaporto | identity.passport | about Nicole | expires 2027-02-19 | added 2026-11-01',
    );
  });

  it('says when the family is empty', () => {
    expect(familySnapshot({ ...facts, members: [] })).toContain('Family:\n- none');
  });
});

describe('asking', () => {
  it('keeps the instructions stable and puts the question last', () => {
    expect(askingInstructions('it')).toContain('Answer in Italian');
    expect(askingInstructions('en')).toContain('json');
    expect(askingInstructions('en')).toContain('same calendar month as today');
    expect(askingRequest('records', 'domanda?')).toBe(
      'Family records:\nrecords\n\nQuestion: domanda?',
    );
  });

  it('keeps the answer and only document ids that exist', () => {
    const known = new Set(['d-luce', 'd-pass']);
    expect(
      parseAnswer(
        { answer: ' È Energia Verde. ', documents: ['d-luce', 'd-luce', 'nope', 3, 'd-pass'] },
        known,
      ),
    ).toEqual({ text: 'È Energia Verde.', documentIds: ['d-luce', 'd-pass'] });
    expect(parseAnswer({ answer: 'Ok' }, known)).toEqual({ text: 'Ok', documentIds: [] });
    expect(parseAnswer({ answer: ' ' }, known)).toBeNull();
    expect(parseAnswer(null, known)).toBeNull();
  });
});
