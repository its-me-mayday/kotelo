'use client';

import Link from 'next/link';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  CategoryIcon,
  CheckIcon,
  ExternalIcon,
  TrashIcon,
  UploadIcon,
} from '../../../../components/icons';
import { Oiva } from '../../../../components/oiva';
import {
  downloadPicked,
  googleScripts,
  loadScript,
  openPicker,
  requestToken,
  type GoogleGlobals,
} from '../../../../adapters/google/drive-picker';
import type { Contract, ContractKind, Home } from '@kotelo/home';
import { formatBytes, type FamilyMember } from '../../../../features/documents/detail';
import type { DraftProblem } from '../../../../features/documents/draft';
import type { Visibility } from '../../../../features/documents/filter';
import {
  countBatch,
  importable,
  newItem,
  toFormFields,
  withCategory,
  withProposal,
  withSensitive,
  withSubject,
  withVisibility,
  type ImportFields,
  type ImportItem,
} from '../../../../features/importing/batch';
import type { DriveConfig } from '../../../../features/importing/drive';
import { readableKind } from '../../../../features/reading/proposal';
import { categoryGroups, type CategoryGroup } from '../../../../features/today/labels';
import { firstPageAsImage } from '../../../../lib/render-pdf';
import { readWithOiva, saveDocument, type ActionFailure, type OivaReading } from '../actions';

type ReadingFailure = Extract<OivaReading, { ok: false }>['reason'];

export interface ImportLabels {
  readonly computer: string;
  readonly computerHint: string;
  readonly drive: string;
  readonly driveHint: string;
  readonly driveOff: string;
  readonly driveFailed: string;
  readonly consent: string;
  readonly consentHint: string;
  readonly empty: string;
  readonly reading: string;
  readonly waiting: string;
  readonly ready: string;
  readonly saved: string;
  readonly open: string;
  readonly remove: string;
  readonly title: string;
  readonly category: string;
  readonly choose: string;
  readonly subject: string;
  readonly subjectNone: string;
  readonly visibility: string;
  readonly sensitive: string;
  readonly expiresOn: string;
  readonly deadline: string;
  readonly contract: string;
  readonly terminate: string;
  readonly kinds: Readonly<Record<ContractKind, string>>;
  readonly importAll: string;
  readonly importing: string;
  readonly progress: string;
  readonly done: string;
  readonly categories: Readonly<Record<CategoryGroup, string>>;
  readonly visibilities: Readonly<Record<Exclude<Visibility, 'shared'>, string>>;
  readonly problems: Readonly<Record<DraftProblem, string>>;
  readonly failures: Readonly<Record<ActionFailure, string>>;
  readonly readingFailures: Readonly<Record<ReadingFailure, string>>;
}

interface Row extends ImportItem {
  readonly content: File;
  readonly note: string;
}

const inputClass =
  'w-full rounded-xl border border-line bg-paper/60 px-3 py-2 text-sm outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

const privacyChoices = ['family', 'personal', 'private'] as const;

const fill = (template: string, values: Record<string, number>): string =>
  template.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));

const contractSummary = (
  fields: ImportFields,
  contracts: readonly Contract[],
  labels: ImportLabels,
): string => {
  if (fields.contract !== null && fields.contract.kind !== '') {
    return `${labels.contract}: ${[labels.kinds[fields.contract.kind], fields.contract.provider].join(' · ')}`;
  }
  const target = contracts.find((contract) => contract.id === fields.terminateContract);
  return target === undefined
    ? labels.terminate
    : `${labels.terminate}: ${[labels.kinds[target.kind], target.provider].join(' · ')} · ${fields.terminateOn}`;
};

