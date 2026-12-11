import { describe, expect, it } from 'vitest';
import { canManageFamily, isLinkRole, linkRow, readLinkForm, readPersonForm } from './person-draft';

const today = '2026-12-11';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.set(name, value);
  });
  return data;
};

describe('canManageFamily', () => {
  it('lets owners and admins shape the family', () => {
    const base = { memberId: 'm', familyId: 'f' };
    expect(canManageFamily({ ...base, role: 'owner' })).toBe(true);
    expect(canManageFamily({ ...base, role: 'admin' })).toBe(true);
    expect(canManageFamily({ ...base, role: 'member' })).toBe(false);
    expect(canManageFamily({ ...base, role: 'viewer' })).toBe(false);
  });
});

describe('readPersonForm', () => {
  it('reads a tidy name and an optional birth date', () => {
    expect(
      readPersonForm(form({ name: '  Ludovica   Maggio ', birthDate: '2022-12-20' }), today),
    ).toEqual({ ok: true, person: { name: 'Ludovica Maggio', birthDate: '2022-12-20' } });
    expect(readPersonForm(form({ name: 'Nonno' }), today)).toEqual({
      ok: true,
      person: { name: 'Nonno', birthDate: null },
    });
  });

  it('names what is wrong', () => {
    expect(readPersonForm(form({ name: ' ' }), today)).toEqual({
      ok: false,
      errors: { name: 'required' },
    });
    expect(readPersonForm(form({ name: 'x'.repeat(101) }), today)).toEqual({
      ok: false,
      errors: { name: 'tooLong' },
    });
    expect(readPersonForm(form({ name: 'A', birthDate: '2026-02-30' }), today)).toEqual({
      ok: false,
      errors: { birthDate: 'invalidDate' },
    });
    expect(readPersonForm(form({ name: 'A', birthDate: '2027-01-01' }), today)).toEqual({
      ok: false,
      errors: { birthDate: 'future' },
    });
    expect(readPersonForm(new FormData(), today)).toEqual({
      ok: false,
      errors: { name: 'required' },
    });
  });
});

describe('readLinkForm', () => {
  it('accepts a known role towards a known member', () => {
    expect(readLinkForm(form({ role: 'child', otherId: 'm2' }), ['m1', 'm2'])).toEqual({
      role: 'child',
      otherId: 'm2',
    });
  });

  it('refuses strangers and unknown roles', () => {
    expect(readLinkForm(form({ role: 'child', otherId: 'zz' }), ['m1'])).toBeNull();
    expect(readLinkForm(form({ role: 'cousin', otherId: 'm1' }), ['m1'])).toBeNull();
    expect(readLinkForm(new FormData(), ['m1'])).toBeNull();
    expect(isLinkRole('guardian')).toBe(true);
    expect(isLinkRole(3)).toBe(false);
  });
});

describe('linkRow', () => {
  it('stores a parent from the parent to the child, whichever side is edited', () => {
    expect(linkRow('edo', { role: 'parent', otherId: 'luca' })).toEqual({
      table: 'relation',
      relation: { fromId: 'luca', toId: 'edo', kind: 'parent' },
    });
    expect(linkRow('luca', { role: 'child', otherId: 'edo' })).toEqual({
      table: 'relation',
      relation: { fromId: 'luca', toId: 'edo', kind: 'parent' },
    });
  });

  it('stores a partnership once, in a fixed order', () => {
    const expected = {
      table: 'relation',
      relation: { fromId: 'a', toId: 'b', kind: 'partner' },
    };
    expect(linkRow('a', { role: 'partner', otherId: 'b' })).toEqual(expected);
    expect(linkRow('b', { role: 'partner', otherId: 'a' })).toEqual(expected);
  });

  it('records who looks after whom', () => {
    expect(linkRow('edo', { role: 'guardian', otherId: 'luca' })).toEqual({
      table: 'guardianship',
      guardianId: 'luca',
      wardId: 'edo',
    });
  });

  it('refuses to link someone to themselves', () => {
    expect(linkRow('a', { role: 'partner', otherId: 'a' })).toBeNull();
  });
});
