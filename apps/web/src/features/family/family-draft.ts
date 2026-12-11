export type FamilyProblem = 'familyName' | 'yourName';

export interface FamilyDraft {
  readonly familyName: string;
  readonly yourName: string;
}

export type FamilyDraftResult =
  | { readonly ok: true; readonly draft: FamilyDraft }
  | { readonly ok: false; readonly errors: Partial<Record<FamilyProblem, true>> };

const text = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
};

const fits = (value: string): boolean => value !== '' && value.length <= 100;

export const readFamilyDraft = (form: FormData): FamilyDraftResult => {
  const familyName = text(form, 'familyName');
  const yourName = text(form, 'yourName');
  if (!fits(familyName) || !fits(yourName)) {
    return {
      ok: false,
      errors: {
        ...(fits(familyName) ? {} : { familyName: true as const }),
        ...(fits(yourName) ? {} : { yourName: true as const }),
      },
    };
  }
  return { ok: true, draft: { familyName, yourName } };
};
