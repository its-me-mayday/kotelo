'use server';

import { redirect } from 'next/navigation';
import { loadDocument, loadMembers, loadViewer } from '../../../adapters/supabase/readers';
import { createDocument, deleteDocument } from '../../../adapters/supabase/writers';
import { canContribute, canEditDocument } from '../../../features/documents/detail';
import { readDraftForm, validateDraft, type DraftErrors } from '../../../features/documents/draft';

export type ActionFailure = 'forbidden' | 'database' | 'storage' | 'missing';

export interface UploadState {
  readonly errors: DraftErrors;
  readonly failure: ActionFailure | null;
}

export async function uploadDocument(_previous: UploadState, form: FormData): Promise<UploadState> {
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  if (membership === null || !canContribute(membership)) {
    return { errors: {}, failure: 'forbidden' };
  }
  const members = await loadMembers();
  const result = validateDraft(
    readDraftForm(form),
    members.map((member) => member.id),
  );
  const content = form.get('file');
  if (!result.ok || !(content instanceof Blob)) {
    return { errors: result.ok ? { file: 'required' } : result.errors, failure: null };
  }
  const outcome = await createDocument(membership, result.draft, content);
  if (!outcome.ok) {
    return { errors: {}, failure: outcome.reason };
  }
  redirect(`/documents/${outcome.id}`);
}

export interface RemoveState {
  readonly failure: ActionFailure | null;
}

export async function removeDocument(_previous: RemoveState, form: FormData): Promise<RemoveState> {
  const id = form.get('id');
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  if (typeof id !== 'string' || membership === null) {
    return { failure: 'forbidden' };
  }
  const document = await loadDocument(id);
  if (document === null) {
    return { failure: 'missing' };
  }
  if (!canEditDocument(document, membership)) {
    return { failure: 'forbidden' };
  }
  const outcome = await deleteDocument(id, document.file);
  if (!outcome.ok) {
    return { failure: outcome.reason };
  }
  redirect('/documents');
}
