import { describe, expect, it } from 'vitest';
import { readSignUpForm, safeNext } from './signup-draft';

const form = (fields: Record<string, string>): FormData => {
  const data = new FormData();
  Object.entries(fields).forEach(([name, value]) => {
    data.append(name, value);
  });
  return data;
};

describe('readSignUpForm', () => {
  it('reads a valid registration and normalises the email', () => {
    expect(readSignUpForm(form({ email: ' Luca@Example.IT ', password: 'x'.repeat(12) }))).toEqual({
      ok: true,
      email: 'luca@example.it',
      password: 'x'.repeat(12),
    });
  });

  it('points at the email first', () => {
    expect(readSignUpForm(form({ email: 'nope', password: 'x'.repeat(12) }))).toEqual({
      ok: false,
      email: 'nope',
      problem: 'email',
    });
    expect(readSignUpForm(form({}))).toEqual({ ok: false, email: '', problem: 'email' });
  });

  it('asks for a long enough password', () => {
    expect(readSignUpForm(form({ email: 'a@b.it', password: 'short' }))).toEqual({
      ok: false,
      email: 'a@b.it',
      problem: 'password',
    });
    expect(readSignUpForm(form({ email: 'a@b.it', password: 'x'.repeat(129) }))).toMatchObject({
      problem: 'password',
    });
    expect(readSignUpForm(form({ email: 'a@b.it' }))).toMatchObject({ problem: 'password' });
  });
});

describe('safeNext', () => {
  const token = 'a'.repeat(64);

  it('lets people come back to an invitation and nowhere else', () => {
    expect(safeNext(`/invite/${token}`)).toBe(`/invite/${token}`);
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('/documents')).toBe('/');
    expect(safeNext(undefined)).toBe('/');
  });
});
