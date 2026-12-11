'use client';

import Link from 'next/link';
import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type SubmitEvent,
  type ReactNode,
} from 'react';
import {
  CategoryIcon,
  CheckIcon,
  FileIcon,
  LockIcon,
  UploadIcon,
} from '../../../../components/icons';
import { Oiva } from '../../../../components/oiva';
import { formatBytes, previewKind, type FamilyMember } from '../../../../features/documents/detail';
import {
  defaultsFor,
  fileProblem,
  fileTypeOf,
  suggestTitle,
  type DraftField,
  type DraftProblem,
} from '../../../../features/documents/draft';
import { visibilities, type Visibility } from '../../../../features/documents/filter';
import { categoryGroups, type CategoryGroup } from '../../../../features/today/labels';
import { uploadDocument, type ActionFailure, type UploadState } from '../actions';

interface Labels {
  readonly drop: string;
  readonly choose: string;
  readonly dropActive: string;
  readonly types: string;
  readonly change: string;
  readonly title: string;
  readonly category: string;
  readonly subject: string;
  readonly subjectNone: string;
  readonly visibility: string;
  readonly sharedWith: string;
  readonly sharedWithNobody: string;
  readonly sensitive: string;
  readonly sensitiveHint: string;
  readonly issuedOn: string;
  readonly expiresOn: string;
  readonly optional: string;
  readonly submit: string;
  readonly pending: string;
  readonly cancel: string;
  readonly mascot: string;
  readonly categories: Readonly<Record<CategoryGroup, string>>;
  readonly visibilities: Readonly<Record<Visibility, { name: string; hint: string }>>;
  readonly problems: Readonly<Record<DraftProblem, string>>;
  readonly failures: Readonly<Record<ActionFailure, string>>;
}

const initialState: UploadState = { errors: {}, failure: null };

const chip = (active: boolean): string =>
  `inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm transition ${
    active
      ? 'border-accent bg-accent-soft text-accent'
      : 'border-line bg-surface text-ink/80 hover:border-ink/30'
  }`;

const inputClass =
  'w-full rounded-2xl border border-line bg-paper/60 px-4 py-3 text-[15px] outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

function Field({
  label,
  hint,
  error,
  children,
  index,
}: {
  label: string;
  hint?: string;
  error: string | undefined;
  children: ReactNode;
  index: number;
}) {
  return (
    <section className="animate-rise space-y-2.5" style={{ '--i': index }}>
      <h2 className="text-xs font-medium tracking-wide text-muted uppercase">
        {label}
        {hint !== undefined && <span className="ml-1.5 normal-case opacity-70">· {hint}</span>}
      </h2>
      {children}
      {error !== undefined && (
        <p role="alert" className="animate-nudge text-sm text-warn">
          {error}
        </p>
      )}
    </section>
  );
}

