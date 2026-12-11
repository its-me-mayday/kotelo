import { describe, expect, it } from 'vitest';
import { initialSignUpState } from './signup-state';

describe('initialSignUpState', () => {
  it('starts idle and empty', () => {
    expect(initialSignUpState).toEqual({ status: 'idle', problem: null, email: '' });
  });
});
