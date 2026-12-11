'use client';

import { useActionState } from 'react';
import type { HomeProblem } from '../../../features/house/home-draft';
import { addHome, type HomeState } from './actions';

interface Labels {
  readonly name: string;
  readonly namePlaceholder: string;
  readonly address: string;
  readonly addressHint: string;
  readonly submit: string;
  readonly problems: Readonly<Record<HomeProblem, string>>;
  readonly failures: Readonly<Record<'forbidden' | 'database', string>>;
}

const initial: HomeState = { errors: {}, failure: null, added: 0 };

const inputClass =
  'mt-1 w-full rounded-2xl border border-line bg-paper/60 px-4 py-3 text-[15px] outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

export function AddHomeForm({ labels }: { labels: Labels }) {
  const [state, action, pending] = useActionState(addHome, initial);
  return (
    <form key={state.added} action={action} className="mt-4 grid gap-3 sm:grid-cols-[1fr_2fr_auto]">
      <label className="block text-sm">
        {labels.name}
        <input
          name="name"
          required
          maxLength={80}
          placeholder={labels.namePlaceholder}
          className={inputClass}
        />
        {state.errors.name !== undefined && (
          <span className="mt-1 block text-xs text-warn">{labels.problems[state.errors.name]}</span>
        )}
      </label>
      <label className="block text-sm">
        {labels.address}
        <input name="address" maxLength={200} className={inputClass} />
        <span className="mt-1 block text-xs text-muted">
          {state.errors.address === undefined
            ? labels.addressHint
            : labels.problems[state.errors.address]}
        </span>
      </label>
      <button
        type="submit"
        disabled={pending}
        className="self-start rounded-full bg-accent px-5 py-3 text-sm font-medium text-paper transition hover:brightness-110 disabled:opacity-60 sm:mt-6"
      >
        {labels.submit}
      </button>
      {state.failure !== null && (
        <p role="alert" className="text-sm text-warn sm:col-span-3">
          {labels.failures[state.failure]}
        </p>
      )}
    </form>
  );
}
