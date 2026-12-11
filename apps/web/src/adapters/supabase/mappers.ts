import { type Recurrence } from '@kotelo/domain';
import type { Contract, ContractKind, Frequency, Home, PaymentMethod } from '@kotelo/home';
import {
  readStoredFile,
  type DocumentDetail,
  type FamilyMember,
} from '../../features/documents/detail';
import type { Guardianship, Relation, RelationKind } from '../../features/family/relations';
import type { DocumentSummary, Visibility } from '../../features/documents/filter';
import type { Fact, FactStatus } from '../../features/knowledge/facts';
import type { Deadline } from '../../features/today/schedule';

export interface DeadlineRow {
  readonly id: string;
  readonly title: string;
  readonly due_on: string;
  readonly recurrence: Recurrence;
  readonly amount_cents: number | null;
  readonly document_id: string | null;
  readonly completed_at: string | null;
  readonly auto_pay?: boolean;
  readonly repeat_until?: string | null;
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
  readonly subject_id?: string | null;
  readonly subject: { readonly display_name: string } | null;
}

export const deadlineColumns =
  'id, title, due_on, recurrence, amount_cents, document_id, completed_at, auto_pay, repeat_until, documents(title)';

export const documentColumns =
  'id, title, category, visibility, sensitive, expires_on, created_at, subject_id, subject:family_members!documents_subject_fkey(display_name)';

export const toDeadline = (row: DeadlineRow): Deadline => ({
  id: row.id,
  title: row.title,
  dueOn: row.due_on,
  recurrence: row.recurrence,
  amountCents: row.amount_cents,
  documentId: row.document_id,
  documentTitle: row.documents?.title ?? null,
  completed: row.completed_at !== null,
  autoPay: row.auto_pay === true,
  repeatUntil: row.repeat_until ?? null,
});

export const toDocumentSummary = (row: DocumentRow): DocumentSummary => ({
  id: row.id,
  title: row.title,
  category: row.category,
  visibility: row.visibility,
  sensitive: row.sensitive,
  expiresOn: row.expires_on,
  subjectId: row.subject_id ?? null,
  subjectName: row.subject?.display_name ?? null,
  createdAt: row.created_at,
});

export interface DocumentDetailRow extends DocumentRow {
  readonly owner_id: string;
  readonly subject_id: string | null;
  readonly issued_on: string | null;
  readonly metadata: unknown;
  readonly owner: { readonly display_name: string } | null;
  readonly document_shares: readonly {
    readonly member: { readonly display_name: string } | null;
  }[];
}

export const documentDetailColumns = `${documentColumns}, owner_id, subject_id, issued_on, metadata, owner:family_members!documents_owner_fkey(display_name), document_shares(member:family_members!document_shares_member_fkey(display_name))`;

export const toDocumentDetail = (row: DocumentDetailRow): DocumentDetail => ({
  ...toDocumentSummary(row),
  ownerId: row.owner_id,
  ownerName: row.owner?.display_name ?? '',
  subjectId: row.subject_id,
  issuedOn: row.issued_on,
  file: readStoredFile(row.metadata),
  sharedWith: row.document_shares.flatMap((share) =>
    share.member === null ? [] : [share.member.display_name],
  ),
});

export interface MemberRow {
  readonly id: string;
  readonly display_name: string;
  readonly user_id: string | null;
  readonly birth_date?: string | null;
}

export interface RelationRow {
  readonly from_id: string;
  readonly to_id: string;
  readonly kind: RelationKind;
}

export interface GuardianshipRow {
  readonly guardian_id: string;
  readonly ward_id: string;
}

export interface FactRow {
  readonly id: string;
  readonly subject_id: string | null;
  readonly document_id: string | null;
  readonly module: string;
  readonly kind: string;
  readonly value_text: string | null;
  readonly value_number: number | string | null;
  readonly unit: string | null;
  readonly valid_from: string | null;
  readonly valid_to: string | null;
  readonly status: FactStatus;
  readonly version: number;
  readonly supersedes: string | null;
  readonly extracted_at: string;
}

