import { err, ok, type Result } from './result.js';

export interface InvalidEmail {
  readonly kind: 'invalid_email';
  readonly input: string;
}

const maxLength = 254;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export class Email {
  private constructor(readonly value: string) {}

  static create(input: string): Result<Email, InvalidEmail> {
    const normalized = input.trim().toLowerCase();
    const isValid = normalized.length <= maxLength && emailPattern.test(normalized);
    return isValid ? ok(new Email(normalized)) : err({ kind: 'invalid_email', input });
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}
