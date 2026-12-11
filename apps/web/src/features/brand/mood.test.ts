import { describe, expect, it } from 'vitest';
import { oivaMood, type LoginSituation } from './mood';

const calm: LoginSituation = { focus: null, revealed: false, pending: false, failed: false };

describe('oivaMood', () => {
  it('waits when nothing happens', () => {
    expect(oivaMood(calm)).toBe('idle');
  });

  it('pays attention while the email is typed', () => {
    expect(oivaMood({ ...calm, focus: 'email' })).toBe('email');
  });

  it('closes its eyes while the password is hidden', () => {
    expect(oivaMood({ ...calm, focus: 'password' })).toBe('shy');
  });

  it('notices when the password is shown', () => {
    expect(oivaMood({ ...calm, focus: 'password', revealed: true })).toBe('peek');
  });

  it('is sad after a failed attempt', () => {
    expect(oivaMood({ ...calm, focus: 'password', failed: true })).toBe('sad');
  });

  it('works while signing in, whatever else happens', () => {
    expect(oivaMood({ focus: 'password', revealed: true, pending: true, failed: true })).toBe(
      'busy',
    );
  });
});
