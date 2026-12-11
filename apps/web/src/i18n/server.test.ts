import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  cookie: undefined as string | undefined,
  acceptLanguage: null as string | null,
}));

vi.mock('next/headers', () => ({
  cookies: () =>
    Promise.resolve({
      get: () => (state.cookie === undefined ? undefined : { value: state.cookie }),
    }),
  headers: () => Promise.resolve({ get: () => state.acceptLanguage }),
}));

const { appTimeZone, requestLocale, requestTranslator } = await import('./server');

describe('request locale', () => {
  beforeEach(() => {
    state.cookie = undefined;
    state.acceptLanguage = null;
    vi.unstubAllEnvs();
  });

  it('uses the browser language', async () => {
    state.acceptLanguage = 'it-IT,it;q=0.9';

    expect(await requestLocale()).toBe('it');
  });

  it('prefers the saved language', async () => {
    state.cookie = 'en';
    state.acceptLanguage = 'it-IT';

    expect(await requestLocale()).toBe('en');
  });

  it('returns a translator for the request language', async () => {
    state.acceptLanguage = 'it';

    const { locale, t } = await requestTranslator();

    expect(locale).toBe('it');
    expect(t('nav.today')).toBe('Diario');
  });

  it('reads the time zone from the environment with a default', () => {
    expect(appTimeZone()).toBe('Europe/Rome');
    vi.stubEnv('APP_TIME_ZONE', 'UTC');
    expect(appTimeZone()).toBe('UTC');
  });
});
