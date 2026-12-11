export interface HomePlace {
  readonly ref: string;
  readonly latitude: number;
  readonly longitude: number;
}

export interface HomeInput {
  readonly name: string;
  readonly address: string | null;
  readonly place: HomePlace | null;
}

export type HomeProblem = 'required' | 'tooLong' | 'unverified';

export type HomeResult =
  | { readonly ok: true; readonly home: HomeInput }
  | {
      readonly ok: false;
      readonly errors: { readonly name?: HomeProblem; readonly address?: HomeProblem };
    };

const placeRef = /^osm:[A-Za-z]{1,8}:\d{1,20}$/;

const readPlace = (text: (name: string) => string): HomePlace | null => {
  const ref = text('placeRef');
  const latitude = Number(text('latitude'));
  const longitude = Number(text('longitude'));
  if (
    !placeRef.test(ref) ||
    text('latitude') === '' ||
    text('longitude') === '' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }
  return {
    ref,
    latitude: Math.round(latitude * 1e6) / 1e6,
    longitude: Math.round(longitude * 1e6) / 1e6,
  };
};

export const readHomeForm = (form: FormData): HomeResult => {
  const text = (name: string): string => {
    const value = form.get(name);
    return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  };
  const name = text('name');
  const address = text('address');
  const place = address === '' ? null : readPlace(text);
  const nameProblem: HomeProblem | null =
    name === '' ? 'required' : name.length > 80 ? 'tooLong' : null;
  const addressProblem: HomeProblem | null =
    address.length > 200 ? 'tooLong' : address !== '' && place === null ? 'unverified' : null;
  if (nameProblem !== null || addressProblem !== null) {
    return {
      ok: false,
      errors: {
        ...(nameProblem === null ? {} : { name: nameProblem }),
        ...(addressProblem === null ? {} : { address: addressProblem }),
      },
    };
  }
  return { ok: true, home: { name, address: address === '' ? null : address, place } };
};
