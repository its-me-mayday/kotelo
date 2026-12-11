'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from 'react';
import { ArrowIcon, FileIcon } from '../../../components/icons';
import { Oiva } from '../../../components/oiva';
import { askOiva, type AskOutcome } from './actions';

type Failure = Extract<AskOutcome, { ok: false }>['reason'];

interface Labels {
  readonly greeting: string;
  readonly lead: string;
  readonly placeholder: string;
  readonly send: string;
  readonly thinking: string;
  readonly note: string;
  readonly sources: string;
  readonly failures: Readonly<Record<Failure, string>>;
}

interface Exchange {
  readonly id: number;
  readonly question: string;
  readonly outcome: AskOutcome | null;
}

export function AskBox({
  limit,
  suggestions,
  labels,
}: {
  limit: number;
  suggestions: readonly string[];
  labels: Labels;
}) {
  const [question, setQuestion] = useState('');
  const [exchanges, setExchanges] = useState<readonly Exchange[]>([]);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [exchanges]);

  const ask = (text: string) => {
    const trimmed = text.trim();
    if (trimmed === '' || pending) {
      return;
    }
    const id = Date.now();
    setExchanges((list) => [...list, { id, question: trimmed, outcome: null }]);
    setQuestion('');
    startTransition(async () => {
      const form = new FormData();
      form.set('question', trimmed);
      const outcome = await askOiva(form);
      setExchanges((list) => list.map((item) => (item.id === id ? { ...item, outcome } : item)));
      input.current?.focus();
    });
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      ask(question);
    }
  };

  const fresh = exchanges.length === 0;

  return (
    <div
      className={`mx-auto flex max-w-2xl flex-col ${fresh ? 'min-h-[70dvh] justify-center' : 'pt-6'}`}
    >
      <div className={`animate-rise text-center ${fresh ? 'mb-8' : 'mb-6'}`}>
        <div
          className={`relative mx-auto grid place-items-center transition-all duration-700 ${
            fresh ? 'size-44' : 'size-20'
          }`}
        >
          <svg
            viewBox="0 0 100 100"
            width="100"
            height="100"
            className="absolute inset-0 size-full -rotate-[70deg] text-moss"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              r="46"
              pathLength={1}
              fill="none"
              stroke="currentColor"
              strokeWidth={fresh ? 1.6 : 2.4}
              strokeLinecap="round"
              className="enso opacity-60"
            />
          </svg>
          <Oiva
            round
            eyes="blinking"
            className={`transition-all duration-700 ${fresh ? 'size-28' : 'size-12'} ${
              pending ? 'animate-[hop_0.9s_ease-in-out_infinite]' : 'animate-breathe'
            }`}
          />
        </div>
        {fresh && (
          <>
            <h1 className="font-display mt-8 text-4xl font-normal text-balance">
              {labels.greeting}
            </h1>
            <p className="mx-auto mt-3 max-w-md leading-relaxed text-muted">{labels.lead}</p>
          </>
        )}
      </div>

      {!fresh && (
        <ol className="mb-6 space-y-5">
          {exchanges.map((exchange) => (
            <li key={exchange.id} className="space-y-3">
              <p className="animate-rise ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-accent-soft px-4 py-2.5 text-ink">
                {exchange.question}
              </p>
              <div className="animate-rise flex items-start gap-3">
                <Oiva round className="mt-0.5 size-8 shrink-0" />
                <div className="min-w-0 flex-1 rounded-3xl rounded-tl-md bg-surface/80 px-5 py-4 shadow-[0_10px_30px_-20px_rgb(40_50_40/0.35)]">
                  {exchange.outcome === null ? (
                    <p className="flex items-center gap-2 text-muted">
                      <span className="inline-flex gap-1">
                        <span className="size-1.5 animate-pulse rounded-full bg-accent" />
                        <span className="size-1.5 animate-pulse rounded-full bg-accent [animation-delay:150ms]" />
                        <span className="size-1.5 animate-pulse rounded-full bg-accent [animation-delay:300ms]" />
                      </span>
                      {labels.thinking}
                    </p>
                  ) : exchange.outcome.ok ? (
                    <>
                      <p className="leading-relaxed whitespace-pre-line">
                        {exchange.outcome.answer}
                      </p>
                      {exchange.outcome.documents.length > 0 && (
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <span className="text-xs text-muted">{labels.sources}</span>
                          {exchange.outcome.documents.map((document) => (
                            <Link
                              key={document.id}
                              href={`/documents/${document.id}`}
                              className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent transition hover:bg-accent hover:text-paper"
                            >
                              <FileIcon className="size-3.5" />
                              {document.title}
                            </Link>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-warn">{labels.failures[exchange.outcome.reason]}</p>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          ask(question);
        }}
        className="animate-rise sticky bottom-6 rounded-[32px] border border-line/70 bg-surface/90 p-2 shadow-[0_30px_70px_-35px_rgb(40_50_40/0.45)] backdrop-blur transition duration-500 focus-within:border-moss/60 focus-within:shadow-[0_30px_80px_-30px_rgb(60_90_70/0.45)]"
        style={{ '--i': 2 }}
      >
        <div className="flex items-end gap-2">
          <textarea
            ref={input}
            name="question"
            rows={fresh ? 2 : 1}
            maxLength={limit}
            value={question}
            placeholder={labels.placeholder}
            onChange={(event) => {
              setQuestion(event.target.value);
            }}
            onKeyDown={onKey}
            className="max-h-40 min-h-12 flex-1 resize-none bg-transparent px-4 py-3 text-[17px] outline-none placeholder:text-muted/70"
          />
          <button
            type="submit"
            disabled={pending || question.trim() === ''}
            className="grid size-12 shrink-0 place-items-center rounded-full bg-accent text-surface transition duration-300 hover:scale-105 disabled:bg-line disabled:text-muted disabled:hover:scale-100"
          >
            <ArrowIcon className="size-5" />
            <span className="sr-only">{labels.send}</span>
          </button>
        </div>
      </form>

      {fresh && suggestions.length > 0 && (
        <div
          className="animate-rise mt-6 flex flex-wrap justify-center gap-1.5"
          style={{ '--i': 3 }}
        >
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => {
                ask(suggestion);
              }}
              className="rounded-full px-3.5 py-1.5 text-sm text-muted transition duration-300 hover:bg-accent-soft hover:text-ink"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <p className="mt-10 text-center text-xs text-muted/70">{labels.note}</p>
      <div ref={end} />
    </div>
  );
}
