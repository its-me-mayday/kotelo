import { normalize } from '@kotelo/domain';
import { describe, expect, it } from 'vitest';
import { matchesAllWords, scoreMatch } from './search';

describe('normalize', () => {
  it('lowercases and removes accents and apostrophes', () => {
    expect(normalize('Carta d’Identità')).toBe('carta d identita');
  });
});

describe('matchesAllWords', () => {
  it('matches when every word appears', () => {
    expect(matchesAllWords('Bolletta luce novembre', 'luce bol')).toBe(true);
  });

  it('does not match when a word is missing', () => {
    expect(matchesAllWords('Bolletta luce', 'gas')).toBe(false);
  });

  it('matches everything for an empty query', () => {
    expect(matchesAllWords('Anything', '')).toBe(true);
  });
});

describe('scoreMatch', () => {
  it('ranks a prefix above a word start above a substring', () => {
    const prefix = scoreMatch('Documenti', 'doc');
    const wordStart = scoreMatch('I miei documenti', 'doc');
    const substring = scoreMatch('Videodocumentari', 'doc');

    expect(prefix).toBeGreaterThan(wordStart);
    expect(wordStart).toBeGreaterThan(substring);
    expect(substring).toBeGreaterThan(0);
  });

  it('returns zero when a word does not match', () => {
    expect(scoreMatch('Bollo auto', 'mutuo')).toBe(0);
  });

  it('returns a neutral score for an empty query', () => {
    expect(scoreMatch('Bollo auto', '  ')).toBe(1);
  });
});
