'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { searchCommands, type Command, type CommandKind } from '../features/assistant/commands';
import { ArrowIcon, CalendarIcon, FileIcon } from './icons';
import { Oiva } from './oiva';

export interface AssistantLabels {
  readonly name: string;
  readonly summary: string;
  readonly placeholder: string;
  readonly hint: string;
  readonly noResults: string;
  readonly sections: Readonly<Record<CommandKind, string>>;
}

const kindIcons: Readonly<Record<CommandKind, typeof FileIcon>> = {
  page: ArrowIcon,
  document: FileIcon,
  deadline: CalendarIcon,
};

const kindOrder: readonly CommandKind[] = ['page', 'document', 'deadline'];

export function AssistantBar({
  commands,
  labels,
  paths,
}: {
  commands: readonly Command[];
  labels: AssistantLabels;
  paths: readonly string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);

  const results = useMemo(() => {
    const found = searchCommands(commands, query);
    return query.trim() === ''
      ? found
      : kindOrder.flatMap((kind) => found.filter((command) => command.kind === kind));
  }, [commands, query]);

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else {
      setQuery('');
      setSelected(0);
    }
  }, [open]);

  const go = (command: Command | undefined) => {
    if (command === undefined) {
      return;
    }
    setOpen(false);
    router.push(command.href);
  };

  const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      go(results[selected]);
    }
  };

  if (!paths.some((path) => pathname.startsWith(path))) {
    return null;
  }

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
          }}
          className="animate-rise group pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-full border border-line bg-surface/85 py-2.5 pr-3 pl-2.5 text-left shadow-[0_12px_40px_-12px_rgb(0_0_0/0.25)] backdrop-blur-xl transition hover:-translate-y-0.5"
          style={{ '--i': 6 }}
        >
          <span className="relative size-10 shrink-0">
            <span className="absolute inset-0 animate-ping rounded-full bg-accent/25 [animation-duration:2.6s]" />
            <Oiva round title={labels.name} className="relative size-10" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{labels.summary}</span>
            <span className="block truncate text-xs text-muted">{labels.placeholder}</span>
          </span>
          <kbd className="hidden rounded-md border border-line px-1.5 py-0.5 font-sans text-[11px] text-muted sm:block">
            ⌘K
          </kbd>
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center px-4 pb-5 sm:items-center sm:pb-0">
          <button
            type="button"
            aria-label="close"
            className="animate-fade absolute inset-0 bg-ink/20 backdrop-blur-[2px]"
            onClick={() => {
              setOpen(false);
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            className="animate-sheet relative w-full max-w-xl overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-line px-5 py-4">
              <Oiva round className="oiva-wave size-7 shrink-0" />
              <input
                ref={inputRef}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={results[selected]?.id}
                value={query}
                placeholder={labels.placeholder}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelected(0);
                }}
                onKeyDown={onInputKey}
                className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
              />
            </div>
            <ul id={listId} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
              {results.length === 0 && (
                <li className="px-4 py-6 text-center text-sm text-muted">
                  {labels.noResults.replace('{query}', query)}
                </li>
              )}
              {results.map((command, index) => {
                const KindIcon = kindIcons[command.kind];
                const showSection = index === 0 || results[index - 1]?.kind !== command.kind;
                return (
                  <li key={command.id}>
                    {showSection && (
                      <p className="px-3 pt-3 pb-1 text-[11px] font-medium tracking-wide text-muted uppercase">
                        {labels.sections[command.kind]}
                      </p>
                    )}
                    <button
                      type="button"
                      id={command.id}
                      role="option"
                      aria-selected={index === selected}
                      onMouseEnter={() => {
                        setSelected(index);
                      }}
                      onClick={() => {
                        go(command);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                        index === selected ? 'bg-accent-soft text-ink' : 'text-ink/80'
                      }`}
                    >
                      <KindIcon className="size-4 shrink-0 text-muted" />
                      <span className="flex-1 truncate">{command.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="border-t border-line px-5 py-2.5 text-[11px] text-muted">{labels.hint}</p>
          </div>
        </div>
      )}
    </>
  );
}
