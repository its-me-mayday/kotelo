'use client';

import { useActionState, useState } from 'react';
import { EyeIcon, EyeOffIcon, LockIcon, MailIcon } from '../../components/icons';
import { Oiva } from '../../components/oiva';
import { oivaMood, type LoginField, type OivaMood } from '../../features/brand/mood';
import { signIn, type SignInState } from '../actions';

interface Labels {
  readonly title: string;
  readonly email: string;
  readonly password: string;
  readonly submit: string;
  readonly pending: string;
  readonly error: string;
  readonly show: string;
  readonly hide: string;
  readonly mascot: string;
  readonly bubbles: Readonly<Record<OivaMood, string>>;
}

const initialState: SignInState = { failed: false, email: '' };

const fieldClass =
  'peer w-full rounded-2xl border border-line bg-paper/60 py-3.5 pr-4 pl-11 text-[15px] outline-none transition placeholder:text-transparent focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

const iconClass =
  'pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted transition peer-focus:text-accent';

export function LoginForm({ labels, next }: { labels: Labels; next: string }) {
  const [state, action, pending] = useActionState(signIn, initialState);
  const [focus, setFocus] = useState<LoginField>(null);
  const [revealed, setRevealed] = useState(false);
  const [editedAfterFailure, setEditedAfterFailure] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const failed = state.failed && !editedAfterFailure;
  const mood = oivaMood({ focus, revealed, pending, failed });

  const track = (field: LoginField) => ({
    onFocus: () => {
      setFocus(field);
    },
    onBlur: () => {
      setFocus((current) => (current === field ? null : current));
    },
    onInput: () => {
      setEditedAfterFailure(true);
    },
  });

  return (
    <div>
      <div className="animate-rise mb-7 flex items-end gap-4" style={{ '--i': 0 }}>
        <Oiva
          title={labels.mascot}
          eyes={mood === 'shy' ? 'closed' : 'blinking'}
          className={`oiva-wave oiva-${mood} size-20 shrink-0 drop-shadow-[0_10px_18px_rgb(31_79_70/0.35)]`}
        />
        <div className="relative mb-3 min-w-0 flex-1">
          <p
            key={mood}
            aria-live="polite"
            className="animate-rise rounded-2xl rounded-bl-sm border border-line bg-surface px-4 py-2.5 text-sm shadow-sm"
          >
            {labels.bubbles[mood]}
          </p>
        </div>
      </div>

      <form
        action={(form) => {
          setEditedAfterFailure(false);
          setAttempt((value) => value + 1);
          action(form);
        }}
        className="animate-rise space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-[0_20px_50px_-24px_rgb(0_0_0/0.25)]"
        style={{ '--i': 1 }}
      >
        <h1 className="font-display text-xl font-normal">{labels.title}</h1>
        <input type="hidden" name="next" value={next} />

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">{labels.email}</span>
          <span className="relative block">
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={state.email}
              placeholder={labels.email}
              className={fieldClass}
              {...track('email')}
            />
            <MailIcon className={iconClass} />
          </span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">{labels.password}</span>
          <span className="relative block">
            <input
              name="password"
              type={revealed ? 'text' : 'password'}
              autoComplete="current-password"
              required
              placeholder={labels.password}
              className={`${fieldClass} pr-12`}
              {...track('password')}
            />
            <LockIcon className={iconClass} />
            <button
              type="button"
              aria-label={revealed ? labels.hide : labels.show}
              aria-pressed={revealed}
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              onClick={() => {
                setRevealed((value) => !value);
              }}
              className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-muted transition hover:bg-paper hover:text-ink"
            >
              {revealed ? <EyeOffIcon className="size-4.5" /> : <EyeIcon className="size-4.5" />}
            </button>
          </span>
        </label>

        {failed && (
          <p
            key={attempt}
            role="alert"
            className="animate-nudge rounded-xl bg-warn-soft px-4 py-2.5 text-sm text-warn"
          >
            {labels.error}
          </p>
        )}

        <button
          type="submit"
          disabled={pending}
          className="relative mt-1 flex w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-accent py-3.5 text-[15px] font-medium text-paper shadow-[0_10px_24px_-12px_rgb(47_107_95/0.9)] transition hover:-translate-y-px hover:brightness-110 active:translate-y-0 active:scale-[0.99] disabled:cursor-progress disabled:opacity-80"
        >
          {pending && (
            <span aria-hidden="true" className="flex gap-1">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-1.5 animate-bounce bg-paper"
                  style={{ animationDelay: `${String(dot * 120)}ms` }}
                />
              ))}
            </span>
          )}
          <span>{pending ? labels.pending : labels.submit}</span>
        </button>
      </form>
    </div>
  );
}
