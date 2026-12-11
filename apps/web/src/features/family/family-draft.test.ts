import { describe, expect, it } from 'vitest';
import { readFamilyDraft } from './family-draft';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.append(name, value);
  });
  return data;
};

describe('readFamilyDraft', () => {
  it('reads an optional birth date and refuses impossible ones', () => {
    expect(
      readFamilyDraft(form({ familyName: 'R', yourName: 'L', birthDate: '1992-05-24' })),
    ).toMatchObject({ ok: true, draft: { birthDate: '1992-05-24' } });
    for (const birthDate of ['1992-02-31', 'ieri', '1800-01-01', '2999-01-01']) {
      expect(readFamilyDraft(form({ familyName: 'R', yourName: 'L', birthDate }))).toEqual({
        ok: false,
        errors: { birthDate: true },
      });
    }
  });

  it('reads the names and tidies the spaces', () => {
    expect(
      readFamilyDraft(form({ familyName: '  Famiglia   Rossi ', yourName: ' Luca ' })),
    ).toEqual({
      ok: true,
      draft: { familyName: 'Famiglia Rossi', yourName: 'Luca', birthDate: null },
    });
  });

  it('names what is missing or too long', () => {
    expect(readFamilyDraft(form({ familyName: ' ', yourName: 'x'.repeat(101) }))).toEqual({
      ok: false,
      errors: { familyName: true, yourName: true },
    });
    expect(readFamilyDraft(form({ familyName: 'Rossi' }))).toEqual({
      ok: false,
      errors: { yourName: true },
    });
  });
});
