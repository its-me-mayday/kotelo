import { cache } from 'react';
import type {
  DocumentDetail,
  FamilyMember,
  Membership,
  MemberRole,
} from '../../features/documents/detail';
import { profileFromMetadata, type GoogleProfile } from '../../features/auth/google';
import type { Guardianship, Relation } from '../../features/family/relations';
import type { DocumentSummary } from '../../features/documents/filter';
import type { Contract, Home } from '@kotelo/home';
import type { Fact } from '../../features/knowledge/facts';
import type { Deadline } from '../../features/today/schedule';
import {
  contractColumns,
  deadlineColumns,
  documentColumns,
  documentDetailColumns,
  factColumns,
  toContract,
  toDeadline,
  toDocumentDetail,
  toDocumentSummary,
  toFact,
  toFamilyMember,
  homeColumns,
  toGuardianship,
  toHome,
  toRelation,
  type ContractRow,
  type DeadlineRow,
  type DocumentDetailRow,
  type DocumentRow,
  type FactRow,
  type GuardianshipRow,
  type HomeRow,
  type MemberRow,
  type RelationRow,
} from './mappers';
import {
  toBills,
  toUnlinkedBills,
  type UnlinkedBill,
  type Bill,
  type BillDeadlineRow,
  type BillDocumentRow,
} from '../../features/house/bills';
import { supabaseServerClient } from './server-client';

export interface Viewer {
  readonly userId: string;
  readonly displayName: string;
  readonly membership: Membership | null;
  readonly profile: GoogleProfile;
}

interface ViewerRow {
  readonly id: string;
  readonly family_id: string;
  readonly role: MemberRole;
  readonly display_name: string;
}

export const loadViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await supabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (data.user === null) {
    return null;
  }
  const { data: member } = await supabase
    .from('family_members')
    .select('id, family_id, role, display_name')
    .eq('user_id', data.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle<ViewerRow>();
  return {
    userId: data.user.id,
    displayName: member?.display_name ?? data.user.email ?? '',
    profile: profileFromMetadata(data.user.user_metadata),
    membership:
      member === null
        ? null
        : { memberId: member.id, familyId: member.family_id, role: member.role },
  };
});

export const loadDeadlines = cache(async (): Promise<Deadline[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('deadlines')
    .select(deadlineColumns)
    .order('due_on')
    .overrideTypes<DeadlineRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`deadlines could not be loaded: ${error.message}`);
  }
  return data.map(toDeadline);
});

export const loadDocuments = cache(async (): Promise<DocumentSummary[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('documents')
    .select(documentColumns)
    .is('archived_at', null)
    .order('created_at', { ascending: false })
    .overrideTypes<DocumentRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`documents could not be loaded: ${error.message}`);
  }
  return data.map(toDocumentSummary);
});

export const loadDocument = cache(async (id: string): Promise<DocumentDetail | null> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('documents')
    .select(documentDetailColumns)
    .eq('id', id)
    .maybeSingle<DocumentDetailRow>();
  if (error !== null) {
    throw new Error(`document could not be loaded: ${error.message}`);
  }
  return data === null ? null : toDocumentDetail(data);
});

export const loadMembers = cache(async (): Promise<FamilyMember[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('family_members')
    .select('id, display_name, user_id, birth_date')
    .eq('status', 'active')
    .order('created_at')
    .overrideTypes<MemberRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`members could not be loaded: ${error.message}`);
  }
  return data.map(toFamilyMember);
});

export const loadRelations = cache(async (): Promise<Relation[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('family_relations')
    .select('from_id, to_id, kind')
    .overrideTypes<RelationRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`relations could not be loaded: ${error.message}`);
  }
  return data.map(toRelation);
});

export const loadGuardianships = cache(async (): Promise<Guardianship[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('guardianships')
    .select('guardian_id, ward_id')
    .overrideTypes<GuardianshipRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`guardianships could not be loaded: ${error.message}`);
  }
  return data.map(toGuardianship);
});

export interface FileLinks {
  readonly view: string;
  readonly download: string;
}

const linkLifetimeSeconds = 300;

export const fileLinks = async (path: string, name: string): Promise<FileLinks | null> => {
  const supabase = await supabaseServerClient();
  const bucket = supabase.storage.from('documents');
  const [view, download] = await Promise.all([
    bucket.createSignedUrl(path, linkLifetimeSeconds),
    bucket.createSignedUrl(path, linkLifetimeSeconds, { download: name }),
  ]);
  if (view.error !== null || download.error !== null) {
    return null;
  }
  return { view: view.data.signedUrl, download: download.data.signedUrl };
};

export const loadHomes = cache(async (): Promise<Home[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('homes')
    .select(homeColumns)
    .order('created_at')
    .overrideTypes<HomeRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`homes could not be loaded: ${error.message}`);
  }
  return data.map(toHome);
});

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const loadBills = cache(async (contractIds: readonly string[]): Promise<Bill[]> => {
  const ids = contractIds.filter((id) => uuid.test(id));
  if (ids.length === 0) {
    return [];
  }
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('documents')
    .select('id, contract_id, category, title, issued_on, created_at')
    .in('contract_id', ids)
    .is('archived_at', null)
    .overrideTypes<BillDocumentRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`bills could not be loaded: ${error.message}`);
  }
  if (data.length === 0) {
    return [];
  }
  const { data: deadlines, error: deadlineError } = await supabase
    .from('deadlines')
    .select('document_id, amount_cents')
    .in(
      'document_id',
      data.map((row) => row.id),
    )
    .overrideTypes<BillDeadlineRow[], { merge: false }>();
  if (deadlineError !== null) {
    throw new Error(`bills could not be loaded: ${deadlineError.message}`);
  }
  return toBills(data, deadlines);
});

export const loadUnlinkedBills = cache(async (): Promise<UnlinkedBill[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('documents')
    .select('id, contract_id, category, title, issued_on, created_at')
    .or('category.like.bill%,category.like.contract%')
    .is('contract_id', null)
    .is('archived_at', null)
    .overrideTypes<BillDocumentRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`bills could not be loaded: ${error.message}`);
  }
  if (data.length === 0) {
    return [];
  }
  const { data: deadlines, error: deadlineError } = await supabase
    .from('deadlines')
    .select('document_id, amount_cents, title')
    .in(
      'document_id',
      data.map((row) => row.id),
    )
    .overrideTypes<BillDeadlineRow[], { merge: false }>();
  if (deadlineError !== null) {
    throw new Error(`bills could not be loaded: ${deadlineError.message}`);
  }
  return toUnlinkedBills(data, deadlines);
});

export const loadContracts = cache(async (documentId?: string): Promise<Contract[]> => {
  if (documentId !== undefined && !uuid.test(documentId)) {
    return [];
  }
  const supabase = await supabaseServerClient();
  const query = supabase.from('contracts').select(contractColumns);
  const { data, error } = await (
    documentId === undefined
      ? query
      : query.or(`document_id.eq.${documentId},termination_document_id.eq.${documentId}`)
  )
    .order('created_at')
    .overrideTypes<ContractRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`contracts could not be loaded: ${error.message}`);
  }
  return data.map(toContract);
});

export const loadFacts = cache(async (): Promise<Fact[]> => {
  const supabase = await supabaseServerClient();
  const { data, error } = await supabase
    .from('facts')
    .select(factColumns)
    .order('extracted_at', { ascending: false })
    .overrideTypes<FactRow[], { merge: false }>();
  if (error !== null) {
    throw new Error(`facts could not be loaded: ${error.message}`);
  }
  return data.map(toFact);
});
