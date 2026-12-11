import { describe, expect, it } from 'vitest';
import {
  toDeadline,
  toDocumentDetail,
  toDocumentSummary,
  toFamilyMember,
  toGuardianship,
  toFact,
  toRelation,
} from './mappers';

describe('toDeadline', () => {
  it('maps a deadline row with its document', () => {
    expect(
      toDeadline({
        id: 'x1',
        title: 'Pagare il bollo',
        due_on: '2026-12-31',
        recurrence: 'yearly',
        amount_cents: 18450,
        document_id: 'd1',
        completed_at: null,
        documents: { title: 'Bollo auto' },
      }),
    ).toEqual({
      id: 'x1',
      title: 'Pagare il bollo',
      dueOn: '2026-12-31',
      recurrence: 'yearly',
      amountCents: 18450,
      documentId: 'd1',
      documentTitle: 'Bollo auto',
      completed: false,
      autoPay: false,
      repeatUntil: null,
    });
  });

  it('maps a deadline without document as completed when it has a completion date', () => {
    const deadline = toDeadline({
      id: 'x2',
      title: 'TARI',
      due_on: '2026-12-20',
      recurrence: 'none',
      amount_cents: null,
      document_id: null,
      completed_at: '2026-12-10T10:00:00Z',
      documents: null,
    });

    expect(deadline.documentTitle).toBeNull();
    expect(deadline.completed).toBe(true);
  });

  it('keeps the day a series ends', () => {
    const deadline = toDeadline({
      id: 'x3',
      title: 'Canone',
      due_on: '2026-12-20',
      recurrence: 'monthly',
      amount_cents: 999,
      document_id: 'd1',
      completed_at: null,
      repeat_until: '2027-01-31',
      documents: null,
    });

    expect(deadline.repeatUntil).toBe('2027-01-31');
  });
});

describe('toDocumentSummary', () => {
  it('maps a document row with its subject', () => {
    expect(
      toDocumentSummary({
        id: 'd1',
        title: 'Carta d’identità',
        category: 'identity.card',
        visibility: 'personal',
        sensitive: true,
        expires_on: '2027-05-01',
        created_at: '2026-12-01T10:00:00Z',
        subject_id: 'm-anna',
        subject: { display_name: 'Anna' },
      }),
    ).toEqual({
      id: 'd1',
      title: 'Carta d’identità',
      category: 'identity.card',
      visibility: 'personal',
      sensitive: true,
      expiresOn: '2027-05-01',
      subjectId: 'm-anna',
      subjectName: 'Anna',
      createdAt: '2026-12-01T10:00:00Z',
    });
  });

  it('maps a document without subject', () => {
    expect(
      toDocumentSummary({
        id: 'd2',
        title: 'Bolletta',
        category: 'bill',
        visibility: 'family',
        sensitive: false,
        expires_on: null,
        created_at: '2026-12-01T10:00:00Z',
        subject: null,
      }).subjectName,
    ).toBeNull();
  });
});

describe('toDocumentDetail', () => {
  it('maps the owner, the file and the people it is shared with', () => {
    expect(
      toDocumentDetail({
        id: 'd1',
        title: 'Passaporto Ludovica',
        category: 'identity',
        visibility: 'shared',
        sensitive: true,
        expires_on: '2031-01-01',
        created_at: '2026-12-01T10:00:00Z',
        subject: { display_name: 'Ludovica' },
        owner_id: 'm1',
        subject_id: 'm4',
        issued_on: '2021-01-01',
        metadata: { file: { path: 'f/d1/p.pdf', name: 'p.pdf', size: 3, type: 'application/pdf' } },
        owner: { display_name: 'Luca' },
        document_shares: [{ member: { display_name: 'Nicole' } }, { member: null }],
      }),
    ).toMatchObject({
      ownerId: 'm1',
      ownerName: 'Luca',
      subjectId: 'm4',
      subjectName: 'Ludovica',
      issuedOn: '2021-01-01',
      file: { path: 'f/d1/p.pdf', name: 'p.pdf', size: 3, type: 'application/pdf' },
      sharedWith: ['Nicole'],
    });
  });

  it('copes with a missing owner and file', () => {
    expect(
      toDocumentDetail({
        id: 'd2',
        title: 'Nota',
        category: 'note',
        visibility: 'private',
        sensitive: false,
        expires_on: null,
        created_at: '2026-12-01T10:00:00Z',
        subject: null,
        owner_id: 'm1',
        subject_id: null,
        issued_on: null,
        metadata: {},
        owner: null,
        document_shares: [],
      }),
    ).toMatchObject({ ownerName: '', file: null, sharedWith: [] });
  });
});

describe('relations', () => {
  it('maps relation and guardianship rows', () => {
    expect(toRelation({ from_id: 'a', to_id: 'b', kind: 'partner' })).toEqual({
      fromId: 'a',
      toId: 'b',
      kind: 'partner',
    });
    expect(toGuardianship({ guardian_id: 'a', ward_id: 'b' })).toEqual({
      guardianId: 'a',
      wardId: 'b',
    });
  });
});

describe('toFamilyMember', () => {
  it('tells members with an account from children without one', () => {
    expect(toFamilyMember({ id: 'm1', display_name: 'Luca', user_id: 'u1' })).toEqual({
      id: 'm1',
      displayName: 'Luca',
      hasAccount: true,
      birthDate: null,
    });
    expect(
      toFamilyMember({ id: 'm3', display_name: 'Edoardo', user_id: null, birth_date: '2019-08-30' })
        .birthDate,
    ).toBe('2019-08-30');
    expect(toFamilyMember({ id: 'm3', display_name: 'Edoardo', user_id: null }).hasAccount).toBe(
      false,
    );
  });
});

describe('toFact', () => {
  it('reads numeric strings and keeps the provenance', () => {
    expect(
      toFact({
        id: 'f1',
        subject_id: 'm1',
        document_id: 'd1',
        module: 'home',
        kind: 'contract.monthly_cost',
        value_text: null,
        value_number: '87.35',
        unit: 'EUR',
        valid_from: null,
        valid_to: '2027-01-01',
        status: 'documented',
        version: 2,
        supersedes: 'f0',
        extracted_at: '2026-12-12T09:00:00Z',
      }),
    ).toEqual({
      id: 'f1',
      subjectId: 'm1',
      documentId: 'd1',
      module: 'home',
      kind: 'contract.monthly_cost',
      text: null,
      number: 87.35,
      unit: 'EUR',
      validFrom: null,
      validTo: '2027-01-01',
      status: 'documented',
      version: 2,
      supersedes: 'f0',
      extractedAt: '2026-12-12T09:00:00Z',
    });
  });

  it('keeps text values', () => {
    expect(
      toFact({
        id: 'f2',
        subject_id: null,
        document_id: null,
        module: 'work',
        kind: 'work.employer',
        value_text: 'Acme',
        value_number: null,
        unit: null,
        valid_from: null,
        valid_to: null,
        status: 'declared',
        version: 1,
        supersedes: null,
        extracted_at: '2026-12-12T09:00:00Z',
      }),
    ).toMatchObject({ text: 'Acme', number: null });
  });
});
