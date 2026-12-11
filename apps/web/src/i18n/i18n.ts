import { en, type MessageKey } from './messages/en';
import { it } from './messages/it';

export const locales = ['en', 'it'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';
export const localeCookie = 'kotelo-locale';

type PluralBase = {
  [K in MessageKey]: K extends `${infer Base}.one` ? Base : never;
}[MessageKey];

export type TranslationKey = MessageKey | PluralBase;
export type Params = Readonly<Record<string, string | number>>;
export type Translate = (key: TranslationKey, params?: Params) => string;

const catalogs: Readonly<Record<Locale, Readonly<Record<MessageKey, string>>>> = { en, it };

const isLocale = (value: string | undefined): value is Locale =>
  locales.some((locale) => locale === value);

export const messagesFor = (locale: Locale): Readonly<Record<MessageKey, string>> =>
  catalogs[locale];

export const negotiateLocale = (
  cookieValue: string | undefined,
  acceptLanguage: string | null,
): Locale => {
  if (isLocale(cookieValue)) {
    return cookieValue;
  }
  const ranked = (acceptLanguage ?? '')
    .split(',')
    .map((part, index) => {
      const [tag = '', ...options] = part.trim().split(';');
      const weight = options.find((option) => option.trim().startsWith('q='));
      return {
        language: tag.toLowerCase().split('-')[0],
        quality: weight === undefined ? 1 : Number(weight.trim().slice(2)),
        index,
      };
    })
    .sort((first, second) => second.quality - first.quality || first.index - second.index);
  return ranked.map((entry) => entry.language).find(isLocale) ?? defaultLocale;
};

const interpolate = (template: string, params: Params): string =>
  template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = params[name];
    return value === undefined ? placeholder : String(value);
  });

export const translator = (locale: Locale): Translate => {
  const catalog: Readonly<Record<string, string>> = catalogs[locale];
  const plurals = new Intl.PluralRules(locale);
  return (key, params = {}) => {
    const count = params.count;
    if (typeof count === 'number' && catalog[`${key}.one`] !== undefined) {
      const zero = count === 0 ? catalog[`${key}.zero`] : undefined;
      const form = catalog[`${key}.${plurals.select(count)}`] ?? catalog[`${key}.other`] ?? key;
      return interpolate(zero ?? form, params);
    }
    return interpolate(catalog[key] ?? key, params);
  };
};
