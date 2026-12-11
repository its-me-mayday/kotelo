import { cache } from 'react';
import type { DocumentSummary } from '../../features/documents/filter';
import type { Deadline } from '../../features/today/schedule';
import {
  deadlineColumns,
  documentColumns,
  toDeadline,
  toDocumentSummary,
  type DeadlineRow,
  type DocumentRow,
} from './mappers';
import { supabaseServerClient } from './server-client';

export interface Viewer {
  readonly userId: string;
  readonly displayName: string;
}

export const loadViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await supabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (data.user === null) {
    return null;
  }
  const { data: member } = await supabase
    .from('family_members')
    .select('display_name')
    .eq('user_id', data.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle<{ display_name: string }>();
  return {
    userId: data.user.id,
    displayName: member?.display_name ?? data.user.email ?? '',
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
