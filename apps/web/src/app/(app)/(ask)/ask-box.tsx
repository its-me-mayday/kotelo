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
        <Oiva
          round
          eyes="blinking"
          className={`mx-auto drop-shadow-[0_18px_30px_rgb(0_0_0/0.18)] transition-all duration-500 ${
            fresh ? 'size-28' : 'size-14'
          } ${pending ? 'animate-[hop_0.9s_ease-in-out_infinite]' : ''}`}
        />
        {fresh && (
          <>
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-balance">
              {labels.greeting}
            </h1>
            <p className="mt-2 text-muted">{labels.lead}</p>
          </>
        )}
      </div>

      {!fresh && (
        <ol className="mb-6 space-y-5">
          {exchanges.map((exchange) => (
            <li key={exchange.id} className="space-y-3">
              <p className="animate-rise ml-auto w-fit max-w-[85%] rounded-3xl rounded-br-md bg-ink px-4 py-2.5 text-paper">
                {exchange.question}
              </p>
              <div className="animate-rise flex items-start gap-3">
                <Oiva round className="mt-0.5 size-8 shrink-0" />
                <div className="min-w-0 flex-1 rounded-3xl rounded-tl-md border border-line bg-surface px-4 py-3 shadow-sm">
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
        className="animate-rise sticky bottom-6 rounded-[28px] border border-line bg-surface p-2 shadow-[0_24px_60px_-28px_rgb(0_0_0/0.45)] transition focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15"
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
            className="grid size-12 shrink-0 place-items-center rounded-full bg-ink text-paper transition hover:scale-105 disabled:opacity-30 disabled:hover:scale-100"
          >
            <ArrowIcon className="size-5" />
            <span className="sr-only">{labels.send}</span>
          </button>
        </div>
      </form>

      {fresh && suggestions.length > 0 && (
        <div className="animate-rise mt-5 flex flex-wrap justify-center gap-2" style={{ '--i': 3 }}>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => {
                ask(suggestion);
              }}
              className="rounded-full border border-line bg-surface/70 px-3.5 py-1.5 text-sm text-muted transition hover:border-accent hover:text-ink"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      <p className="mt-6 text-center text-xs text-muted/80">{labels.note}</p>
      <div ref={end} />
    </div>
  );
}
