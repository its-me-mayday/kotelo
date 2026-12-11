export const googleScopes = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/user.birthday.read',
].join(' ');

export const peopleUrl =
  'https://people.googleapis.com/v1/people/me?personFields=birthdays,photos,names';

export interface GoogleProfile {
  readonly name: string | null;
  readonly picture: string | null;
  readonly birthDate: string | null;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const pad = (value: number, size: number): string => String(value).padStart(size, '0');

const birthdayOf = (entry: unknown): { date: string; account: boolean } | null => {
  if (!isRecord(entry) || !isRecord(entry.date)) {
    return null;
  }
  const { year, month, day } = entry.date;
  if (
    typeof year !== 'number' ||
    typeof month !== 'number' ||
    typeof day !== 'number' ||
    year < 1900
  ) {
    return null;
  }
  const date = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
  if (
    Number.isNaN(Date.parse(`${date}T00:00:00Z`)) ||
    new Date(`${date}T00:00:00Z`).getUTCDate() !== day
  ) {
    return null;
  }
  const source =
    isRecord(entry.metadata) && isRecord(entry.metadata.source) ? entry.metadata.source : {};
  return { date, account: source.type === 'ACCOUNT' };
};

export const parseBirthDate = (people: unknown): string | null => {
  if (!isRecord(people) || !Array.isArray(people.birthdays)) {
    return null;
  }
  const found = (people.birthdays as unknown[])
    .map(birthdayOf)
    .filter((item): item is { date: string; account: boolean } => item !== null);
  return (found.find((item) => item.account) ?? found[0])?.date ?? null;
};

export const profileFromMetadata = (metadata: unknown): GoogleProfile => {
  const meta = isRecord(metadata) ? metadata : {};
  const text = (value: unknown): string | null =>
    typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
  const picture = text(meta.picture) ?? text(meta.avatar_url);
  return {
    name: text(meta.full_name) ?? text(meta.name),
    picture: picture?.startsWith('https://') === true ? picture : null,
    birthDate: text(meta.birth_date),
  };
};

export const googleEnabled = (env: Readonly<Record<string, string | undefined>>): boolean =>
  env.GOOGLE_SIGN_IN === 'true';
