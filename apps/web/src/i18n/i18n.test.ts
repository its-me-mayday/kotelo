import { describe, expect, it } from 'vitest';
import { messagesFor, negotiateLocale, translator } from './i18n';
import { en } from './messages/en';
import { it as italian } from './messages/it';

describe('negotiateLocale', () => {
  it('prefers a supported cookie value', () => {
    expect(negotiateLocale('it', 'en-US,en;q=0.9')).toBe('it');
  });

  it('ignores an unsupported cookie value', () => {
    expect(negotiateLocale('fr', 'it-IT,it;q=0.9')).toBe('it');
  });

  it('picks the highest weighted supported language', () => {
    expect(negotiateLocale(undefined, 'de;q=0.9,it;q=0.8,en;q=0.7')).toBe('it');
  });

  it('respects explicit weights over order', () => {
    expect(negotiateLocale(undefined, 'it;q=0.5,en;q=0.9')).toBe('en');
  });

  it('falls back to english', () => {
    expect(negotiateLocale(undefined, 'de-DE,fr;q=0.9')).toBe('en');
    expect(negotiateLocale(undefined, null)).toBe('en');
  });
});

describe('translator', () => {
  it('returns the message for a key', () => {
    const t = translator('en');

    expect(t('nav.today')).toBe('Journal');
  });

  it('interpolates parameters', () => {
    const t = translator('it');

    expect(t('today.greeting', { name: 'Anna' })).toBe('Ciao, Anna');
  });

  it('chooses the plural form', () => {
    const t = translator('en');

    expect(t('assistant.summary', { count: 1 })).toBe('1 deadline in the next 30 days');
    expect(t('assistant.summary', { count: 3 })).toBe('3 deadlines in the next 30 days');
  });

  it('keeps unknown placeholders visible', () => {
    const t = translator('en');

    expect(t('today.greeting', {})).toBe('Hello, {name}');
  });

  it('defines the same keys in every language', () => {
    expect(Object.keys(italian).sort()).toEqual(Object.keys(en).sort());
    expect(messagesFor('it')).toBe(italian);
  });
});
