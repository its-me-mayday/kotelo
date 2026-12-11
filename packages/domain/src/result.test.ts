import { describe, expect, it } from 'vitest';
import { err, ok } from './result.js';

describe('Result', () => {
  it('wraps a value in a successful result', () => {
    const result = ok(42);

    expect(result).toEqual({ ok: true, value: 42 });
  });

  it('wraps an error in a failed result', () => {
    const result = err({ kind: 'not_found' });

    expect(result).toEqual({ ok: false, error: { kind: 'not_found' } });
  });
});
