export type FamilyProblem = 'familyName' | 'yourName' | 'birthDate';

export interface FamilyDraft {
  readonly familyName: string;
  readonly yourName: string;
  readonly birthDate: string | null;
}

export type FamilyDraftResult =
  | { readonly ok: true; readonly draft: FamilyDraft }
  | { readonly ok: false; readonly errors: Partial<Record<FamilyProblem, true>> };

const text = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
};

const validBirth = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value) &&
    value >= '1900-01-01' &&
    value <= new Date().toISOString().slice(0, 10)
  );
};

const fits = (value: string): boolean => value !== '' && value.length <= 100;

export const readFamilyDraft = (form: FormData): FamilyDraftResult => {
  const familyName = text(form, 'familyName');
  const yourName = text(form, 'yourName');
  const birthDate = text(form, 'birthDate');
  if (!fits(familyName) || !fits(yourName) || (birthDate !== '' && !validBirth(birthDate))) {
    return {
      ok: false,
      errors: {
        ...(fits(familyName) ? {} : { familyName: true as const }),
        ...(fits(yourName) ? {} : { yourName: true as const }),
        ...(birthDate === '' || validBirth(birthDate) ? {} : { birthDate: true as const }),
      },
    };
  }
  return {
    ok: true,
    draft: { familyName, yourName, birthDate: birthDate === '' ? null : birthDate },
  };
};
