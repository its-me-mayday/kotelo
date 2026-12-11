import { matchesAllWords } from '../../lib/search';

export const visibilities = ['family', 'personal', 'private', 'shared'] as const;
export type Visibility = (typeof visibilities)[number];

export interface DocumentSummary {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly visibility: Visibility;
  readonly sensitive: boolean;
  readonly expiresOn: string | null;
  readonly subjectId: string | null;
  readonly subjectName: string | null;
  readonly createdAt: string;
}

export interface DocumentFilter {
  readonly visibility?: Visibility;
  readonly query?: string;
}

export const filterDocuments = <T extends DocumentSummary>(
  documents: readonly T[],
  filter: DocumentFilter,
): T[] =>
  documents.filter(
    (document) =>
      (filter.visibility === undefined || document.visibility === filter.visibility) &&
      matchesAllWords(`${document.title} ${document.category}`, filter.query ?? ''),
  );

export const countByVisibility = (
  documents: readonly DocumentSummary[],
): Readonly<Record<Visibility | 'all', number>> =>
  ({
    all: documents.length,
    ...Object.fromEntries(
      visibilities.map((visibility) => [
        visibility,
        documents.filter((document) => document.visibility === visibility).length,
      ]),
    ),
  }) as Readonly<Record<Visibility | 'all', number>>;
