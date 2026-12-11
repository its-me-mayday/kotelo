import { describe, expect, it } from 'vitest';
import { toDeadline, toDocumentSummary } from './mappers';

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
        subject: { display_name: 'Anna' },
      }),
    ).toEqual({
      id: 'd1',
      title: 'Carta d’identità',
      category: 'identity.card',
      visibility: 'personal',
      sensitive: true,
      expiresOn: '2027-05-01',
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