export function UploadForm({
  viewerId,
  members,
  labels,
}: {
  viewerId: string;
  members: readonly FamilyMember[];
  labels: Labels;
}) {
  const [state, action, pending] = useActionState(uploadDocument, initialState);
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [title, setTitle] = useState('');
  const [titleEdited, setTitleEdited] = useState(false);
  const [category, setCategory] = useState<CategoryGroup | null>(null);
  const [subjectId, setSubjectId] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('family');
  const [sensitive, setSensitive] = useState(false);
  const [privacyEdited, setPrivacyEdited] = useState(false);
  const [sharedWith, setSharedWith] = useState<readonly string[]>([]);
  const [localFileProblem, setLocalFileProblem] = useState<DraftProblem | undefined>();

  const sharable = members.filter((member) => member.hasAccount && member.id !== viewerId);
  const problem = (field: DraftField): string | undefined => {
    const found = field === 'file' ? (localFileProblem ?? state.errors.file) : state.errors[field];
    return found === undefined ? undefined : labels.problems[found];
  };

  useEffect(
    () => () => {
      if (preview !== null) {
        URL.revokeObjectURL(preview);
      }
    },
    [preview],
  );

  const choose = (chosen: File | null) => {
    if (chosen === null) {
      return;
    }
    const facts = { name: chosen.name, size: chosen.size, type: chosen.type };
    setLocalFileProblem(fileProblem(facts));
    setFile(chosen);
    setPreview(previewKind(fileTypeOf(facts)) === 'image' ? URL.createObjectURL(chosen) : null);
    if (!titleEdited) {
      setTitle(suggestTitle(chosen.name));
    }
    if (fileInput.current !== null && fileInput.current.files?.[0] !== chosen) {
      const transfer = new DataTransfer();
      transfer.items.add(chosen);
      fileInput.current.files = transfer.files;
    }
  };

  const chooseCategory = (group: CategoryGroup) => {
    setCategory(group);
    if (!privacyEdited) {
      const defaults = defaultsFor(group);
      setSensitive(defaults.sensitive);
      setVisibility(
        defaults.visibility === 'personal' && subjectId === '' ? 'private' : defaults.visibility,
      );
    }
  };

  const chooseSubject = (id: string) => {
    setSubjectId(id);
    if (!privacyEdited && sensitive && id !== '') {
      setVisibility('personal');
    }
  };

  const chooseVisibility = (next: Visibility) => {
    setPrivacyEdited(true);
    setVisibility(next);
    if (next === 'family') {
      setSensitive(false);
    }
  };

  const toggleSensitive = () => {
    setPrivacyEdited(true);
    const next = !sensitive;
    setSensitive(next);
    if (next && visibility === 'family') {
      setVisibility(subjectId === '' ? 'private' : 'personal');
    }
  };

  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    choose(event.dataTransfer.files[0] ?? null);
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (localFileProblem !== undefined) {
      return;
    }
    const form = new FormData(event.currentTarget);
    startTransition(() => {
      action(form);
    });
  };

  return (
    <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="space-y-3 lg:sticky lg:top-24 lg:self-start">
        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => {
            setDragging(false);
          }}
          onDrop={onDrop}
          className={`animate-rise relative flex min-h-72 cursor-pointer flex-col items-center justify-center gap-4 overflow-hidden rounded-[var(--radius-card)] border-2 border-dashed p-8 text-center transition ${
            dragging
              ? 'scale-[1.01] border-accent bg-accent-soft'
              : file === null
                ? 'border-line bg-surface hover:border-accent/60'
                : 'border-transparent bg-surface shadow-[0_20px_50px_-24px_rgb(0_0_0/0.25)]'
          }`}
          style={{ '--i': 2 }}
        >
          <input
            ref={fileInput}
            type="file"
            name="file"
            accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,.heic"
            className="sr-only"
            onChange={(event) => {
              choose(event.target.files?.[0] ?? null);
            }}
          />
          {file === null ? (
            <>
              <Oiva
                title={labels.mascot}
                className={`size-20 ${dragging ? 'oiva-busy' : 'oiva-wave'}`}
              />
              <span className="text-[15px] font-medium">
                {dragging ? labels.dropActive : labels.drop}
              </span>
              <span className="text-xs text-muted">{labels.types}</span>
              <span className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm text-paper">
                <UploadIcon className="size-4" />
                {labels.choose}
              </span>
            </>
          ) : (
            <div key={file.name} className="animate-rise flex w-full flex-col items-center gap-4">
              {preview === null ? (
                <span className="grid size-24 place-items-center rounded-3xl bg-accent-soft text-accent">
                  <FileIcon className="size-10" />
                </span>
              ) : (
                <img
                  src={preview}
                  alt=""
                  className="max-h-64 rounded-2xl object-contain shadow-md"
                />
              )}
              <span className="max-w-full truncate text-sm font-medium">{file.name}</span>
              <span className="text-xs text-muted">{formatBytes(file.size)}</span>
              <span className="text-xs font-medium text-accent underline-offset-4 hover:underline">
                {labels.change}
              </span>
            </div>
          )}
        </label>
        {problem('file') !== undefined && (
          <p role="alert" className="animate-nudge text-sm text-warn">
            {problem('file')}
          </p>
        )}
      </div>

      <div className="space-y-7">
        <Field label={labels.title} error={problem('title')} index={3}>
          <input
            name="title"
            value={title}
            maxLength={200}
            required
            onChange={(event) => {
              setTitle(event.target.value);
              setTitleEdited(true);
            }}
            className={inputClass}
          />
        </Field>

        <Field label={labels.category} error={problem('category')} index={4}>
          <input type="hidden" name="category" value={category ?? ''} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {categoryGroups.map((group) => (
              <button
                key={group}
                type="button"
                aria-pressed={category === group}
                onClick={() => {
                  chooseCategory(group);
                }}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border px-2 py-3 text-xs transition ${
                  category === group
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink/80 hover:-translate-y-px hover:border-ink/30'
                }`}
              >
                <CategoryIcon group={group} className="size-5" />
                {labels.categories[group]}
              </button>
            ))}
          </div>
        </Field>

        <Field label={labels.subject} error={problem('subject')} index={5}>
          <input type="hidden" name="subjectId" value={subjectId} />
          <div className="flex flex-wrap gap-2">
            {[{ id: '', displayName: labels.subjectNone }, ...members].map((member) => (
              <button
                key={member.id}
                type="button"
                aria-pressed={subjectId === member.id}
                onClick={() => {
                  chooseSubject(member.id);
                }}
                className={chip(subjectId === member.id)}
              >
                {member.id !== '' && (
                  <span className="grid size-5 place-items-center rounded-full bg-ink/10 text-[10px] font-semibold">
                    {member.displayName.charAt(0)}
                  </span>
                )}
                {member.displayName}
              </button>
            ))}
          </div>
        </Field>

        <Field label={labels.visibility} error={problem('visibility')} index={6}>
          <input type="hidden" name="visibility" value={visibility} />
          <div className="grid gap-2 sm:grid-cols-2">
            {visibilities.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={visibility === key}
                onClick={() => {
                  chooseVisibility(key);
                }}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  visibility === key
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-surface hover:border-ink/30'
                }`}
              >
                <span className="flex items-center justify-between text-sm font-medium">
                  {labels.visibilities[key].name}
                  {visibility === key && <CheckIcon className="size-4 text-accent" />}
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  {labels.visibilities[key].hint}
                </span>
              </button>
            ))}
          </div>
        </Field>

        {visibility === 'shared' && (
          <Field label={labels.sharedWith} error={problem('sharedWith')} index={0}>
            {sharable.length === 0 ? (
              <p className="text-sm text-muted">{labels.sharedWithNobody}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {sharable.map((member) => {
                  const chosen = sharedWith.includes(member.id);
                  return (
                    <label key={member.id} className={`${chip(chosen)} cursor-pointer`}>
                      <input
                        type="checkbox"
                        name="sharedWith"
                        value={member.id}
                        checked={chosen}
                        onChange={() => {
                          setSharedWith((current) =>
                            chosen
                              ? current.filter((id) => id !== member.id)
                              : [...current, member.id],
                          );
                        }}
                        className="sr-only"
                      />
                      {chosen && <CheckIcon className="size-3.5" />}
                      {member.displayName}
                    </label>
                  );
                })}
              </div>
            )}
          </Field>
        )}

        <section className="animate-rise" style={{ '--i': 7 }}>
          <button
            type="button"
            role="switch"
            aria-checked={sensitive}
            onClick={toggleSensitive}
            className="flex w-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left transition hover:border-ink/30"
          >
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl transition ${
                sensitive ? 'bg-warn-soft text-warn' : 'bg-paper text-muted'
              }`}
            >
              <LockIcon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{labels.sensitive}</span>
              <span className="block text-xs text-muted">{labels.sensitiveHint}</span>
            </span>
            <span
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                sensitive ? 'bg-accent' : 'bg-line'
              }`}
            >
              <span
                className={`absolute top-0.5 size-5 rounded-full bg-surface shadow transition-[left] ${
                  sensitive ? 'left-[22px]' : 'left-0.5'
                }`}
              />
            </span>
          </button>
          {sensitive && <input type="hidden" name="sensitive" value="on" />}
          {problem('sensitive') !== undefined && (
            <p role="alert" className="animate-nudge mt-2 text-sm text-warn">
              {problem('sensitive')}
            </p>
          )}
        </section>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={labels.issuedOn}
            hint={labels.optional}
            error={problem('issuedOn')}
            index={8}
          >
            <input type="date" name="issuedOn" className={inputClass} />
          </Field>
          <Field
            label={labels.expiresOn}
            hint={labels.optional}
            error={problem('expiresOn')}
            index={8}
          >
            <input type="date" name="expiresOn" className={inputClass} />
          </Field>
        </div>

        {state.failure !== null && (
          <p
            role="alert"
            className="animate-nudge rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn"
          >
            {labels.failures[state.failure]}
          </p>
        )}

        <div className="animate-rise flex items-center gap-3 pt-2" style={{ '--i': 9 }}>
          <button
            type="submit"
            disabled={pending}
            className="flex flex-1 items-center justify-center gap-3 rounded-2xl bg-accent py-3.5 text-[15px] font-medium text-paper shadow-[0_10px_24px_-12px_rgb(47_107_95/0.9)] transition hover:-translate-y-px hover:brightness-110 disabled:cursor-progress disabled:opacity-90"
          >
            {pending && <Oiva round className="oiva-busy size-7" />}
            {pending ? labels.pending : labels.submit}
          </button>
          <Link
            href="/documents"
            className="rounded-2xl px-5 py-3.5 text-[15px] text-muted transition hover:bg-surface hover:text-ink"
          >
            {labels.cancel}
          </Link>
        </div>
      </div>
    </form>
  );
}
