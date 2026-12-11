export interface HomeInput {
  readonly name: string;
  readonly address: string | null;
}

export type HomeProblem = 'required' | 'tooLong';

export type HomeResult =
  | { readonly ok: true; readonly home: HomeInput }
  | {
      readonly ok: false;
      readonly errors: { readonly name?: HomeProblem; readonly address?: HomeProblem };
    };

export const readHomeForm = (form: FormData): HomeResult => {
  const text = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  };
  const name = text('name');
  const address = text('address');
  const nameProblem: HomeProblem | null =
    name === '' ? 'required' : name.length > 80 ? 'tooLong' : null;
  const addressProblem: HomeProblem | null = address.length > 200 ? 'tooLong' : null;
  if (nameProblem !== null || addressProblem !== null) {
    return {
      ok: false,
      errors: {
        ...(nameProblem === null ? {} : { name: nameProblem }),
        ...(addressProblem === null ? {} : { address: addressProblem }),
      },
    };
  }
  return { ok: true, home: { name, address: address === '' ? null : address } };
};
