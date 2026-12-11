import type { Locale } from '../i18n/i18n';

const atNoonUtc = (isoDate: string): Date => new Date(`${isoDate}T12:00:00Z`);

export const formatDate = (locale: Locale, isoDate: string): string =>
  new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' })
    .format(atNoonUtc(isoDate))
    .replace('.', '');

export const formatLongDate = (locale: Locale, isoDate: string): string =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(atNoonUtc(isoDate));

export const formatMoney = (locale: Locale, cents: number): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(cents / 100);

export const isoDateIn = (instant: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
