import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Membership } from '../../../features/documents/detail';
import { initialFamilyState } from '../../../features/family/state';

interface Result {
  ok: boolean;
  id?: string;
  reason?: string;
}

interface State {
  membership: Membership | null;
  people: unknown[];
  updated: unknown[];
  links: unknown[];
  removed: unknown[];
  created: Result;
  linkResult: Result;
  queued: Result[];
  updateOk: boolean;
  revalidated: string[];
}

const state = vi.hoisted((): State => ({
  membership: null,
  people: [],
  updated: [],
  links: [],
  removed: [],
  created: { ok: true, id: 'm-new' },
  linkResult: { ok: true },
  queued: [],
  updateOk: true,
  revalidated: [],
}));

vi.mock('../../../adapters/supabase/readers', () => ({
  loadViewer: () =>
    Promise.resolve({ userId: 'u', displayName: 'Luca', membership: state.membership }),
  loadMembers: () =>
    Promise.resolve(['m-luca', 'm-edo', 'm-new'].map((id) => ({ id, displayName: id }))),
}));

vi.mock('../../../adapters/supabase/writers', () => ({
  createPerson: (_membership: Membership, person: unknown) => {
    state.people.push(person);
    return Promise.resolve(state.created.ok ? state.created : { ok: false, reason: 'database' });
  },
  updatePerson: (id: string, person: unknown) => {
    state.updated.push({ id, person });
    return Promise.resolve(state.updateOk ? { ok: true, id } : { ok: false, reason: 'database' });
  },
  addLink: (_membership: Membership, row: unknown) => {
    state.links.push(row);
    return Promise.resolve(state.queued.shift() ?? state.linkResult);
  },
  removeLink: (row: unknown) => {
    state.removed.push(row);
    return Promise.resolve({ ok: true });
  },
}));

vi.mock('../../../i18n/server', () => ({ appTimeZone: () => 'Europe/Rome' }));

vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => {
    state.revalidated.push(path);
  },
}));

const { addPerson, editPerson, linkPerson, unlinkPerson } = await import('./actions');

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

const young = new Date(Date.now() - 5 * 365 * 86_400_000).toISOString().slice(0, 10);

beforeEach(() => {
  state.membership = { memberId: 'm-luca', familyId: 'fam', role: 'owner' };
  state.people.length = 0;
  state.updated.length = 0;
  state.links.length = 0;
  state.removed.length = 0;
  state.revalidated.length = 0;
  state.created = { ok: true, id: 'm-new' };
  state.linkResult = { ok: true };
  state.queued.length = 0;
  state.updateOk = true;
});

describe('addPerson', () => {
  it('adds someone and nothing else when no relation is given', async () => {
    const result = await addPerson(initialFamilyState, form({ name: 'Nonna', relation: '' }));
    expect(result).toEqual({ errors: {}, failure: null, saved: 1 });
    expect(state.people).toEqual([{ name: 'Nonna', birthDate: null }]);
    expect(state.links).toEqual([]);
    expect(state.revalidated).toEqual(['/family']);
  });

  it('makes a young child of the viewer, who also becomes guardian', async () => {
    await addPerson(
      initialFamilyState,
      form({ name: 'Ludovica', birthDate: young, relation: 'child' }),
    );
    expect(state.links).toEqual([
      { table: 'relation', relation: { fromId: 'm-luca', toId: 'm-new', kind: 'parent' } },
      { table: 'guardianship', guardianId: 'm-luca', wardId: 'm-new' },
    ]);
  });

  it('does not make a guardian of the parent of an adult child', async () => {
    await addPerson(
      initialFamilyState,
      form({ name: 'Marco', birthDate: '1990-01-01', relation: 'child' }),
    );
    expect(state.links).toHaveLength(1);
  });

  it('links a partner and a parent from the right side', async () => {
    await addPerson(initialFamilyState, form({ name: 'Nicole', relation: 'partner' }));
    await addPerson(initialFamilyState, form({ name: 'Nonna', relation: 'parent' }));
    expect(state.links).toEqual([
      { table: 'relation', relation: { fromId: 'm-luca', toId: 'm-new', kind: 'partner' } },
      { table: 'relation', relation: { fromId: 'm-new', toId: 'm-luca', kind: 'parent' } },
    ]);
  });

  it('explains what is wrong and who may not', async () => {
    expect(await addPerson(initialFamilyState, form({ name: '' }))).toEqual({
      errors: { name: 'required' },
      failure: null,
      saved: 0,
    });
    state.created = { ok: false };
    expect((await addPerson(initialFamilyState, form({ name: 'A' }))).failure).toBe('database');
    state.created = { ok: true, id: 'm-new' };
    state.linkResult = { ok: false, reason: 'rejected' };
    expect(
      (await addPerson(initialFamilyState, form({ name: 'A', relation: 'partner' }))).failure,
    ).toBe('rejected');
    state.linkResult = { ok: true };
    state.membership = { memberId: 'm-vera', familyId: 'fam', role: 'member' };
    expect((await addPerson(initialFamilyState, form({ name: 'A' }))).failure).toBe('forbidden');
  });

  it('reports a guardianship the database refuses', async () => {
    state.queued.push({ ok: true }, { ok: false, reason: 'database' });
    const result = await addPerson(
      initialFamilyState,
      form({ name: 'Ludovica', birthDate: young, relation: 'child' }),
    );
    expect(result.failure).toBe('database');
  });
});

