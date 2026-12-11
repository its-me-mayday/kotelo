import { Email } from '@kotelo/domain';

export const minimumPasswordLength = 12;

export type SignUpProblem = 'email' | 'password';

export type SignUpResult =
  | { readonly ok: true; readonly email: string; readonly password: string }
  | { readonly ok: false; readonly email: string; readonly problem: SignUpProblem };

export const readSignUpForm = (form: FormData): SignUpResult => {
  const rawEmail = form.get('email');
  const rawPassword = form.get('password');
  const email = Email.create(typeof rawEmail === 'string' ? rawEmail : '');
  const typed = typeof rawEmail === 'string' ? rawEmail.trim() : '';
  if (!email.ok) {
    return { ok: false, email: typed, problem: 'email' };
  }
  const password = typeof rawPassword === 'string' ? rawPassword : '';
  if (password.length < minimumPasswordLength || password.length > 128) {
    return { ok: false, email: email.value.value, problem: 'password' };
  }
  return { ok: true, email: email.value.value, password };
};

const invitation = /^\/invite\/[A-Za-z0-9_-]{16,128}$/;

export const safeNext = (value: unknown): string =>
  typeof value === 'string' && invitation.test(value) ? value : '/';
