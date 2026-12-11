import { describe, expect, it } from 'vitest';
import {
  canContribute,
  canEditDocument,
  formatBytes,
  previewKind,
  readStoredFile,
  type Membership,
} from './detail';

const luca: Membership = { memberId: 'm-luca', familyId: 'f', role: 'owner' };
const guest: Membership = { memberId: 'm-guest', familyId: 'f', role: 'viewer' };
const helper: Membership = { memberId: 'm-helper', familyId: 'f', role: 'member' };

describe('readStoredFile', () => {
  it('reads the file kept in the document metadata', () => {
    expect(
      readStoredFile({
        file: { path: 'f/d/a.pdf', name: 'a.pdf', size: 10, type: 'application/pdf' },
      }),
    ).toEqual({ path: 'f/d/a.pdf', name: 'a.pdf', size: 10, type: 'application/pdf' });
  });

  it('ignores metadata without a well formed file', () => {
    expect(readStoredFile(null)).toBeNull();
    expect(readStoredFile([])).toBeNull();
    expect(readStoredFile({})).toBeNull();
    expect(readStoredFile({ file: { path: 'x', name: 'x', size: '10', type: 'x' } })).toBeNull();
  });
});

describe('canEditDocument', () => {
  it('lets owners of the document edit it', () => {
    expect(canEditDocument({ ownerId: 'm-helper', visibility: 'private' }, helper)).toBe(true);
  });

  it('lets family owners edit family documents only', () => {
    expect(canEditDocument({ ownerId: 'm-helper', visibility: 'family' }, luca)).toBe(true);
    expect(canEditDocument({ ownerId: 'm-helper', visibility: 'personal' }, luca)).toBe(false);
  });

  it('never lets viewers edit', () => {
    expect(canEditDocument({ ownerId: 'm-guest', visibility: 'family' }, guest)).toBe(false);
  });

  it('lets everyone but viewers add documents', () => {
    expect(canContribute(helper)).toBe(true);
    expect(canContribute(guest)).toBe(false);
  });
});

describe('previewKind', () => {
  it('previews pdfs and common images', () => {
    expect(previewKind('application/pdf')).toBe('pdf');
    expect(previewKind('image/png')).toBe('image');
    expect(previewKind('image/heic')).toBe('none');
    expect(previewKind('text/plain')).toBe('none');
  });
});

describe('formatBytes', () => {
  it('uses a readable unit', () => {
    expect(formatBytes(900)).toBe('900 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(3.5 * 1024 * 1024)).toBe('3.5 MB');
  });
});