describe('editPerson', () => {
  it('corrects a known member', async () => {
    expect(
      await editPerson(
        initialFamilyState,
        form({ id: 'm-edo', name: 'Edoardo', birthDate: '2019-08-30' }),
      ),
    ).toEqual({ errors: {}, failure: null, saved: 1 });
    expect(state.updated).toEqual([
      { id: 'm-edo', person: { name: 'Edoardo', birthDate: '2019-08-30' } },
    ]);
    expect(state.revalidated).toEqual(['/family', '/family/m-edo']);
  });

  it('refuses strangers, bad data, failures and non managers', async () => {
    expect((await editPerson(initialFamilyState, form({ id: 'zz', name: 'A' }))).failure).toBe(
      'database',
    );
    expect(await editPerson(initialFamilyState, form({ id: 'm-edo', name: '' }))).toMatchObject({
      errors: { name: 'required' },
    });
    state.updateOk = false;
    expect((await editPerson(initialFamilyState, form({ id: 'm-edo', name: 'A' }))).failure).toBe(
      'database',
    );
    state.membership = null;
    expect((await editPerson(initialFamilyState, form({ id: 'm-edo', name: 'A' }))).failure).toBe(
      'forbidden',
    );
  });
});

describe('linkPerson and unlinkPerson', () => {
  it('links two members of the family', async () => {
    const result = await linkPerson(
      initialFamilyState,
      form({ id: 'm-edo', role: 'parent', otherId: 'm-luca' }),
    );
    expect(result.saved).toBe(1);
    expect(state.links).toEqual([
      { table: 'relation', relation: { fromId: 'm-luca', toId: 'm-edo', kind: 'parent' } },
    ]);
    expect(state.revalidated).toEqual(['/family', '/family/m-edo']);
  });

  it('refuses nonsense and reports what the database says', async () => {
    expect(
      (
        await linkPerson(
          initialFamilyState,
          form({ id: 'm-edo', role: 'cousin', otherId: 'm-luca' }),
        )
      ).failure,
    ).toBe('rejected');
    expect(
      (
        await linkPerson(
          initialFamilyState,
          form({ id: 'm-edo', role: 'parent', otherId: 'm-edo' }),
        )
      ).failure,
    ).toBe('rejected');
    state.linkResult = { ok: false, reason: 'rejected' };
    expect(
      (
        await linkPerson(
          initialFamilyState,
          form({ id: 'm-edo', role: 'parent', otherId: 'm-luca' }),
        )
      ).failure,
    ).toBe('rejected');
    state.membership = null;
    expect(
      (
        await linkPerson(
          initialFamilyState,
          form({ id: 'm-edo', role: 'parent', otherId: 'm-luca' }),
        )
      ).failure,
    ).toBe('forbidden');
  });

  it('removes a link only for managers and known people', async () => {
    await unlinkPerson(form({ id: 'm-edo', role: 'guardian', otherId: 'm-luca' }));
    expect(state.removed).toEqual([
      { table: 'guardianship', guardianId: 'm-luca', wardId: 'm-edo' },
    ]);
    expect(state.revalidated).toEqual(['/family', '/family/m-edo']);
    state.removed.length = 0;
    await unlinkPerson(form({ id: 'zz', role: 'guardian', otherId: 'm-luca' }));
    await unlinkPerson(form({ role: 'guardian', otherId: 'm-luca' }));
    state.membership = { memberId: 'm-vera', familyId: 'fam', role: 'viewer' };
    await unlinkPerson(form({ id: 'm-edo', role: 'guardian', otherId: 'm-luca' }));
    expect(state.removed).toEqual([]);
  });
});
