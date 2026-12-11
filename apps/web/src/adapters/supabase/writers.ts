import type { Membership, StoredFile } from '../../features/documents/detail';
import { objectPath, type DocumentDraft } from '../../features/documents/draft';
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
