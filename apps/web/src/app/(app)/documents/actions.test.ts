import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentDetail, Membership } from '../../../features/documents/detail';

type Outcome = { ok: true; id: string } | { ok: false; reason: 'database' | 'storage' };

const state = vi.hoisted(() => {
  const initial = (): Outcome => ({ ok: true, id: 'new-doc' });
  return {
    membership: null as Membership | null,
    document: null as DocumentDetail | null,
    created: [] as unknown[],
    deleted: [] as string[],
    outcome: initial(),
    redirects: [] as string[],
  };
});

vi.mock('../../../adapters/supabase/readers', () => ({
  loadViewer: () =>
    Promise.resolve({ userId: 'u1', displayName: 'Luca', membership: state.membership }),
  loadMembers: () =>
    Promise.resolve([
      { id: 'm-luca', displayName: 'Luca', hasAccount: true },
      { id: 'm-edoardo', displayName: 'Edoardo', hasAccount: false },
    ]),
  loadDocument: () => Promise.resolve(state.document),
}));

vi.mock('../../../adapters/supabase/writers', () => ({
  createDocument: (_membership: Membership, draft: unknown) => {
    state.created.push(draft);
    return Promise.resolve(state.outcome);
  },
  deleteDocument: (id: string) => {
    state.deleted.push(id);
    return Promise.resolve(state.outcome);
  },
}));

vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    state.redirects.push(path);
  },
}));

const { removeDocument, uploadDocument } = await import('./actions');

const owner: Membership = { memberId: 'm-luca', familyId: 'fam', role: 'owner' };

const uploadForm = (fields: Record<string, string> = {}, withFile = true): FormData => {
  const form = new FormData();
  const values = { title: 'Pagella', category: 'note', visibility: 'family', ...fields };
  Object.entries(values).forEach(([name, value]) => {
    form.set(name, value);
  });
  if (withFile) {
    form.set('file', new File(['%PDF'], 'pagella.pdf', { type: 'application/pdf' }));
  }
  return form;
};

const empty = { errors: {}, failure: null };

describe('uploadDocument', () => {
  beforeEach(() => {
    state.membership = owner;
    state.created.length = 0;
    state.redirects.length = 0;
    state.outcome = { ok: true, id: 'new-doc' };
  });

  it('stores a valid document and opens it', async () => {
    await uploadDocument(empty, uploadForm());

    expect(state.created).toHaveLength(1);
    expect(state.redirects).toEqual(['/documents/new-doc']);
  });

  it('refuses people outside a family and read-only members', async () => {
    state.membership = null;
    expect(await uploadDocument(empty, uploadForm())).toEqual({ errors: {}, failure: 'forbidden' });
    state.membership = { ...owner, role: 'viewer' };
    expect(await uploadDocument(empty, uploadForm())).toEqual({ errors: {}, failure: 'forbidden' });
    expect(state.created).toEqual([]);
  });

  it('returns the problems of an invalid draft', async () => {
    const result = await uploadDocument(empty, uploadForm({ title: '', subjectId: 'm-stranger' }));

    expect(result).toEqual({ errors: { title: 'required', subject: 'invalid' }, failure: null });
    expect(state.created).toEqual([]);
  });

  it('asks for a file when none arrives', async () => {
    const result = await uploadDocument(empty, uploadForm({}, false));

    expect(result.errors.file).toBe('required');
  });

  it('reports a storage failure', async () => {
    state.outcome = { ok: false, reason: 'storage' };

    expect(await uploadDocument(empty, uploadForm())).toEqual({ errors: {}, failure: 'storage' });
    expect(state.redirects).toEqual([]);
  });
});

describe('removeDocument', () => {
  const document: DocumentDetail = {
    id: 'd1',
    title: 'Bolletta',
    category: 'bill',
    visibility: 'family',
    sensitive: false,
    expiresOn: null,
    subjectName: null,
    createdAt: '2026-12-01T10:00:00Z',
    ownerId: 'm-nicole',
    ownerName: 'Nicole',
    subjectId: null,
    issuedOn: null,
    file: null,
    sharedWith: [],
  };

  const removeForm = (id?: string): FormData => {
    const form = new FormData();
    if (id !== undefined) {
      form.set('id', id);
    }
    return form;
  };

  beforeEach(() => {
    state.membership = owner;
    state.document = document;
    state.deleted.length = 0;
    state.redirects.length = 0;
    state.outcome = { ok: true, id: 'd1' };
  });

  it('deletes a document the viewer may edit and returns to the list', async () => {
    await removeDocument({ failure: null }, removeForm('d1'));

    expect(state.deleted).toEqual(['d1']);
    expect(state.redirects).toEqual(['/documents']);
  });

  it('refuses requests without an id or a family', async () => {
    expect(await removeDocument({ failure: null }, removeForm())).toEqual({ failure: 'forbidden' });
    state.membership = null;
    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'forbidden',
    });
  });

  it('reports documents that are gone or hidden', async () => {
    state.document = null;

    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'missing',
    });
  });

  it('refuses documents the viewer may only read', async () => {
    state.document = { ...document, visibility: 'personal' };

    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'forbidden',
    });
    expect(state.deleted).toEqual([]);
  });

  it('reports a failed deletion', async () => {
    state.outcome = { ok: false, reason: 'storage' };

    expect(await removeDocument({ failure: null }, removeForm('d1'))).toEqual({
      failure: 'storage',
    });
  });
});
