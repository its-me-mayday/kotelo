import { describe, expect, it } from 'vitest';
import { initialFamilyState } from './state';

describe('initialFamilyState', () => {
  it('starts clean', () => {
    expect(initialFamilyState).toEqual({ errors: {}, failure: null, saved: 0 });
  });
});
