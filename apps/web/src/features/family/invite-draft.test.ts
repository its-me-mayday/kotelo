import { describe, expect, it } from 'vitest';
import { invitePath, readInviteForm, readToken } from './invite-draft';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.append(name, value);
  });
  return data;
};

describe('readInviteForm', () => {
  it('reads an invitation and normalises the email', () => {
    expect(
      readInviteForm(form({ email: ' Nonna@Example.IT ', name: ' Nonna Rosa ', role: 'viewer' })),
    ).toEqual({
      ok: true,
      invite: { email: 'nonna@example.it', name: 'Nonna Rosa', role: 'viewer' },
    });
  });

  it('names every field that is wrong', () => {
    expect(readInviteForm(form({ email: 'nope', name: ' ', role: 'owner' }))).toEqual({
      ok: false,
      errors: { email: true, name: true, role: true },
    });
    expect(
      readInviteForm(form({ email: 'a@b.it', name: 'x'.repeat(101), role: 'member' })),
    ).toEqual({
      ok: false,
      errors: { name: true },
    });
    expect(readInviteForm(form({}))).toMatchObject({ ok: false });
  });
});

describe('invitePath and readToken', () => {
  const token = 'a'.repeat(64);

  it('builds the link of an invitation', () => {
    expect(invitePath(token)).toBe(`/invite/${token}`);
  });

  it('accepts only tokens that look like ours', () => {
    expect(readToken(token)).toBe(token);
    expect(readToken('short')).toBeNull();
    expect(readToken('../../etc')).toBeNull();
    expect(readToken(undefined)).toBeNull();
  });
});
