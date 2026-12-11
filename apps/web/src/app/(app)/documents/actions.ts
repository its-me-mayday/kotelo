'use server';

import { redirect } from 'next/navigation';
import { readDocument, type ReadingOutcome } from '../../../adapters/deepseek/document-reader';
import {
  loadContracts,
  loadDocument,
  loadHomes,
  loadMembers,
  loadViewer,
} from '../../../adapters/supabase/readers';
import {
  createContract,
  createDeadline,
  createDocument,
  deleteDocument,
  recordFact,
  recordUsage,
  terminateContract,
  type WriteOutcome,
} from '../../../adapters/supabase/writers';
import {
  canContribute,
  canEditDocument,
  type Membership,
} from '../../../features/documents/detail';
import {
  fileTypeOf,
  objectPath,
  readDraftForm,
  validateDraft,
  type DraftErrors,
  type DraftProblem,
} from '../../../features/documents/draft';
import type { ContractDraft } from '@kotelo/home';
import { readWorkForm, workFacts, type WorkProposal } from '@kotelo/work';
import { contractFacts, readContractForm, readTerminationForm } from '@kotelo/home';
import { linkableGroups } from '../../../features/house/bills';
import { readDeadlineForm } from '../../../features/today/deadline-draft';
import { appTimeZone, requestLocale } from '../../../i18n/server';
import { isoDateIn } from '../../../lib/format';

export type ActionFailure = 'forbidden' | 'database' | 'storage' | 'missing';

export interface UploadState {
  readonly errors: DraftErrors & {
    readonly deadline?: DraftProblem;
    readonly contract?: DraftProblem;
    readonly work?: DraftProblem;
  };
  readonly failure: ActionFailure | null;
}

export type SaveOutcome =
  { readonly ok: true; readonly id: string } | { readonly ok: false; readonly state: UploadState };

const contributor = async (): Promise<Membership | null> => {
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  return membership !== null && canContribute(membership) ? membership : null;
};

const refused = (failure: ActionFailure): SaveOutcome => ({
  ok: false,
  state: { errors: {}, failure },
});

export async function saveDocument(form: FormData): Promise<SaveOutcome> {
  const membership = await contributor();
  if (membership === null) {
    return refused('forbidden');
  }
  const [members, homes, contracts] = await Promise.all([
    loadMembers(),
    loadHomes(),
    loadContracts(),
  ]);
  const result = validateDraft(
    readDraftForm(form),
    members.map((member) => member.id),
  );
  const deadline = readDeadlineForm(form);
  const contract = readContractForm(form, {
    homeIds: homes.map((home) => home.id),
    memberIds: members.map((member) => member.id),
  });
  const workForm = readWorkForm(form);
  const work = workForm.ok ? workForm.work : null;
  const termination = readTerminationForm(
    form,
    contracts.map((item) => item.id),
  );
  const content = form.get('file');
  if (
    !result.ok ||
    deadline === undefined ||
    contract === undefined ||
    termination === undefined ||
    !workForm.ok ||
    !(content instanceof Blob)
  ) {
    const errors = result.ok ? {} : result.errors;
    return {
      ok: false,
      state: {
        errors: {
          ...errors,
          ...(content instanceof Blob ? {} : { file: 'required' as const }),
          ...(deadline === undefined ? { deadline: 'invalid' as const } : {}),
          ...(workForm.ok ? {} : { work: 'invalid' as const }),
          ...(contract === undefined || termination === undefined
            ? { contract: 'invalid' as const }
            : {}),
        },
        failure: null,
      },
    };
  }
  const billContract = form.get('contractId');
  const contractId =
    linkableGroups.includes(result.draft.category) &&
    contract === null &&
    typeof billContract === 'string' &&
    contracts.some((item) => item.id === billContract)
      ? billContract
      : null;
  const created = await createDocument(membership, { ...result.draft, contractId }, content);
  if (!created.ok) {
    return refused(created.reason);
  }
  const extras = [
    deadline === null ? null : () => createDeadline(membership, created.id, deadline),
    contract === null ? null : () => createContract(membership, created.id, contract),
    contract === null
      ? null
      : () => recordContractFacts(membership, created.id, result.draft.subjectId, contract),
    termination === null ? null : () => terminateContract(created.id, termination),
    work === null
      ? null
      : () => recordWorkFacts(membership, created.id, result.draft.subjectId, work),
  ];
  for (const extra of extras) {
    const added = extra === null ? null : await extra();
    if (added !== null && !added.ok) {
      await deleteDocument(created.id, {
        path: objectPath(membership.familyId, created.id, result.draft.file.name),
        name: result.draft.file.name,
        size: result.draft.file.size,
        type: result.draft.file.type,
      });
      return refused(added.reason);
    }
  }
  return { ok: true, id: created.id };
}

const recordWorkFacts = async (
  membership: Membership,
  documentId: string,
  subjectId: string | null,
  work: WorkProposal,
): Promise<WriteOutcome> => {
  for (const item of workFacts(work, { documentId, subjectId })) {
    const recorded = await recordFact(membership, item);
    if (!recorded.ok) {
      return recorded;
    }
  }
  return { ok: true, id: documentId };
};

const recordContractFacts = async (
  membership: Membership,
  documentId: string,
  subjectId: string | null,
  contract: ContractDraft,
): Promise<WriteOutcome> => {
  for (const item of contractFacts(contract, { documentId, subjectId })) {
    const recorded = await recordFact(membership, item);
    if (!recorded.ok) {
      return recorded;
    }
  }
  return { ok: true, id: documentId };
};

export async function uploadDocument(_previous: UploadState, form: FormData): Promise<UploadState> {
  const saved = await saveDocument(form);
  if (!saved.ok) {
    return saved.state;
  }
  redirect(`/documents/${saved.id}`);
}

export type OivaReading = ReadingOutcome | { readonly ok: false; readonly reason: 'forbidden' };

export async function readWithOiva(form: FormData): Promise<OivaReading> {
  const membership = await contributor();
  const file = form.get('file');
  if (membership === null || !(file instanceof Blob)) {
    return { ok: false, reason: 'forbidden' };
  }
  const [members, locale] = await Promise.all([loadMembers(), requestLocale()]);
  const name = file instanceof File ? file.name : '';
  const { outcome, usage } = await readDocument({
    bytes: new Uint8Array(await file.arrayBuffer()),
    type: fileTypeOf({ name, size: file.size, type: file.type }),
    name,
    members,
    locale,
    today: isoDateIn(new Date(), appTimeZone()),
  });
  if (usage !== null) {
    const recorded = await recordUsage(membership, usage).catch(() => false);
    process.stdout.write(
      `${JSON.stringify({
        event: 'oiva.reading',
        family: membership.familyId,
        member: membership.memberId,
        ...usage,
        recorded,
      })}\n`,
    );
  }
  return outcome;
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
