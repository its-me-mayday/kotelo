import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Membership } from '../../../features/documents/detail';

const state = vi.hoisted(() => ({
  membership: null as Membership | null,
  homes: [] as { id: string; isPrimary: boolean }[],
  created: [] as unknown[],
  ok: true,
  revalidated: [] as string[],
}));

vi.mock('../../../adapters/supabase/readers', () => ({
  loadViewer: () =>
    Promise.resolve({ userId: 'u', displayName: 'Luca', membership: state.membership }),
  loadHomes: () => Promise.resolve(state.homes),
}));

vi.mock('../../../adapters/supabase/writers', () => ({
  createHome: (_membership: Membership, home: unknown) => {
    state.created.push(home);
    return Promise.resolve(state.ok ? { ok: true, id: 'h1' } : { ok: false, reason: 'database' });
  },
}));

vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => {
    state.revalidated.push(path);
  },
}));

const { addHome } = await import('./actions');

const initial = { errors: {}, failure: null, added: 0 };

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

describe('addHome', () => {
  beforeEach(() => {
    state.membership = { memberId: 'm-luca', familyId: 'fam', role: 'owner' };
    state.homes = [];
    state.created.length = 0;
    state.ok = true;
    state.revalidated.length = 0;
  });

  it('makes the first home the primary one', async () => {
    expect(
      await addHome(
        initial,
        form({
          name: 'Casa',
          address: 'Via dei Mille 12, Milano',
          placeRef: 'osm:N:1',
          latitude: '45.464211',
          longitude: '9.191383',
        }),
      ),
    ).toEqual({
      errors: {},
      failure: null,
      added: 1,
    });
    expect(state.created).toEqual([
      {
        name: 'Casa',
        address: 'Via dei Mille 12, Milano',
        place: { ref: 'osm:N:1', latitude: 45.464211, longitude: 9.191383 },
        isPrimary: true,
      },
    ]);
    expect(state.revalidated).toEqual(['/house']);
  });

  it('adds further homes as secondary', async () => {
    state.homes = [{ id: 'h0', isPrimary: true }];
    await addHome(initial, form({ name: 'Mare' }));
    expect(state.created).toEqual([{ name: 'Mare', address: null, place: null, isPrimary: false }]);
  });

  it('does not accept an address that was not picked from the places found', async () => {
    expect(await addHome(initial, form({ name: 'Casa', address: 'Via inventata 1' }))).toEqual({
      errors: { address: 'unverified' },
      failure: null,
      added: 0,
    });
    expect(state.created).toEqual([]);
  });

  it('explains what is wrong', async () => {
    expect(await addHome(initial, form({ name: '' }))).toEqual({
      errors: { name: 'required' },
      failure: null,
      added: 0,
    });
    state.ok = false;
    expect((await addHome(initial, form({ name: 'Casa' }))).failure).toBe('database');
    state.membership = { memberId: 'm-vera', familyId: 'fam', role: 'viewer' };
    expect((await addHome(initial, form({ name: 'Casa' }))).failure).toBe('forbidden');
  });
});
