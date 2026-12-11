'use client';

import { useActionState } from 'react';
import { signIn, type SignInState } from '../actions';

interface Labels {
  readonly email: string;
  readonly password: string;
  readonly submit: string;
  readonly error: string;
}

const initialState: SignInState = { failed: false };

const fieldClass =
  'w-full rounded-xl border border-line bg-surface px-4 py-3 text-[15px] outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15';

export function LoginForm({ labels }: { labels: Labels }) {
  const [state, action, pending] = useActionState(signIn, initialState);
  return (
    <form action={action} className="space-y-3">
      <label className="animate-rise block" style={{ '--i': 1 }}>
        <span className="mb-1.5 block text-xs font-medium text-muted">{labels.email}</span>
        <input name="email" type="email" autoComplete="email" required className={fieldClass} />
      </label>
      <label className="animate-rise block" style={{ '--i': 2 }}>
        <span className="mb-1.5 block text-xs font-medium text-muted">{labels.password}</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldClass}
        />
      </label>
      {state.failed && (
        <p
          role="alert"
          className="animate-fade rounded-xl bg-warn-soft px-4 py-2.5 text-sm text-warn"
        >
          {labels.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="animate-rise mt-2 w-full rounded-xl bg-ink py-3 text-[15px] font-medium text-paper transition hover:opacity-90 active:scale-[0.99] disabled:opacity-60"
        style={{ '--i': 3 }}
      >
        {labels.submit}
      </button>
    </form>
  );
}
