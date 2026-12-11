import type { DocumentSummary, Visibility } from './filter';

export type MemberRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface Membership {
  readonly memberId: string;
  readonly familyId: string;
  readonly role: MemberRole;
}

export interface FamilyMember {
  readonly id: string;
  readonly displayName: string;
  readonly hasAccount: boolean;
  readonly birthDate: string | null;
}

export interface StoredFile {
  readonly path: string;
  readonly name: string;
  readonly size: number;
  readonly type: string;
}

export interface DocumentDetail extends DocumentSummary {
  readonly ownerId: string;
  readonly ownerName: string;
  readonly subjectId: string | null;
  readonly issuedOn: string | null;
  readonly file: StoredFile | null;
  readonly sharedWith: readonly string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const readStoredFile = (metadata: unknown): StoredFile | null => {
  if (!isRecord(metadata) || !isRecord(metadata.file)) {
    return null;
  }
  const { path, name, size, type } = metadata.file;
  return typeof path === 'string' &&
    typeof name === 'string' &&
    typeof size === 'number' &&
    typeof type === 'string'
    ? { path, name, size, type }
    : null;
};

export const canEditDocument = (
  document: { readonly ownerId: string; readonly visibility: Visibility },
  membership: Membership,
): boolean =>
  (document.ownerId === membership.memberId && membership.role !== 'viewer') ||
  (document.visibility === 'family' &&
    (membership.role === 'owner' || membership.role === 'admin'));

export const canContribute = (membership: Membership): boolean => membership.role !== 'viewer';

export const previewKind = (type: string): 'image' | 'pdf' | 'none' => {
  if (type === 'application/pdf') {
    return 'pdf';
  }
  return type.startsWith('image/') && type !== 'image/heic' ? 'image' : 'none';
};

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) {
    return `${String(bytes)} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${String(Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
