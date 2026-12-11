import { describe, expect, it } from 'vitest';
import { Email } from './email.js';

const createValid = (input: string): Email => {
  const result = Email.create(input);
  if (!result.ok) {
    throw new Error(`expected a valid email for ${input}`);
  }
  return result.value;
};

describe('Email', () => {
  it('normalizes case and surrounding whitespace', () => {
    const email = createValid('  Mario.Rossi@Example.COM ');

    expect(email.value).toBe('mario.rossi@example.com');
  });

  it('rejects a value without an at sign', () => {
    const result = Email.create('mario.rossi.example.com');

    expect(result).toEqual({
      ok: false,
      error: { kind: 'invalid_email', input: 'mario.rossi.example.com' },
    });
  });

  it('rejects a value without a domain extension', () => {
    const result = Email.create('mario@example');

    expect(result.ok).toBe(false);
  });

  it('rejects a value with inner whitespace', () => {
    const result = Email.create('mario rossi@example.com');

    expect(result.ok).toBe(false);
  });

  it('rejects a value longer than 254 characters', () => {
    const result = Email.create(`${'a'.repeat(245)}@example.com`);

    expect(result.ok).toBe(false);
  });

  it('considers emails with the same normalized value equal', () => {
    const first = createValid('MARIO@example.com');
    const second = createValid('mario@EXAMPLE.com');

    expect(first.equals(second)).toBe(true);
  });

  it('considers emails with different values not equal', () => {
    const first = createValid('mario@example.com');
    const second = createValid('anna@example.com');

    expect(first.equals(second)).toBe(false);
  });

  it('renders the normalized value as a string', () => {
    const email = createValid('Anna@Example.com');

    expect(email.toString()).toBe('anna@example.com');
  });
});
