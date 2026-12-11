import { describe, expect, it } from 'vitest';
import { findComments } from './comments.ts';

describe('findComments', () => {
  it('returns nothing for code without comments', () => {
    expect(findComments('a.ts', 'export const a = 1;\n')).toEqual([]);
  });

  it('finds line comments with their line number', () => {
    const content = 'const a = 1;\n// explain\nconst b = 2;\n';

    expect(findComments('a.ts', content)).toEqual([{ file: 'a.ts', line: 2, text: '// explain' }]);
  });

  it('finds block and trailing comments once each', () => {
    const content = '/* header */\nconst a = 1; // trailing\n';

    expect(findComments('a.ts', content).map((finding) => finding.line)).toEqual([1, 2]);
  });

  it('ignores comment-like text inside strings', () => {
    expect(findComments('a.ts', "const url = 'https://example.com';\n")).toEqual([]);
  });

  it('parses tsx files', () => {
    const content = 'export const A = () => <div>{/* note */}</div>;\n';

    expect(findComments('a.tsx', content)).toHaveLength(1);
  });

  it('keeps only the first line of a multi-line comment', () => {
    const content = '/*\n first\n second\n*/\nconst a = 1;\n';

    expect(findComments('a.ts', content)[0]?.text).toBe('/*');
  });
});