export const factColumns =
  'id, subject_id, document_id, module, kind, value_text, value_number, unit, valid_from, valid_to, status, version, supersedes, extracted_at';

export const toFact = (row: FactRow): Fact => ({
  id: row.id,
  subjectId: row.subject_id,
  documentId: row.document_id,
  module: row.module,
  kind: row.kind,
  text: row.value_text,
  number: row.value_number === null ? null : Number(row.value_number),
  unit: row.unit,
  validFrom: row.valid_from,
  validTo: row.valid_to,
  status: row.status,
  version: row.version,
  supersedes: row.supersedes,
  extractedAt: row.extracted_at,
});

export const toRelation = (row: RelationRow): Relation => ({
  fromId: row.from_id,
  toId: row.to_id,
  kind: row.kind,
});

export const toGuardianship = (row: GuardianshipRow): Guardianship => ({
  guardianId: row.guardian_id,
  wardId: row.ward_id,
});

export const toFamilyMember = (row: MemberRow): FamilyMember => ({
  id: row.id,
  displayName: row.display_name,
  hasAccount: row.user_id !== null,
  birthDate: row.birth_date ?? null,
});

export interface HomeRow {
  readonly id: string;
  readonly name: string;
  readonly address: string | null;
  readonly is_primary: boolean;
  readonly latitude?: number | string | null;
  readonly longitude?: number | string | null;
  readonly place_ref?: string | null;
}

export const homeColumns = 'id, name, address, is_primary, latitude, longitude, place_ref';

export const toHome = (row: HomeRow): Home => {
  const latitude =
    row.latitude === null || row.latitude === undefined ? null : Number(row.latitude);
  const longitude =
    row.longitude === null || row.longitude === undefined ? null : Number(row.longitude);
  const home: Home = {
    id: row.id,
    name: row.name,
    address: row.address,
    isPrimary: row.is_primary,
  };
  return latitude === null || longitude === null || !row.place_ref
    ? home
    : { ...home, place: { ref: row.place_ref, latitude, longitude } };
};

export const contractColumns =
  'id, document_id, home_id, member_id, kind, provider, reference, starts_on, ends_on, auto_renew, notice_days, installment_cents, frequency, installments, next_due_on, payment_method, highlights, terminated_on, termination_document_id, documents!contracts_document_fkey(title)';

export interface ContractRow {
  readonly id: string;
  readonly document_id: string;
  readonly home_id: string | null;
  readonly member_id: string | null;
  readonly kind: ContractKind;
  readonly provider: string;
  readonly reference: string | null;
  readonly starts_on: string | null;
  readonly ends_on: string | null;
  readonly auto_renew: boolean;
  readonly notice_days: number | null;
  readonly installment_cents: number | string | null;
  readonly frequency: Frequency | null;
  readonly installments: number | null;
  readonly next_due_on: string | null;
  readonly payment_method?: PaymentMethod | null;
  readonly highlights: readonly string[] | null;
  readonly terminated_on?: string | null;
  readonly termination_document_id?: string | null;
  readonly documents: { readonly title: string } | null;
}

export const toContract = (row: ContractRow): Contract => ({
  id: row.id,
  documentId: row.document_id,
  documentTitle: row.documents?.title ?? '',
  homeId: row.home_id,
  memberId: row.member_id,
  kind: row.kind,
  provider: row.provider,
  reference: row.reference,
  startsOn: row.starts_on,
  endsOn: row.ends_on,
  autoRenew: row.auto_renew,
  noticeDays: row.notice_days,
  installmentCents: row.installment_cents === null ? null : Number(row.installment_cents),
  frequency: row.frequency,
  installments: row.installments,
  nextDueOn: row.next_due_on,
  paymentMethod: row.payment_method ?? null,
  highlights: row.highlights ?? [],
  terminatedOn: row.terminated_on ?? null,
  terminationDocumentId: row.termination_document_id ?? null,
});
