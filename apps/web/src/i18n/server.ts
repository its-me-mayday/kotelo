import { cookies, headers } from 'next/headers';
import { localeCookie, negotiateLocale, translator, type Locale, type Translate } from './i18n';

export const requestLocale = async (): Promise<Locale> => {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  return negotiateLocale(cookieStore.get(localeCookie)?.value, headerStore.get('accept-language'));
};

export const requestTranslator = async (): Promise<{ locale: Locale; t: Translate }> => {
  const locale = await requestLocale();
  return { locale, t: translator(locale) };
};

export const appTimeZone = (): string => process.env.APP_TIME_ZONE ?? 'Europe/Rome';
