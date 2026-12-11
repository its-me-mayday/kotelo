import { describe, expect, it } from 'vitest';
import { countByVisibility, filterDocuments, type DocumentSummary } from './filter';

const documentOf = (
  title: string,
  visibility: DocumentSummary['visibility'],
  category = 'note',
): DocumentSummary => ({
  id: title,
  title,
  category,
  visibility,
  sensitive: false,
  expiresOn: null,
  subjectId: null,
  subjectName: null,
  createdAt: '2026-12-01T10:00:00Z',
});

const documents = [
  documentOf('Bolletta luce', 'family', 'bill.electricity'),
  documentOf('Carta d’identità', 'personal', 'identity.card'),
  documentOf('Diario', 'private'),
  documentOf('Contratto', 'shared', 'contract'),
];

describe('filterDocuments', () => {
  it('returns every document without filters', () => {
    expect(filterDocuments(documents, {})).toHaveLength(4);
  });

  it('filters by visibility', () => {
    expect(filterDocuments(documents, { visibility: 'personal' }).map((doc) => doc.title)).toEqual([
      'Carta d’identità',
    ]);
  });

  it('searches titles ignoring case and accents', () => {
    expect(filterDocuments(documents, { query: 'IDENTITA' }).map((doc) => doc.title)).toEqual([
      'Carta d’identità',
    ]);
  });

  it('searches categories too and requires every word', () => {
    expect(
      filterDocuments(documents, { query: 'electricity bolletta' }).map((doc) => doc.title),
    ).toEqual(['Bolletta luce']);
    expect(filterDocuments(documents, { query: 'bolletta diario' })).toEqual([]);
  });

  it('ignores a blank query', () => {
    expect(filterDocuments(documents, { query: '   ' })).toHaveLength(4);
  });
});

describe('countByVisibility', () => {
  it('counts documents per visibility with a total', () => {
    expect(countByVisibility([...documents, documentOf('Bolletta gas', 'family')])).toEqual({
      all: 5,
      family: 2,
      personal: 1,
      private: 1,
      shared: 1,
    });
  });
});
