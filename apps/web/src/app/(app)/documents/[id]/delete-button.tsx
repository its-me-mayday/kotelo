'use client';

import { useActionState, useState } from 'react';
import { TrashIcon } from '../../../../components/icons';
import { removeDocument, type ActionFailure, type RemoveState } from '../actions';

interface Labels {
  readonly delete: string;
  readonly question: string;
  readonly confirm: string;
  readonly keep: string;
  readonly failures: Readonly<Record<ActionFailure, string>>;
}

const initialState: RemoveState = { failure: null };

export function DeleteButton({ id, labels }: { id: string; labels: Labels }) {
  const [state, action, pending] = useActionState(removeDocument, initialState);
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => {
          setAsking(true);
        }}
        className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-warn transition hover:bg-warn-soft"
      >
        <TrashIcon className="size-4" />
        {labels.delete}
      </button>
    );
  }

  return (
    <form
      action={action}
      className="animate-fade flex flex-wrap items-center gap-2 rounded-2xl bg-warn-soft px-4 py-2"
    >
      <input type="hidden" name="id" value={id} />
      <span className="text-sm text-warn">{labels.question}</span>
      <button
        type="submit"
        disabled={pending}
        className="rounded-full bg-warn px-3.5 py-1.5 text-sm font-medium text-paper transition hover:brightness-110 disabled:opacity-70"
      >
        {labels.confirm}
      </button>
      <button
        type="button"
        onClick={() => {
          setAsking(false);
        }}
        className="rounded-full px-3 py-1.5 text-sm text-ink/80 transition hover:bg-surface"
      >
        {labels.keep}
      </button>
      {state.failure !== null && (
        <p role="alert" className="w-full text-sm text-warn">
          {labels.failures[state.failure]}
        </p>
      )}
    </form>
  );
}