export function ImportBoard({
  members,
  homes,
  contracts,
  today,
  viewerId,
  drive,
  locale,
  labels,
}: {
  members: readonly FamilyMember[];
  homes: readonly Home[];
  contracts: readonly Contract[];
  today: string;
  viewerId: string;
  drive: DriveConfig | null;
  locale: string;
  labels: ImportLabels;
}) {
  const [rows, setRows] = useState<readonly Row[]>([]);
  const [consent, setConsent] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [driveError, setDriveError] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const counter = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const update = (key: string, change: (row: Row) => Row) => {
    setRows((current) => current.map((row) => (row.key === key ? change(row) : row)));
  };

  const read = async (row: Row) => {
    const readable = readableKind(row.file.type, row.file.size);
    if (!readable.ok) {
      update(row.key, (current) => ({ ...current, note: labels.readingFailures[readable.reason] }));
      return;
    }
    update(row.key, (current) => ({ ...current, status: 'reading', note: '' }));
    const form = new FormData();
    const page =
      row.content instanceof File ? await firstPageAsImage(row.content).catch(() => null) : null;
    form.set('file', page ?? row.content);
    const outcome = await readWithOiva(form).catch((): OivaReading => ({
      ok: false,
      reason: 'failed',
    }));
    update(row.key, (current) =>
      outcome.ok
        ? {
            ...withProposal(current, outcome.proposal, {
              homes,
              contracts,
              today,
              viewerId,
              kindLabel: (kind) => labels.kinds[kind],
            }),
            note: '',
          }
        : { ...current, status: 'waiting', note: labels.readingFailures[outcome.reason] },
    );
  };

  const add = (files: readonly File[], source: Row['source']) => {
    const added = files.map((content): Row => {
      counter.current += 1;
      return {
        ...newItem(
          `f${String(counter.current)}`,
          { name: content.name, size: content.size, type: content.type },
          source,
        ),
        content,
        note: '',
      };
    });
    setRows((current) => [...current, ...added]);
    if (consent) {
      void added
        .filter((row) => row.problem === null)
        .reduce((previous, row) => previous.then(() => read(row)), Promise.resolve());
    }
  };

  const onFiles = (event: ChangeEvent<HTMLInputElement>) => {
    add(Array.from(event.target.files ?? []), 'computer');
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    add(Array.from(event.dataTransfer.files), 'computer');
  };

  const fromDrive = async () => {
    if (drive === null) {
      return;
    }
    setDriveError(false);
    setDriveBusy(true);
    try {
      await Promise.all(googleScripts.map((src) => loadScript(src, document)));
      const globals = window as unknown as GoogleGlobals;
      const token = await requestToken(drive, globals);
      const picked = await openPicker(drive, token, locale, globals);
      const files = await Promise.all(picked.map((file) => downloadPicked(file, token, fetch)));
      add(files, 'drive');
    } catch {
      setDriveError(true);
    } finally {
      setDriveBusy(false);
    }
  };

  const readAll = (next: boolean) => {
    setConsent(next);
    if (next) {
      void rows
        .filter((row) => row.status === 'waiting' && row.problem === null)
        .reduce((previous, row) => previous.then(() => read(row)), Promise.resolve());
    }
  };

  const editFields = (key: string, change: (fields: ImportFields) => ImportFields) => {
    update(key, (row) => ({ ...row, fields: change(row.fields) }));
  };

  const importAll = async () => {
    setSaving(true);
    for (const row of rows.filter(importable)) {
      update(row.key, (current) => ({ ...current, status: 'saving', note: '' }));
      const form = new FormData();
      toFormFields(row.fields).forEach(([name, value]) => {
        form.append(name, value);
      });
      form.set('file', row.content);
      const saved = await saveDocument(form).catch(() => null);
      update(row.key, (current) => {
        if (saved?.ok === true) {
          return { ...current, status: 'saved', savedId: saved.id };
        }
        const problem = saved === null ? undefined : Object.values(saved.state.errors)[0];
        const failure = saved?.state.failure ?? 'database';
        return {
          ...current,
          status: 'ready',
          note: problem === undefined ? labels.failures[failure] : labels.problems[problem],
        };
      });
    }
    setSaving(false);
  };

  const count = countBatch(rows);

  return (
    <div className="space-y-6">
      <div className="animate-rise grid gap-3 sm:grid-cols-2" style={{ '--i': 2 }}>
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => {
            setDragging(false);
          }}
          onDrop={onDrop}
          className={`flex cursor-pointer items-center gap-4 rounded-[var(--radius-card)] border-2 border-dashed p-5 transition ${
            dragging
              ? 'scale-[1.01] border-accent bg-accent-soft'
              : 'border-line bg-surface hover:border-accent/60'
          }`}
        >
          <input
            ref={fileInput}
            type="file"
            multiple
            accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,.pdf,.jpg,.jpeg,.png,.webp,.heic"
            onChange={onFiles}
            className="sr-only"
          />
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
            <UploadIcon className="size-6" />
          </span>
          <span>
            <span className="block font-medium">{labels.computer}</span>
            <span className="block text-sm text-muted">{labels.computerHint}</span>
          </span>
        </label>
        <button
          type="button"
          disabled={drive === null || driveBusy}
          onClick={() => {
            void fromDrive();
          }}
          className="flex items-center gap-4 rounded-[var(--radius-card)] border-2 border-dashed border-line bg-surface p-5 text-left transition enabled:hover:border-accent/60 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-paper">
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
              <path fill="#0f9d58" d="M8.1 3h7.8l6 10.4h-7.8z" />
              <path fill="#4285f4" d="M21.9 13.4 18 20.2H6l3.9-6.8z" />
              <path fill="#f4b400" d="M2.1 13.4 8.1 3l3.9 6.8-6 10.4z" />
            </svg>
          </span>
          <span>
            <span className="block font-medium">{labels.drive}</span>
            <span className="block text-sm text-muted">
              {drive === null ? labels.driveOff : labels.driveHint}
            </span>
            {driveError && <span className="block text-sm text-warn">{labels.driveFailed}</span>}
          </span>
        </button>
      </div>

      <label
        className="animate-rise flex cursor-pointer items-start gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-ink/30"
        style={{ '--i': 3 }}
      >
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => {
            readAll(event.target.checked);
          }}
          className="mt-1 size-4 accent-[var(--color-accent)]"
        />
        <span>
          <span className="block text-sm font-medium">{labels.consent}</span>
          <span className="block text-xs text-muted">{labels.consentHint}</span>
        </span>
      </label>

      {rows.length === 0 ? (
        <div
          className="animate-rise flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-6 text-muted"
          style={{ '--i': 4 }}
        >
          <Oiva round className="oiva-wave size-12 shrink-0" />
          <p>{labels.empty}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row, index) => (
            <li
              key={row.key}
              className={`animate-rise rounded-[var(--radius-card)] border bg-surface p-4 transition ${
                row.status === 'saved' ? 'border-accent/40' : 'border-line'
              }`}
              style={{ '--i': Math.min(index, 6) }}
            >
              <div className="flex items-center gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                  {row.status === 'reading' ? (
                    <Oiva round eyes="closed" className="oiva-busy size-10" />
                  ) : row.status === 'saved' ? (
                    <CheckIcon className="size-5" />
                  ) : row.fields.category === '' ? (
                    <UploadIcon className="size-5" />
                  ) : (
                    <CategoryIcon group={row.fields.category} className="size-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{row.file.name}</p>
                  <p className="text-xs text-muted">
                    {formatBytes(row.file.size)} ·{' '}
                    {row.source === 'drive' ? labels.drive : labels.computer}
                    {' · '}
                    {row.status === 'reading'
                      ? labels.reading
                      : row.status === 'saved'
                        ? labels.saved
                        : row.status === 'ready'
                          ? labels.ready
                          : labels.waiting}
                  </p>
                </div>
                {row.status === 'saved' && row.savedId !== null ? (
                  <Link
                    href={`/documents/${row.savedId}`}
                    className="inline-flex items-center gap-1 text-sm font-medium text-accent"
                  >
                    {labels.open}
                    <ExternalIcon className="size-4" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    disabled={row.status === 'saving' || row.status === 'reading'}
                    aria-label={labels.remove}
                    onClick={() => {
                      setRows((current) => current.filter((item) => item.key !== row.key));
                    }}
                    className="rounded-full p-2 text-muted transition hover:bg-paper hover:text-warn disabled:opacity-40"
                  >
                    <TrashIcon className="size-4" />
                  </button>
                )}
              </div>

              {row.problem !== null && (
                <p role="alert" className="mt-3 text-sm text-warn">
                  {labels.problems[row.problem]}
                </p>
              )}
              {row.summary !== '' && row.status !== 'saved' && (
                <p className="mt-3 rounded-xl bg-accent-soft/50 px-3 py-2 text-sm">{row.summary}</p>
              )}
              {row.note !== '' && <p className="mt-3 text-sm text-warn">{row.note}</p>}

              {row.problem === null && row.status !== 'saved' && (
                <fieldset
                  disabled={row.status === 'reading' || row.status === 'saving'}
                  className={`mt-4 grid gap-3 sm:grid-cols-6 ${row.status === 'ready' ? 'animate-filled rounded-xl' : ''}`}
                >
                  <label className="block text-xs text-muted sm:col-span-3">
                    {labels.title}
                    <input
                      value={row.fields.title}
                      maxLength={200}
                      onChange={(event) => {
                        const title = event.target.value;
                        editFields(row.key, (fields) => ({ ...fields, title }));
                      }}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <label className="block text-xs text-muted sm:col-span-3">
                    {labels.category}
                    <select
                      value={row.fields.category}
                      onChange={(event) => {
                        const group = categoryGroups.find((item) => item === event.target.value);
                        if (group !== undefined) {
                          editFields(row.key, (fields) => withCategory(fields, group));
                        }
                      }}
                      className={`${inputClass} mt-1`}
                    >
                      <option value="" disabled>
                        {labels.choose}
                      </option>
                      {categoryGroups.map((group) => (
                        <option key={group} value={group}>
                          {labels.categories[group]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs text-muted sm:col-span-2">
                    {labels.subject}
                    <select
                      value={row.fields.subjectId}
                      onChange={(event) => {
                        const id = event.target.value;
                        editFields(row.key, (fields) => withSubject(fields, id));
                      }}
                      className={`${inputClass} mt-1`}
                    >
                      <option value="">{labels.subjectNone}</option>
                      {members.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.displayName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs text-muted sm:col-span-2">
                    {labels.visibility}
                    <select
                      value={row.fields.visibility}
                      onChange={(event) => {
                        const next = privacyChoices.find((item) => item === event.target.value);
                        if (next !== undefined) {
                          editFields(row.key, (fields) => withVisibility(fields, next));
                        }
                      }}
                      className={`${inputClass} mt-1`}
                    >
                      {privacyChoices.map((choice) => (
                        <option
                          key={choice}
                          value={choice}
                          disabled={choice === 'personal' && row.fields.subjectId === ''}
                        >
                          {labels.visibilities[choice]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-xs text-muted sm:col-span-2">
                    {labels.expiresOn}
                    <input
                      type="date"
                      value={row.fields.expiresOn}
                      onChange={(event) => {
                        const expiresOn = event.target.value;
                        editFields(row.key, (fields) => ({ ...fields, expiresOn }));
                      }}
                      className={`${inputClass} mt-1`}
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:col-span-6">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={row.fields.sensitive}
                        onChange={(event) => {
                          const sensitive = event.target.checked;
                          editFields(row.key, (fields) => withSensitive(fields, sensitive));
                        }}
                        className="size-4 accent-[var(--color-accent)]"
                      />
                      {labels.sensitive}
                    </label>
                    {row.fields.deadlineTitle !== '' && (
                      <label className="inline-flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.fields.withDeadline}
                          onChange={(event) => {
                            const withDeadline = event.target.checked;
                            editFields(row.key, (fields) => ({ ...fields, withDeadline }));
                          }}
                          className="size-4 accent-[var(--color-accent)]"
                        />
                        {labels.deadline}: {row.fields.deadlineTitle} · {row.fields.deadlineDueOn}
                        {row.fields.deadlineAmount === ''
                          ? ''
                          : ` · € ${row.fields.deadlineAmount}`}
                      </label>
                    )}
                    {row.fields.contract !== null || row.fields.terminateContract !== '' ? (
                      <label className="inline-flex cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.fields.withContract}
                          onChange={(event) => {
                            const withContract = event.target.checked;
                            editFields(row.key, (fields) => ({ ...fields, withContract }));
                          }}
                          className="size-4 accent-[var(--color-accent)]"
                        />
                        {contractSummary(row.fields, contracts, labels)}
                      </label>
                    ) : null}
                  </div>
                </fieldset>
              )}
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <div className="sticky bottom-24 z-10 flex items-center justify-between gap-4 rounded-full border border-line bg-surface/90 py-2 pr-2 pl-5 shadow-[0_20px_50px_-24px_rgb(0_0_0/0.35)] backdrop-blur">
          <p className="text-sm text-muted">
            {count.saved === count.total ? labels.done : fill(labels.progress, count)}
          </p>
          <button
            type="button"
            disabled={saving || count.importable === 0 || count.reading > 0}
            onClick={() => {
              void importAll();
            }}
            className="rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-paper transition enabled:hover:brightness-110 disabled:opacity-50"
          >
            {saving ? labels.importing : fill(labels.importAll, count)}
          </button>
        </div>
      )}
    </div>
  );
}
