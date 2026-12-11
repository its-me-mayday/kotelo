'use client';

import { useActionState } from 'react';
import { initialWelcomeState } from '../../features/family/family-state';
import { createFamily } from './welcome-actions';

interface Labels {
  readonly familyName: string;
  readonly familyHint: string;
  readonly yourName: string;
  readonly birthDate: string;
  readonly submit: string;
  readonly problem: string;
  readonly failed: string;
}

const fieldClass =
  'mt-1.5 w-full rounded-2xl border border-line bg-paper/60 px-4 py-3.5 text-[15px] outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

export function WelcomeForm({
  labels,
  suggestion,
  suggestedBirthDate,
}: {
  labels: Labels;
  suggestion: string;
  suggestedBirthDate: string;
}) {
  const [state, action, pending] = useActionState(createFamily, initialWelcomeState);
  return (
    <form action={action} className="space-y-4">
      <label className="block text-xs font-medium text-muted">
        {labels.familyName}
        <input
          name="familyName"
          required
          maxLength={100}
          defaultValue={state.familyName}
          placeholder={labels.familyHint}
          className={fieldClass}
        />
        {state.errors.familyName === true && (
          <span className="mt-1 block text-xs text-warn">{labels.problem}</span>
        )}
      </label>
      <label className="block text-xs font-medium text-muted">
        {labels.yourName}
        <input
          name="yourName"
          required
          maxLength={100}
          defaultValue={state.yourName === '' ? suggestion : state.yourName}
          className={fieldClass}
        />
        {state.errors.yourName === true && (
          <span className="mt-1 block text-xs text-warn">{labels.problem}</span>
        )}
      </label>
      <label className="block text-xs font-medium text-muted">
        {labels.birthDate}
        <input
          name="birthDate"
          type="date"
          defaultValue={state.birthDate === '' ? suggestedBirthDate : state.birthDate}
          className={fieldClass}
        />
        {state.errors.birthDate === true && (
          <span className="mt-1 block text-xs text-warn">{labels.problem}</span>
        )}
      </label>
      {state.failed && (
        <p role="alert" className="rounded-xl bg-warn-soft px-4 py-2.5 text-sm text-warn">
          {labels.failed}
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
