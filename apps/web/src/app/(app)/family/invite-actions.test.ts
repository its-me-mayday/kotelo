import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Membership } from '../../../features/documents/detail';
import { initialInviteState } from '../../../features/family/invite-state';

interface State {
  membership: Membership | null;
  outcome:
    { ok: true; token: string } | { ok: false; reason: 'duplicate' | 'forbidden' | 'database' };
  invites: unknown[];
}

const state = vi.hoisted((): State => ({
  membership: null,
  outcome: { ok: true, token: 'tok' },
  invites: [],
}));

vi.mock('../../../adapters/supabase/readers', () => ({
  loadViewer: () => Promise.resolve({ membership: state.membership }),
}));

vi.mock('../../../adapters/supabase/writers', () => ({
  createInvitation: (_membership: Membership, invite: unknown) => {
    state.invites.push(invite);
    return Promise.resolve(state.outcome);
  },
}));

const { inviteMember } = await import('./invite-actions');

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.append(name, value);
  });
  return data;
};

const valid = { email: 'nonna@example.it', name: 'Nonna', role: 'viewer' };

describe('inviteMember', () => {
  beforeEach(() => {
    state.membership = { memberId: 'm1', familyId: 'fam', role: 'owner' };
    state.outcome = { ok: true, token: 'tok' };
    state.invites.length = 0;
  });

  it('returns the link of the new invitation', async () => {
    expect(await inviteMember(initialInviteState, form(valid))).toEqual({
      errors: {},
      failure: null,
      link: '/invite/tok',
      sent: 1,
    });
    expect(state.invites).toEqual([{ email: 'nonna@example.it', name: 'Nonna', role: 'viewer' }]);
  });

  it('is for owners and admins only', async () => {
    state.membership = { memberId: 'm2', familyId: 'fam', role: 'member' };
    expect(await inviteMember(initialInviteState, form(valid))).toMatchObject({
      failure: 'forbidden',
      link: null,
    });
    state.membership = null;
    expect(await inviteMember(initialInviteState, form(valid))).toMatchObject({
      failure: 'forbidden',
    });
    expect(state.invites).toEqual([]);
  });

  it('points at what is wrong without calling the database', async () => {
    expect(await inviteMember(initialInviteState, form({ ...valid, email: 'x' }))).toMatchObject({
      errors: { email: true },
      link: null,
    });
    expect(state.invites).toEqual([]);
  });

  it('reports a duplicate and a failure', async () => {
    state.outcome = { ok: false, reason: 'duplicate' };
    expect(await inviteMember(initialInviteState, form(valid))).toMatchObject({
      failure: 'duplicate',
    });
    state.outcome = { ok: false, reason: 'database' };
    expect(await inviteMember(initialInviteState, form(valid))).toMatchObject({
      failure: 'database',
    });
  });
});
