'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CategoryIcon, LockIcon, SearchIcon } from '../../../components/icons';
import {
  filterDocuments,
  visibilities,
  type DocumentSummary,
  type Visibility,
} from '../../../features/documents/filter';
import { categoryGroup, type CategoryGroup } from '../../../features/today/labels';

type FilterKey = 'all' | Visibility;

interface ViewDocument extends DocumentSummary {
  readonly expiresLabel: string | null;
}

interface Labels {
  readonly search: string;
  readonly empty: string;
  readonly sensitive: string;
  readonly filters: Readonly<Record<FilterKey, string>>;
  readonly categories: Readonly<Record<CategoryGroup, string>>;
}

const visibilityTone: Readonly<Record<Visibility, string>> = {
  family: 'bg-accent-soft text-accent',
  personal: 'bg-[#ece8f6] text-[#5b4b8a] dark:bg-[#2a2536] dark:text-[#b9a8ec]',
  private: 'bg-paper text-muted',
  shared: 'bg-[#f6efdc] text-[#8a6a1e] dark:bg-[#342c19] dark:text-[#e2c477]',
};

export function DocumentsView({
  documents,
  counts,
  initialQuery,
  labels,
}: {
  documents: readonly ViewDocument[];
  counts: Readonly<Record<FilterKey, number>>;
  initialQuery: string;
  labels: Labels;
}) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState(initialQuery);

  const visible = useMemo(
    () =>
      filterDocuments(documents, {
        query,
        ...(filter === 'all' ? {} : { visibility: filter }),
      }),
    [documents, filter, query],
  );

  return (
    <div className="space-y-6">
      <div
        className="animate-rise flex flex-col gap-3 sm:flex-row sm:items-center"
        style={{ '--i': 2 }}
      >
        <label className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
            placeholder={labels.search}
            aria-label={labels.search}
            className="w-full rounded-full border border-line bg-surface py-2.5 pr-4 pl-11 text-sm outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15"
          />
        </label>
        <div className="flex gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1">
          {(['all', ...visibilities] as const).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
              }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                filter === key ? 'bg-accent text-surface' : 'text-muted hover:text-ink'
              }`}
            >
              {labels.filters[key]}
              <span className="ml-1.5 opacity-60">{counts[key]}</span>
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="animate-fade rounded-[var(--radius-card)] border border-dashed border-line p-10 text-center text-sm text-muted">
          {labels.empty}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((document, index) => {
            const group = categoryGroup(document.category);
            return (
              <li
                key={`${filter}-${document.id}`}
                className="animate-rise"
                style={{ '--i': index + 3 }}
              >
                <Link
                  href={`/documents/${document.id}`}
                  className="animate-rise group flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:shadow-[0_10px_30px_-12px_rgb(0_0_0/0.2)] h-full outline-none focus-visible:ring-4 focus-visible:ring-accent/25"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid size-10 place-items-center rounded-xl bg-paper text-ink transition group-hover:bg-accent-soft group-hover:text-accent">
                      <CategoryIcon group={group} className="size-5" />
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${visibilityTone[document.visibility]}`}
                    >
                      {labels.filters[document.visibility]}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[15px] font-medium">{document.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {[labels.categories[group], document.subjectName].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                  <div className="mt-auto flex items-center justify-between text-xs text-muted">
                    <span>{document.expiresLabel ?? ''}</span>
                    {document.sensitive && (
                      <span className="inline-flex items-center gap-1" title={labels.sensitive}>
                        <LockIcon className="size-3.5" />
                        {labels.sensitive}
                      </span>
                    )}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
