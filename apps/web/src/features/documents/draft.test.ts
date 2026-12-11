import { describe, expect, it } from 'vitest';
import {
  defaultsFor,
  fileTypeOf,
  maxFileBytes,
  objectPath,
  readDraftForm,
  storedFileName,
  suggestTitle,
  validateDraft,
  type DraftInput,
} from './draft';

const members = ['m-luca', 'm-nicole', 'm-edoardo'];

const valid: DraftInput = {
  title: '  Bolletta gas  ',
  category: 'bill',
  visibility: 'family',
  subjectId: '',
  sensitive: false,
  issuedOn: '2026-11-01',
  expiresOn: '2026-12-31',
  sharedWith: [],
  file: { name: 'gas.pdf', size: 1200, type: 'application/pdf' },
};

const errorsOf = (input: Partial<DraftInput>) => {
  const result = validateDraft({ ...valid, ...input }, members);
  return result.ok ? {} : result.errors;
};

describe('validateDraft', () => {
  it('accepts a complete draft and normalises it', () => {
    expect(validateDraft(valid, members)).toEqual({
      ok: true,
      draft: {
        title: 'Bolletta gas',
        category: 'bill',
        visibility: 'family',
        subjectId: null,
        sensitive: false,
        issuedOn: '2026-11-01',
        expiresOn: '2026-12-31',
        sharedWith: [],
        file: { name: 'gas.pdf', size: 1200, type: 'application/pdf' },
      },
    });
  });

  it('requires a file that is small enough and of a known type', () => {
    expect(errorsOf({ file: null }).file).toBe('required');
    expect(errorsOf({ file: { name: 'a.pdf', size: 0, type: 'application/pdf' } }).file).toBe(
      'required',
    );
    expect(
      errorsOf({ file: { name: 'a.pdf', size: maxFileBytes + 1, type: 'application/pdf' } }).file,
    ).toBe('tooLarge');
    expect(
      errorsOf({ file: { name: 'a.exe', size: 10, type: 'application/x-msdownload' } }).file,
    ).toBe('unsupported');
  });

  it('requires a short title', () => {
    expect(errorsOf({ title: '   ' }).title).toBe('required');
    expect(errorsOf({ title: 'x'.repeat(201) }).title).toBe('tooLong');
  });

  it('requires a known category and visibility', () => {
    expect(errorsOf({ category: 'weapons' }).category).toBe('required');
    expect(errorsOf({ visibility: 'public' }).visibility).toBe('required');
  });

  it('requires the person a personal document is about', () => {
    expect(errorsOf({ visibility: 'personal' }).subject).toBe('required');
    expect(errorsOf({ visibility: 'personal', subjectId: 'm-edoardo' })).toEqual({});
  });

  it('rejects people from outside the family', () => {
    expect(errorsOf({ subjectId: 'm-stranger' }).subject).toBe('invalid');
    expect(errorsOf({ visibility: 'shared', sharedWith: ['m-stranger'] }).sharedWith).toBe(
      'invalid',
    );
  });

  it('requires someone to share with and drops duplicates', () => {
    expect(errorsOf({ visibility: 'shared' }).sharedWith).toBe('required');
    const result = validateDraft(
      { ...valid, visibility: 'shared', sharedWith: ['m-nicole', 'm-nicole'] },
      members,
    );
    expect(result.ok && result.draft.sharedWith).toEqual(['m-nicole']);
  });

  it('ignores share choices when the document is not shared', () => {
    const result = validateDraft({ ...valid, sharedWith: ['m-nicole'] }, members);
    expect(result.ok && result.draft.sharedWith).toEqual([]);
  });

  it('keeps sensitive documents out of the family-wide view', () => {
    expect(errorsOf({ sensitive: true }).sensitive).toBe('notFamilyWide');
  });

  it('checks dates', () => {
    expect(errorsOf({ issuedOn: '2026-02-30' }).issuedOn).toBe('invalid');
    expect(errorsOf({ expiresOn: 'soon' }).expiresOn).toBe('invalid');
    expect(errorsOf({ expiresOn: '2026-10-01' }).expiresOn).toBe('beforeIssue');
    expect(errorsOf({ issuedOn: '', expiresOn: '' })).toEqual({});
  });

  it('fills in the file type from the extension when the browser leaves it empty', () => {
    const result = validateDraft(
      { ...valid, file: { name: 'IMG_1.HEIC', size: 5, type: '' } },
      members,
    );
    expect(result.ok && result.draft.file.type).toBe('image/heic');
  });
});

describe('fileTypeOf', () => {
  it('trusts the browser type and falls back to nothing for unknown extensions', () => {
    expect(fileTypeOf({ name: 'x.png', size: 1, type: 'image/png' })).toBe('image/png');
    expect(fileTypeOf({ name: 'x.zip', size: 1, type: '' })).toBe('');
    expect(fileTypeOf({ name: 'noext', size: 1, type: '' })).toBe('');
  });
});

describe('readDraftForm', () => {
  it('reads every field from the submitted form', () => {
    const form = new FormData();
    form.set('title', 'Passaporto');
    form.set('category', 'identity');
    form.set('visibility', 'shared');
    form.set('subjectId', 'm-edoardo');
    form.set('sensitive', 'on');
    form.set('issuedOn', '2026-01-01');
    form.set('expiresOn', '2036-01-01');
    form.append('sharedWith', 'm-nicole');
    form.append('sharedWith', 'm-luca');
    form.set('file', new File(['x'], 'passaporto.pdf', { type: 'application/pdf' }));

    expect(readDraftForm(form)).toEqual({
      title: 'Passaporto',
      category: 'identity',
      visibility: 'shared',
      subjectId: 'm-edoardo',
      sensitive: true,
      issuedOn: '2026-01-01',
      expiresOn: '2036-01-01',
      sharedWith: ['m-nicole', 'm-luca'],
      file: { name: 'passaporto.pdf', size: 1, type: 'application/pdf' },
    });
  });

  it('treats missing values as empty', () => {
    expect(readDraftForm(new FormData())).toMatchObject({
      title: '',
      sensitive: false,
      sharedWith: [],
      file: null,
    });
  });
});

describe('file names', () => {
  it('suggests a readable title', () => {
    expect(suggestTitle('bolletta_luce-novembre.pdf')).toBe('Bolletta luce novembre');
    expect(suggestTitle('.pdf')).toBe('Pdf');
    expect(suggestTitle('___.pdf')).toBe('');
  });

  it('stores files under a safe name', () => {
    expect(storedFileName('Carta d’identità Luca.PDF')).toBe('carta-d-identita-luca.pdf');
    expect(storedFileName('../../etc/passwd')).toBe('passwd');
    expect(storedFileName('C:\\scans\\tari.png')).toBe('tari.png');
    expect(storedFileName('???')).toBe('file');
    expect(storedFileName('scan.a b')).toBe('scan');
  });

  it('places a file under its family and document', () => {
    expect(objectPath('fam', 'doc', 'Scan 1.jpg')).toBe('fam/doc/scan-1.jpg');
  });
});

describe('defaultsFor', () => {
  it('keeps health and identity documents personal and sensitive', () => {
    expect(defaultsFor('health')).toEqual({ sensitive: true, visibility: 'personal' });
    expect(defaultsFor('bill')).toEqual({ sensitive: false, visibility: 'family' });
  });
});
