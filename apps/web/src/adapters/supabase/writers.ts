import type { Membership, StoredFile } from '../../features/documents/detail';
import { objectPath, type DocumentDraft } from '../../features/documents/draft';
import type { InviteDraft } from '../../features/family/invite-draft';
import type { LinkRow, PersonInput } from '../../features/family/person-draft';
import type { ContractDraft, HomePlace, TerminationDraft } from '@kotelo/home';
import type { FactInput } from '../../features/knowledge/facts';
import type { UsageRecord } from '../../features/reading/usage';
import type { DeadlineDraft } from '../../features/today/deadline-draft';
import { supabaseServerClient } from './server-client';

export type WriteOutcome =
  | { readonly ok: true; readonly id: string }
  | { readonly ok: false; readonly reason: 'database' | 'storage' };

export const createDocument = async (
  membership: Membership,
  draft: DocumentDraft,
  content: Blob,
  newId: () => string = () => crypto.randomUUID(),
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  const id = newId();
  const file: StoredFile = {
    path: objectPath(membership.familyId, id, draft.file.name),
    name: draft.file.name,
    size: draft.file.size,
    type: draft.file.type,
  };

  const inserted = await supabase.from('documents').insert({
    id,
    family_id: membership.familyId,
    owner_id: membership.memberId,
    subject_id: draft.subjectId,
    title: draft.title,
    category: draft.category,
    visibility: draft.visibility,
    sensitive: draft.sensitive,
    issued_on: draft.issuedOn,
    expires_on: draft.expiresOn,
    ...(draft.contractId === undefined || draft.contractId === null
      ? {}
      : { contract_id: draft.contractId }),
    metadata: { file },
  });
  if (inserted.error !== null) {
    return { ok: false, reason: 'database' };
  }

  const uploaded = await supabase.storage
    .from('documents')
    .upload(file.path, content, { contentType: file.type, upsert: false });
  if (uploaded.error !== null) {
    await supabase.from('documents').delete().eq('id', id);
    return { ok: false, reason: 'storage' };
  }

  if (draft.sharedWith.length > 0) {
    const shared = await supabase.from('document_shares').insert(
      draft.sharedWith.map((memberId) => ({
        document_id: id,
        family_id: membership.familyId,
        member_id: memberId,
      })),
    );
    if (shared.error !== null) {
      await supabase.storage.from('documents').remove([file.path]);
      await supabase.from('documents').delete().eq('id', id);
      return { ok: false, reason: 'database' };
    }
  }

  return { ok: true, id };
};

export const deleteDocument = async (
  id: string,
  file: StoredFile | null,
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  if (file !== null) {
    const removed = await supabase.storage.from('documents').remove([file.path]);
    if (removed.error !== null) {
      return { ok: false, reason: 'storage' };
    }
  }
  const deleted = await supabase.from('documents').delete().eq('id', id).select('id');
  if (deleted.error !== null || deleted.data.length === 0) {
    return { ok: false, reason: 'database' };
  }
  return { ok: true, id };
};

export const createDeadline = async (
  membership: Membership,
  documentId: string,
  deadline: DeadlineDraft,
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  const inserted = await supabase
    .from('deadlines')
    .insert({
      family_id: membership.familyId,
      document_id: documentId,
      created_by: membership.memberId,
      title: deadline.title,
      due_on: deadline.dueOn,
      amount_cents: deadline.amountCents,
      recurrence: deadline.recurrence,
      auto_pay: deadline.autoPay,
    })
    .select('id')
    .single<{ id: string }>();
  return inserted.error === null
    ? { ok: true, id: inserted.data.id }
    : { ok: false, reason: 'database' };
};

export const recordUsage = async (membership: Membership, usage: UsageRecord): Promise<boolean> => {
  const supabase = await supabaseServerClient();
  const inserted = await supabase.from('ai_usage').insert({
    family_id: membership.familyId,
    member_id: membership.memberId,
    purpose: usage.purpose,
    provider: usage.provider,
    model: usage.model,
    outcome: usage.outcome,
    cached_input_tokens: usage.tokens.cachedInput,
    uncached_input_tokens: usage.tokens.uncachedInput,
    output_tokens: usage.tokens.output,
    cost_usd: usage.costUsd,
    peak: usage.peak,
    duration_ms: usage.durationMs,
  });
  return inserted.error === null;
};

const insertedId = async (
  query: PromiseLike<{ data: { id: string } | null; error: unknown }>,
): Promise<WriteOutcome> => {
  const inserted = await query;
  return inserted.error === null && inserted.data !== null
    ? { ok: true, id: inserted.data.id }
    : { ok: false, reason: 'database' };
};

export const createContract = async (
  membership: Membership,
  documentId: string,
  contract: ContractDraft,
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  return insertedId(
    supabase
      .from('contracts')
      .insert({
        family_id: membership.familyId,
        document_id: documentId,
        home_id: contract.homeId,
        member_id: contract.memberId,
        kind: contract.kind,
        provider: contract.provider,
        reference: contract.reference,
        starts_on: contract.startsOn,
        ends_on: contract.endsOn,
        auto_renew: contract.autoRenew,
        notice_days: contract.noticeDays,
        installment_cents: contract.installmentCents,
        frequency: contract.frequency,
        installments: contract.installments,
        next_due_on: contract.nextDueOn,
        payment_method: contract.paymentMethod,
        highlights: [...contract.highlights],
        created_by: membership.memberId,
      })
      .select('id')
      .single<{ id: string }>(),
  );
};

