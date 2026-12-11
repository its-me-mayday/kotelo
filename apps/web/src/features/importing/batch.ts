import {
  defaultsFor,
  fileProblem,
  suggestTitle,
  type DraftProblem,
  type FileFacts,
} from '../documents/draft';
import type { Visibility } from '../documents/filter';
import { contractFormEntries, type ContractFields } from '../house/contract-fields';
import { planProposal, type PlanContext } from '../house/proposal-plan';
import type { Proposal } from '../reading/proposal';
import type { CategoryGroup } from '../today/labels';
import type { Recurrence } from '../today/schedule';

export type ItemStatus = 'waiting' | 'reading' | 'ready' | 'saving' | 'saved' | 'failed';

export interface ImportFields {
  readonly title: string;
  readonly category: CategoryGroup | '';
  readonly subjectId: string;
  readonly visibility: Visibility;
  readonly sensitive: boolean;
  readonly issuedOn: string;
  readonly expiresOn: string;
  readonly withDeadline: boolean;
  readonly deadlineTitle: string;
  readonly deadlineDueOn: string;
  readonly deadlineAmount: string;
  readonly deadlineRecurrence: Recurrence;
  readonly deadlineAutoPay: boolean;
  readonly withContract: boolean;
  readonly contract: ContractFields | null;
  readonly terminateContract: string;
  readonly terminateOn: string;
}

export interface ImportItem {
  readonly key: string;
  readonly file: FileFacts;
  readonly source: 'computer' | 'drive';
  readonly status: ItemStatus;
  readonly problem: DraftProblem | null;
  readonly fields: ImportFields;
  readonly summary: string;
  readonly savedId: string | null;
}

export const newItem = (key: string, file: FileFacts, source: ImportItem['source']): ImportItem => {
  const problem = fileProblem(file) ?? null;
  return {
    key,
    file,
    source,
    status: problem === null ? 'waiting' : 'failed',
    problem,
    fields: {
      title: suggestTitle(file.name),
      category: '',
      subjectId: '',
      visibility: 'family',
      sensitive: false,
      issuedOn: '',
      expiresOn: '',
      withDeadline: false,
      deadlineTitle: '',
      deadlineDueOn: '',
      deadlineAmount: '',
      deadlineRecurrence: 'none',
      deadlineAutoPay: false,
      withContract: false,
      contract: null,
      terminateContract: '',
      terminateOn: '',
    },
    summary: '',
    savedId: null,
  };
};

export const withProposal = <T extends ImportItem>(
  item: T,
  proposal: Proposal,
  context: PlanContext,
): T => {
  const plan = planProposal(proposal, context);
  const contract =
    plan.contract !== null && plan.contract.provider.trim() !== '' ? plan.contract : null;
  const termination =
    plan.termination !== null && plan.termination.contractId !== '' ? plan.termination : null;
  return {
    ...item,
    status: 'ready',
    summary: proposal.summary,
    fields: {
      title: proposal.title,
      category: proposal.category,
      subjectId: proposal.subjectId ?? '',
      visibility: proposal.visibility,
      sensitive: proposal.sensitive,
      issuedOn: proposal.issuedOn ?? '',
      expiresOn: proposal.expiresOn ?? '',
      withDeadline: plan.deadline !== null,
      deadlineTitle: plan.deadline?.title ?? '',
      deadlineDueOn: plan.deadline?.dueOn ?? '',
      deadlineAmount: plan.deadline?.amount ?? '',
      deadlineRecurrence: plan.deadline?.recurrence ?? 'none',
      deadlineAutoPay: plan.deadline?.autoPay ?? false,
      withContract: contract !== null || termination !== null,
      contract,
      terminateContract: termination?.contractId ?? '',
      terminateOn: termination?.on ?? '',
    },
  };
};

export const withCategory = (fields: ImportFields, category: CategoryGroup): ImportFields => {
  const defaults = defaultsFor(category);
  let visibility = defaults.visibility;
  if (visibility === 'personal' && fields.subjectId === '') {
    visibility = 'private';
  }
  return { ...fields, category, sensitive: defaults.sensitive, visibility };
};

export const withSubject = (fields: ImportFields, subjectId: string): ImportFields => {
  if (!fields.sensitive) {
    return { ...fields, subjectId };
  }
  return { ...fields, subjectId, visibility: subjectId === '' ? 'private' : 'personal' };
};

export const withVisibility = (fields: ImportFields, visibility: Visibility): ImportFields => ({
  ...fields,
  visibility,
  sensitive: visibility === 'family' ? false : fields.sensitive,
});

export const withSensitive = (fields: ImportFields, sensitive: boolean): ImportFields => {
  if (!sensitive || fields.visibility !== 'family') {
    return { ...fields, sensitive };
  }
  return { ...fields, sensitive, visibility: fields.subjectId === '' ? 'private' : 'personal' };
};

export const importable = (item: ImportItem): boolean =>
  (item.status === 'ready' || item.status === 'waiting') &&
  item.problem === null &&
  item.fields.title.trim() !== '' &&
  item.fields.category !== '';

export const toFormFields = (fields: ImportFields): readonly (readonly [string, string])[] => [
  ['title', fields.title],
  ['category', fields.category],
  ['subjectId', fields.subjectId],
  ['visibility', fields.visibility === 'shared' ? 'private' : fields.visibility],
  ...(fields.sensitive ? [['sensitive', 'on'] as const] : []),
  ['issuedOn', fields.issuedOn],
  ['expiresOn', fields.expiresOn],
  ...(fields.withDeadline
    ? ([
        ['withDeadline', 'on'],
        ['deadlineTitle', fields.deadlineTitle],
        ['deadlineDueOn', fields.deadlineDueOn],
        ['deadlineAmount', fields.deadlineAmount],
        ['deadlineRecurrence', fields.deadlineRecurrence],
        ...(fields.deadlineAutoPay ? ([['deadlineAutoPay', 'on']] as const) : []),
      ] as const)
    : []),
  ...(!fields.withContract || fields.contract === null ? [] : contractFormEntries(fields.contract)),
  ...(!fields.withContract || fields.terminateContract === ''
    ? []
    : ([
        ['terminateContract', fields.terminateContract],
        ['terminateOn', fields.terminateOn],
      ] as const)),
];

export type BatchCount = Readonly<{
  total: number;
  reading: number;
  importable: number;
  saved: number;
}>;

export const countBatch = (items: readonly ImportItem[]): BatchCount => ({
  total: items.length,
  reading: items.filter((item) => item.status === 'reading').length,
  importable: items.filter(importable).length,
  saved: items.filter((item) => item.status === 'saved').length,
});
