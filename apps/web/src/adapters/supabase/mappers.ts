import type { DocumentSummary, Visibility } from '../../features/documents/filter';
import type { Deadline, Recurrence } from '../../features/today/schedule';

export interface DeadlineRow {
  readonly id: string;
  readonly title: string;
  readonly due_on: string;
  readonly recurrence: Recurrence;
  readonly amount_cents: number | null;
  readonly document_id: string | null;
  readonly completed_at: string | null;
  readonly documents: { readonly title: string } | null;
}

export interface DocumentRow {
  readonly id: string;
  readonly title: string;
  readonly category: string;
  readonly visibility: Visibility;
  readonly sensitive: boolean;
  readonly expires_on: string | null;
  readonly created_at: string;
  readonly subject: { readonly display_name: string } | null;
}

export const deadlineColumns =
  'id, title, due_on, recurrence, amount_cents, document_id, completed_at, documents(title)';

export const documentColumns =
  'id, title, category, visibility, sensitive, expires_on, created_at, subject:family_members!documents_subject_fkey(display_name)';

export const toDeadline = (row: DeadlineRow): Deadline => ({
  id: row.id,
  title: row.title,
  dueOn: row.due_on,
  recurrence: row.recurrence,
  amountCents: row.amount_cents,
  documentId: row.document_id,
  documentTitle: row.documents?.title ?? null,
  completed: row.completed_at !== null,
});

export const toDocumentSummary = (row: DocumentRow): DocumentSummary => ({
  id: row.id,
  title: row.title,
  category: row.category,
  visibility: row.visibility,
  sensitive: row.sensitive,
  expiresOn: row.expires_on,
  subjectName: row.subject?.display_name ?? null,
  createdAt: row.created_at,
});
