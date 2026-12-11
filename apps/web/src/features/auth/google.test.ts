import { describe, expect, it } from 'vitest';
import {
  googleEnabled,
  googleScopes,
  parseBirthDate,
  peopleUrl,
  profileFromMetadata,
} from './google';

const birthday = (year: unknown, month: number, day: number, source?: string) => ({
  date: { year, month, day },
  ...(source === undefined ? {} : { metadata: { source: { type: source } } }),
});

describe('scopes', () => {
  it('asks for identity and birthday, not for Drive', () => {
    expect(googleScopes).toContain('profile');
    expect(googleScopes).toContain('user.birthday.read');
    expect(googleScopes).not.toContain('drive');
    expect(peopleUrl).toContain('birthdays');
  });
});

describe('parseBirthDate', () => {
  it('prefers the date of the account and pads it', () => {
    expect(
      parseBirthDate({
        birthdays: [birthday(1990, 5, 3, 'PROFILE'), birthday(1992, 5, 24, 'ACCOUNT')],
      }),
    ).toBe('1992-05-24');
    expect(parseBirthDate({ birthdays: [birthday(1992, 5, 4)] })).toBe('1992-05-04');
  });

  it('skips dates without a year or impossible ones', () => {
    expect(parseBirthDate({ birthdays: [{ date: { month: 5, day: 4 } }] })).toBeNull();
    expect(parseBirthDate({ birthdays: [birthday(1992, 2, 31)] })).toBeNull();
    expect(parseBirthDate({ birthdays: [birthday('x', 2, 3)] })).toBeNull();
    expect(parseBirthDate({ birthdays: [birthday(1800, 2, 3)] })).toBeNull();
    expect(parseBirthDate({ birthdays: [{}, null, { date: 'x' }] })).toBeNull();
  });

  it('copes with anything else', () => {
    expect(parseBirthDate(null)).toBeNull();
    expect(parseBirthDate({})).toBeNull();
    expect(parseBirthDate({ birthdays: 'x' })).toBeNull();
  });
});

describe('profileFromMetadata', () => {
  it('reads name, picture and birth date', () => {
    expect(
      profileFromMetadata({
        full_name: ' Luca Maggio ',
        picture: 'https://lh3.googleusercontent.com/a/x',
        birth_date: '1992-05-24',
      }),
    ).toEqual({
      name: 'Luca Maggio',
      picture: 'https://lh3.googleusercontent.com/a/x',
      birthDate: '1992-05-24',
    });
  });

  it('falls back and refuses pictures that are not https', () => {
    expect(profileFromMetadata({ name: 'Luca', avatar_url: 'http://evil.example/x.png' })).toEqual({
      name: 'Luca',
      picture: null,
      birthDate: null,
    });
    expect(profileFromMetadata(null)).toEqual({ name: null, picture: null, birthDate: null });
    expect(profileFromMetadata({ full_name: ' ', avatar_url: 'https://a/b' })).toMatchObject({
      name: null,
      picture: 'https://a/b',
    });
  });
});

describe('googleEnabled', () => {
  it('is off unless explicitly switched on', () => {
    expect(googleEnabled({})).toBe(false);
    expect(googleEnabled({ GOOGLE_SIGN_IN: 'yes' })).toBe(false);
    expect(googleEnabled({ GOOGLE_SIGN_IN: 'true' })).toBe(true);
  });
});
