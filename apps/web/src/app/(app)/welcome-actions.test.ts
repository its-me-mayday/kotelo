import { beforeEach, describe, expect, it, vi } from 'vitest';
import { initialWelcomeState } from '../../features/family/family-state';

const state = vi.hoisted(() => ({
  error: null as { message: string } | null,
  calls: [] as unknown[],
  revalidated: [] as string[],
}));

vi.mock('../../adapters/supabase/server-client', () => ({
  supabaseServerClient: () =>
    Promise.resolve({
      rpc: (name: string, params: unknown) => {
        state.calls.push({ name, params });
        return Promise.resolve({ error: state.error });
      },
    }),
}));

vi.mock('next/cache', () => ({
  revalidatePath: (path: string) => {
    state.revalidated.push(path);
  },
}));

const { createFamily } = await import('./welcome-actions');

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.append(name, value);
  });
  return data;
};

describe('createFamily', () => {
  beforeEach(() => {
    state.error = null;
    state.calls.length = 0;
    state.revalidated.length = 0;
  });

  it('creates the family with the person as its owner', async () => {
    expect(
      await createFamily(
        initialWelcomeState,
        form({ familyName: 'Rossi', yourName: 'Luca', birthDate: '1992-05-24' }),
      ),
    ).toEqual(initialWelcomeState);
    expect(state.calls).toEqual([
      {
        name: 'create_family',
        params: {
          family_name: 'Rossi',
          owner_display_name: 'Luca',
          owner_birth_date: '1992-05-24',
        },
      },
    ]);
    expect(state.revalidated).toEqual(['/']);
  });

  it('keeps what was typed when something is missing', async () => {
    expect(
      await createFamily(initialWelcomeState, form({ familyName: '', yourName: 'Luca' })),
    ).toEqual({
      errors: { familyName: true },
      failed: false,
      familyName: '',
      yourName: 'Luca',
      birthDate: '',
    });
    expect(state.calls).toEqual([]);
    expect(await createFamily(initialWelcomeState, form({}))).toMatchObject({
      errors: { familyName: true, yourName: true },
    });
  });

  it('reports a failure of the service', async () => {
    state.error = { message: 'x' };
    expect(
      await createFamily(initialWelcomeState, form({ familyName: 'Rossi', yourName: 'Luca' })),
    ).toEqual({ errors: {}, failed: true, familyName: 'Rossi', yourName: 'Luca', birthDate: '' });
    expect(state.revalidated).toEqual([]);
  });
});
