'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import type { HomeProblem } from '@kotelo/home';
import type { Place } from '../../../features/places/places';
import { minimumQuery } from '../../../features/places/places';
import { addHome, type HomeState } from './actions';
import { searchPlaces } from './place-actions';

interface Labels {
  readonly name: string;
  readonly namePlaceholder: string;
  readonly address: string;
  readonly addressHint: string;
  readonly addressSearching: string;
  readonly addressNone: string;
  readonly submit: string;
  readonly problems: Readonly<Record<HomeProblem, string>>;
  readonly failures: Readonly<Record<'forbidden' | 'database', string>>;
}

const initial: HomeState = { errors: {}, failure: null, added: 0 };

const inputClass =
  'mt-1 w-full rounded-2xl border border-line bg-paper/60 px-4 py-3 text-[15px] outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

function AddressField({ labels, problem }: { labels: Labels; problem: HomeProblem | undefined }) {
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<Place | null>(null);
  const [found, setFound] = useState<Place[] | null>(null);
  const [open, setOpen] = useState(false);
  const latest = useRef(0);

  useEffect(() => {
    const query = text.trim();
    if (chosen !== null || query.length < minimumQuery) {
      return;
    }
    const turn = ++latest.current;
    const timer = setTimeout(() => {
      void searchPlaces(query).then((places) => {
        if (turn === latest.current) {
          setFound(places);
          setOpen(true);
        }
      });
    }, 350);
    return () => {
      clearTimeout(timer);
    };
  }, [text, chosen]);

  const pick = (place: Place) => {
    latest.current += 1;
    setChosen(place);
    setText(place.label);
    setOpen(false);
  };

  return (
    <div className="relative block text-sm">
      <label>
        {labels.address}
        <input
          name="address"
          maxLength={200}
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setChosen(null);
            setFound(null);
          }}
          className={inputClass}
        />
      </label>
      <input type="hidden" name="placeRef" value={chosen?.ref ?? ''} />
      <input type="hidden" name="latitude" value={chosen?.latitude ?? ''} />
      <input type="hidden" name="longitude" value={chosen?.longitude ?? ''} />
      {open && found !== null && chosen === null && (
        <ul className="absolute inset-x-0 z-10 mt-1 overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
          {found.length === 0 && <li className="px-4 py-3 text-muted">{labels.addressNone}</li>}
          {found.map((place) => (
            <li key={place.ref}>
              <button
                type="button"
                onClick={() => {
                  pick(place);
                }}
                className="block w-full px-4 py-2.5 text-left hover:bg-paper"
              >
                {place.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <span className="mt-1 block text-xs text-muted">
        {problem === undefined ? labels.addressHint : labels.problems[problem]}
      </span>
    </div>
  );
}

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
      <AddressField labels={labels} problem={state.errors.address} />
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