export interface HomeDraft {
  readonly name: string;
  readonly address: string | null;
  readonly place: HomePlace | null;
  readonly isPrimary: boolean;
}

export const createHome = async (
  membership: Membership,
  home: HomeDraft,
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  return insertedId(
    supabase
      .from('homes')
      .insert({
        family_id: membership.familyId,
        name: home.name,
        address: home.address,
        latitude: home.place?.latitude ?? null,
        longitude: home.place?.longitude ?? null,
        place_ref: home.place?.ref ?? null,
        is_primary: home.isPrimary,
        created_by: membership.memberId,
      })
      .select('id')
      .single<{ id: string }>(),
  );
};

export const linkBill = async (documentId: string, contractId: string): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  return insertedId(
    supabase
      .from('documents')
      .update({ contract_id: contractId })
      .eq('id', documentId)
      .select('id')
      .single<{ id: string }>(),
  );
};

export const terminateContract = async (
  documentId: string,
  termination: TerminationDraft,
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  return insertedId(
    supabase
      .from('contracts')
      .update({ terminated_on: termination.on, termination_document_id: documentId })
      .eq('id', termination.contractId)
      .select('id')
      .single<{ id: string }>(),
  );
};

export const createPerson = async (
  membership: Membership,
  person: PersonInput,
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  return insertedId(
    supabase
      .from('family_members')
      .insert({
        family_id: membership.familyId,
        display_name: person.name,
        birth_date: person.birthDate,
      })
      .select('id')
      .single<{ id: string }>(),
  );
};

export const updatePerson = async (id: string, person: PersonInput): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  return insertedId(
    supabase
      .from('family_members')
      .update({ display_name: person.name, birth_date: person.birthDate })
      .eq('id', id)
      .select('id')
      .single<{ id: string }>(),
  );
};

export type LinkOutcome =
  { readonly ok: true } | { readonly ok: false; readonly reason: 'rejected' | 'database' };

const checkViolation = '23514';

export const addLink = async (membership: Membership, row: LinkRow): Promise<LinkOutcome> => {
  const supabase = await supabaseServerClient();
  const inserted =
    row.table === 'relation'
      ? await supabase.from('family_relations').insert({
          family_id: membership.familyId,
          from_id: row.relation.fromId,
          to_id: row.relation.toId,
          kind: row.relation.kind,
        })
      : await supabase.from('guardianships').insert({
          family_id: membership.familyId,
          guardian_id: row.guardianId,
          ward_id: row.wardId,
        });
  if (inserted.error === null) {
    return { ok: true };
  }
  return { ok: false, reason: inserted.error.code === checkViolation ? 'rejected' : 'database' };
};

export const removeLink = async (row: LinkRow): Promise<LinkOutcome> => {
  const supabase = await supabaseServerClient();
  const deleted =
    row.table === 'relation'
      ? await supabase
          .from('family_relations')
          .delete()
          .match({
            from_id: row.relation.fromId,
            to_id: row.relation.toId,
            kind: row.relation.kind,
          })
          .select('from_id')
      : await supabase
          .from('guardianships')
          .delete()
          .match({ guardian_id: row.guardianId, ward_id: row.wardId })
          .select('guardian_id');
  return deleted.error === null && deleted.data.length > 0
    ? { ok: true }
    : { ok: false, reason: 'database' };
};

export interface FactVersion {
  readonly version: number;
  readonly supersedes: string;
}

export const recordFact = async (
  membership: Membership,
  fact: FactInput,
  continues?: FactVersion,
): Promise<WriteOutcome> => {
  const supabase = await supabaseServerClient();
  return insertedId(
    supabase
      .from('facts')
      .insert({
        family_id: membership.familyId,
        created_by: membership.memberId,
        subject_id: fact.subjectId,
        document_id: fact.documentId,
        module: fact.module,
        kind: fact.kind,
        value_text: fact.text,
        value_number: fact.number,
        unit: fact.unit,
        valid_from: fact.validFrom,
        valid_to: fact.validTo,
        status: fact.status,
        version: continues?.version ?? 1,
        supersedes: continues?.supersedes ?? null,
      })
      .select('id')
      .single<{ id: string }>(),
  );
};

export type InviteOutcome =
  | { readonly ok: true; readonly token: string }
  | { readonly ok: false; readonly reason: 'duplicate' | 'forbidden' | 'database' };

export const createInvitation = async (
  membership: Membership,
  invite: InviteDraft,
): Promise<InviteOutcome> => {
  const supabase = await supabaseServerClient();
  const result = await supabase.rpc('create_invitation', {
    target_family: membership.familyId,
    invitee_email: invite.email,
    invitee_name: invite.name,
    invitee_role: invite.role,
  });
  const token: unknown = result.data;
  if (result.error === null && typeof token === 'string') {
    return { ok: true, token };
  }
  const code = result.error?.code;
  if (code === '23505') {
    return { ok: false, reason: 'duplicate' };
  }
  return { ok: false, reason: code === '42501' ? 'forbidden' : 'database' };
};

export const acceptInvitation = async (token: string): Promise<boolean> => {
  const supabase = await supabaseServerClient();
  const { error } = await supabase.rpc('accept_invitation', { token });
  return error === null;
};
