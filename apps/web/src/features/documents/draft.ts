import { categoryGroups, type CategoryGroup } from '../today/labels';
import { visibilities, type Visibility } from './filter';

export const maxFileBytes = 25 * 1024 * 1024;

export const fileTypes = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
} as const;

const allowedTypes: readonly string[] = Object.values(fileTypes);

export const sensitiveGroups: readonly CategoryGroup[] = ['health', 'identity', 'work'];

export interface FileFacts {
  readonly name: string;
  readonly size: number;
  readonly type: string;
}

export interface DraftInput {
  readonly title: string;
  readonly category: string;
  readonly visibility: string;
  readonly subjectId: string;
  readonly sensitive: boolean;
  readonly issuedOn: string;
  readonly expiresOn: string;
  readonly sharedWith: readonly string[];
  readonly file: FileFacts | null;
}

export interface DocumentDraft {
  readonly title: string;
  readonly category: CategoryGroup;
  readonly visibility: Visibility;
  readonly subjectId: string | null;
  readonly sensitive: boolean;
  readonly issuedOn: string | null;
  readonly expiresOn: string | null;
  readonly sharedWith: readonly string[];
  readonly contractId?: string | null;
  readonly file: FileFacts;
}

export type DraftField =
  | 'file'
  | 'title'
  | 'category'
  | 'visibility'
  | 'subject'
  | 'sharedWith'
  | 'sensitive'
  | 'issuedOn'
  | 'expiresOn';

export type DraftProblem =
  'required' | 'tooLarge' | 'unsupported' | 'tooLong' | 'invalid' | 'notFamilyWide' | 'beforeIssue';

export type DraftErrors = Partial<Record<DraftField, DraftProblem>>;

export type DraftResult =
  | { readonly ok: true; readonly draft: DocumentDraft }
  | { readonly ok: false; readonly errors: DraftErrors };

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

const parseDate = (value: string): string | null | undefined => {
  if (value === '') {
    return null;
  }
  if (!isoDate.test(value)) {
    return undefined;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? undefined
    : value;
};

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase();
};

export const fileTypeOf = (file: FileFacts): string => {
  if (file.type !== '') {
    return file.type;
  }
  const extension = extensionOf(file.name);
  return extension in fileTypes ? fileTypes[extension as keyof typeof fileTypes] : '';
};

const isCategory = (value: string): value is CategoryGroup =>
  (categoryGroups as readonly string[]).includes(value);

const isVisibility = (value: string): value is Visibility =>
  (visibilities as readonly string[]).includes(value);

export const fileProblem = (file: FileFacts | null): DraftProblem | undefined => {
  if (file === null || file.size === 0) {
    return 'required';
  }
  if (file.size > maxFileBytes) {
    return 'tooLarge';
  }
  return allowedTypes.includes(fileTypeOf(file)) ? undefined : 'unsupported';
};

const titleProblem = (title: string): DraftProblem | undefined => {
  if (title === '') {
    return 'required';
  }
  return title.length > 200 ? 'tooLong' : undefined;
};

export const validateDraft = (input: DraftInput, memberIds: readonly string[]): DraftResult => {
  const errors: Partial<Record<DraftField, DraftProblem | undefined>> = {};
  const title = input.title.trim();
  const subjectId = input.subjectId === '' ? null : input.subjectId;
  const issuedOn = parseDate(input.issuedOn);
  const expiresOn = parseDate(input.expiresOn);
  const sharedWith = [...new Set(input.sharedWith)];

  errors.file = fileProblem(input.file);
  errors.title = titleProblem(title);
  if (!isCategory(input.category)) {
    errors.category = 'required';
  }
  if (!isVisibility(input.visibility)) {
    errors.visibility = 'required';
  }
  if (subjectId !== null && !memberIds.includes(subjectId)) {
    errors.subject = 'invalid';
  } else if (subjectId === null && input.visibility === 'personal') {
    errors.subject = 'required';
  }
  if (input.visibility === 'shared') {
    if (sharedWith.length === 0) {
      errors.sharedWith = 'required';
    } else if (!sharedWith.every((id) => memberIds.includes(id))) {
      errors.sharedWith = 'invalid';
    }
  }
  if (input.sensitive && input.visibility === 'family') {
    errors.sensitive = 'notFamilyWide';
  }
  if (issuedOn === undefined) {
    errors.issuedOn = 'invalid';
  }
  if (expiresOn === undefined) {
    errors.expiresOn = 'invalid';
  } else if (expiresOn !== null && typeof issuedOn === 'string' && expiresOn < issuedOn) {
    errors.expiresOn = 'beforeIssue';
  }

  const found = Object.fromEntries(
    Object.entries(errors).filter(([, problem]) => problem !== undefined),
  ) as DraftErrors;
  if (
    Object.keys(found).length > 0 ||
    input.file === null ||
    !isCategory(input.category) ||
    !isVisibility(input.visibility)
  ) {
    return { ok: false, errors: found };
  }
  return {
    ok: true,
    draft: {
      title,
      category: input.category,
      visibility: input.visibility,
      subjectId,
      sensitive: input.sensitive,
      issuedOn: issuedOn ?? null,
      expiresOn: expiresOn ?? null,
      sharedWith: input.visibility === 'shared' ? sharedWith : [],
      file: { ...input.file, type: fileTypeOf(input.file) },
    },
  };
};

export const readDraftForm = (form: FormData): DraftInput => {
  const text = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value : '';
  };
  const file = form.get('file');
  return {
    title: text('title'),
    category: text('category'),
    visibility: text('visibility'),
    subjectId: text('subjectId'),
    sensitive: text('sensitive') === 'on',
    issuedOn: text('issuedOn'),
    expiresOn: text('expiresOn'),
    sharedWith: form.getAll('sharedWith').filter((value) => typeof value === 'string'),
    file:
      file !== null && typeof file !== 'string'
        ? { name: file.name, size: file.size, type: file.type }
        : null,
  };
};

export const suggestTitle = (fileName: string): string => {
  const dot = fileName.lastIndexOf('.');
  const base = (dot > 0 ? fileName.slice(0, dot) : fileName)
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return base === '' ? '' : `${base.charAt(0).toUpperCase()}${base.slice(1)}`.slice(0, 200);
};

export const storedFileName = (path: string): string => {
  const fileName = path.split(/[\\/]/).pop() ?? '';
  const extension = extensionOf(fileName);
  const dot = fileName.lastIndexOf('.');
  const base = (dot > 0 ? fileName.slice(0, dot) : fileName)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const safeExtension = /^[a-z0-9]{1,8}$/.test(extension) ? `.${extension}` : '';
  return `${base === '' ? 'file' : base}${safeExtension}`;
};

export const objectPath = (familyId: string, documentId: string, fileName: string): string =>
  `${familyId}/${documentId}/${storedFileName(fileName)}`;

export const defaultsFor = (
  category: CategoryGroup,
): { readonly sensitive: boolean; readonly visibility: Visibility } =>
  sensitiveGroups.includes(category)
    ? { sensitive: true, visibility: 'personal' }
    : { sensitive: false, visibility: 'family' };
