import { beforeEach, describe, expect, it, vi } from 'vitest';

interface State {
  membership: { memberId: string; familyId: string; role: 'owner' | 'viewer' } | null;
  documents: Record<string, { ownerId: string; visibility: string; category: string }>;
  linked: string[];
  revalidated: string[];
}

const state = vi.hoisted((): State => ({
  membership: null,
  documents: {},
  linked: [],
  revalidated: [],
}));

vi.mock('../../../../adapters/supabase/readers', () => ({
  loadViewer: () => Promise.resolve({ membership: state.membership }),
  loadContracts: () => Promise.resolve([{ id: 'c-luce', documentId: 'own' }]),
  loadDocument: (id: string) => Promise.resolve(state.documents[id] ?? null),
}));

vi.mock('../../../../adapters/supabase/writers', () => ({
  linkBill: (documentId: string, contractId: string) => {
    state.linked.push(`${documentId}>${contractId}`);
    return Promise.resolve({ ok: true, id: documentId });
  },
}));

vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => {
    state.revalidated.push(path);
  },
}));

const { linkBills } = await import('./link-actions');

const form = (contractId: string | null, ids: string[]): FormData => {
  const data = new FormData();
  if (contractId !== null) {
    data.set('contractId', contractId);
  }
  ids.forEach((id) => {
    data.append('documentId', id);
  });
  return data;
};

describe('linkBills', () => {
  beforeEach(() => {
    state.membership = { memberId: 'm-luca', familyId: 'fam', role: 'owner' };
    state.documents = {
      a: { ownerId: 'm-luca', visibility: 'family', category: 'bill.electricity' },
      b: { ownerId: 'm-luca', visibility: 'family', category: 'identity' },
      c: { ownerId: 'm-other', visibility: 'private', category: 'bill' },
      d: { ownerId: 'm-luca', visibility: 'family', category: 'contract.addendum' },
      own: { ownerId: 'm-luca', visibility: 'family', category: 'contract.supply' },
    };
    state.linked.length = 0;
    state.revalidated.length = 0;
  });

  it('links the bills and contract documents the viewer may edit, and nothing else', async () => {
    await linkBills(form('c-luce', ['a', 'b', 'c', 'd', 'own', 'gone']));
    expect(state.linked).toEqual(['a>c-luce', 'd>c-luce']);
    expect(state.revalidated).toEqual(['/documents/[id]']);
  });

  it('does nothing for a stranger, a viewer without rights or an unknown contract', async () => {
    await linkBills(form('c-unknown', ['a']));
    await linkBills(form(null, ['a']));
    state.membership = null;
    await linkBills(form('c-luce', ['a']));
    expect(state.linked).toEqual([]);
  });
});
