export const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/['’]/g, ' ')
    .toLowerCase()
    .trim();

const words = (query: string): string[] => normalize(query).split(/\s+/).filter(Boolean);

export const matchesAllWords = (text: string, query: string): boolean => {
  const haystack = normalize(text);
  return words(query).every((word) => haystack.includes(word));
};

const wordScore = (haystack: string, word: string): number => {
  if (haystack.startsWith(word)) {
    return 3;
  }
  if (haystack.includes(` ${word}`)) {
    return 2;
  }
  return haystack.includes(word) ? 1 : 0;
};

export const scoreMatch = (text: string, query: string): number => {
  const queryWords = words(query);
  if (queryWords.length === 0) {
    return 1;
  }
  const haystack = normalize(text);
  const scores = queryWords.map((word) => wordScore(haystack, word));
  return scores.includes(0) ? 0 : scores.reduce((sum, score) => sum + score, 0);
};
