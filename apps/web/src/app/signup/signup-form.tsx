'use client';

import { useActionState } from 'react';
import { initialSignUpState } from '../../features/auth/signup-state';
import { signUp } from './actions';

interface Labels {
  readonly title: string;
  readonly email: string;
  readonly password: string;
  readonly hint: string;
  readonly submit: string;
  readonly invalidEmail: string;
  readonly invalidPassword: string;
  readonly failed: string;
  readonly sent: string;
}

const fieldClass =
  'mt-1.5 w-full rounded-2xl border border-line bg-paper/60 px-4 py-3.5 text-[15px] outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

export function SignUpForm({ labels, next }: { labels: Labels; next: string }) {
  const [state, action, pending] = useActionState(signUp, initialSignUpState);
  if (state.status === 'sent') {
    return (
      <p
        role="status"
        className="animate-rise rounded-3xl border border-line bg-surface p-6 text-center"
      >
        {labels.sent.replace('{email}', state.email)}
      </p>
    );
  }
  const message =
    state.status === 'failed'
      ? labels.failed
      : state.problem === 'email'
        ? labels.invalidEmail
        : state.problem === 'password'
          ? labels.invalidPassword
          : null;
  return (
    <form
      action={action}
      className="animate-rise space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-[0_20px_50px_-24px_rgb(0_0_0/0.25)]"
    >
      <h1 className="font-display text-xl font-normal">{labels.title}</h1>
      <input type="hidden" name="next" value={next} />
      <label className="block text-xs font-medium text-muted">
        {labels.email}
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          className={fieldClass}
        />
      </label>
      <label className="block text-xs font-medium text-muted">
        {labels.password}
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={12}
          className={fieldClass}
        />
      </label>
      <p className="text-xs text-muted">{labels.hint}</p>
      {message !== null && (
        <p
          role="alert"
          className="animate-nudge rounded-xl bg-warn-soft px-4 py-2.5 text-sm text-warn"
        >
          {message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-2xl bg-accent py-3.5 text-[15px] font-medium text-paper transition hover:brightness-110 disabled:opacity-70"
      >
        {labels.submit}
      </button>
    </form>
  );
}
