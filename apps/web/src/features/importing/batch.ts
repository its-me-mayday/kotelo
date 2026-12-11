import {
  defaultsFor,
  fileProblem,
  suggestTitle,
  type DraftProblem,
  type FileFacts,
} from '../documents/draft';
import type { Visibility } from '../documents/filter';
import type { Proposal } from '../reading/proposal';
import { formatAmountInput } from '../today/deadline-draft';
import type { CategoryGroup } from '../today/labels';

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
    },
    summary: '',
    savedId: null,
  };
};

export const withProposal = (item: ImportItem, proposal: Proposal): ImportItem => ({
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
    withDeadline: proposal.payment !== null,
    deadlineTitle: proposal.payment?.title ?? '',
    deadlineDueOn: proposal.payment?.dueOn ?? '',
    deadlineAmount:
      proposal.payment === null ? '' : formatAmountInput(proposal.payment.amountCents),
  },
});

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
      ] as const)
    : []),
];

export interface BatchCount {
  readonly total: number;
  readonly reading: number;
  readonly importable: number;
  readonly saved: number;
}

export const countBatch = (items: readonly ImportItem[]): BatchCount => ({
  total: items.length,
  reading: items.filter((item) => item.status === 'reading').length,
  importable: items.filter(importable).length,
  saved: items.filter((item) => item.status === 'saved').length,
});
