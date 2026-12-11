import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  accepted: true,
  tokens: [] as string[],
  redirects: [] as string[],
}));

vi.mock('../../../adapters/supabase/writers', () => ({
  acceptInvitation: (token: string) => {
    state.tokens.push(token);
    return Promise.resolve(state.accepted);
  },
}));

vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    state.redirects.push(path);
  },
}));

const { acceptInvite } = await import('./actions');

const form = (token: string): FormData => {
  const data = new FormData();
  data.append('token', token);
  return data;
};

describe('acceptInvite', () => {
  beforeEach(() => {
    state.accepted = true;
    state.tokens.length = 0;
    state.redirects.length = 0;
  });

  it('sends the member home once the invitation is accepted', async () => {
    await acceptInvite(form('a'.repeat(64)));
    expect(state.tokens).toEqual(['a'.repeat(64)]);
    expect(state.redirects).toEqual(['/']);
  });

  it('comes back with a failure when it cannot be accepted', async () => {
    state.accepted = false;
    await acceptInvite(form('b'.repeat(64)));
    expect(state.redirects[0]).toBe(`/invite/${'b'.repeat(64)}?failed=1`);
  });

  it('never calls the database for something that is not a token', async () => {
    await acceptInvite(form('../x'));
    expect(state.tokens).toEqual([]);
    expect(state.redirects[0]).toBe('/invite/invalid?failed=1');
  });
});
