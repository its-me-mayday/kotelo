'use client';

import { type Recurrence } from '@kotelo/domain';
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
import { readableKind, type Proposal } from '../../../../features/reading/proposal';
import { ContractEditor } from '../../../../components/contract-editor';
import { firstPageAsImage } from '../../../../lib/render-pdf';
import { WorkEditor } from '../../../../components/work-editor';
import {
  emptyWorkFields,
  workFieldsOf,
  type WorkFields,
  type WorkLabels,
} from '../../../../features/work/fields';
import {
  emptyContractFields,
  type ContractFields,
} from '../../../../features/house/contract-fields';
import type { ContractLabels } from '../../../../features/house/contract-labels';
import { suggestContract, type Contract, type Home } from '@kotelo/home';
import { planProposal } from '../../../../features/house/proposal-plan';
import type { Locale } from '../../../../i18n/i18n';
import { formatDate, formatMoney } from '../../../../lib/format';
import {
  readWithOiva,
  uploadDocument,
  type ActionFailure,
  type OivaReading,
  type UploadState,
} from '../actions';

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
  readonly oiva: {
    readonly cta: string;
    readonly note: string;
    readonly reading: string;
    readonly again: string;
    readonly done: Readonly<Record<Proposal['confidence'], string>>;
    readonly failures: Readonly<Record<ReadingFailure, string>>;
  };
  readonly deadline: {
    readonly toggle: string;
    readonly hint: string;
    readonly title: string;
    readonly dueOn: string;
    readonly amount: string;
    readonly recurrence: string;
    readonly recurrences: Readonly<Record<Recurrence, string>>;
    readonly autoPay: string;
  };
  readonly work: WorkLabels;
  readonly contract: ContractLabels & {
    readonly toggle: string;
    readonly hint: string;
    readonly invalid: string;
    readonly terminate: string;
    readonly terminateHint: string;
    readonly terminateWhich: string;
    readonly terminateOn: string;
    readonly noMatch: string;
  };
}

const recurrenceChoices: readonly Recurrence[] = [
  'none',
  'monthly',
  'bimonthly',
  'quarterly',
  'semiannual',
  'yearly',
];

type ReadingFailure = Extract<OivaReading, { ok: false }>['reason'];

type Reading =
  | { readonly status: 'idle' }
  | { readonly status: 'reading' }
  | { readonly status: 'done'; readonly proposal: Proposal }
  | { readonly status: 'failed'; readonly reason: ReadingFailure };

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
  kinships,
  homes,
  contracts,
  today,
  locale,
  labels,
}: {
  viewerId: string;
  members: readonly FamilyMember[];
  kinships: Readonly<Record<string, string>>;
  homes: readonly Home[];
  contracts: readonly Contract[];
  today: string;
  locale: Locale;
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
  const [issuedOn, setIssuedOn] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [withDeadline, setWithDeadline] = useState(false);
  const [deadlineTitle, setDeadlineTitle] = useState('');
  const [deadlineDueOn, setDeadlineDueOn] = useState('');
  const [deadlineAmount, setDeadlineAmount] = useState('');
  const [deadlineRecurrence, setDeadlineRecurrence] = useState<Recurrence>('none');
  const [deadlineAutoPay, setDeadlineAutoPay] = useState(false);
  const [withContract, setWithContract] = useState(false);
  const [billContract, setBillContract] = useState('');
  const [contract, setContract] = useState<ContractFields>(emptyContractFields);
  const [withWork, setWithWork] = useState(false);
  const [work, setWork] = useState<WorkFields>(emptyWorkFields);
  const [terminating, setTerminating] = useState(false);
  const [terminateContract, setTerminateContract] = useState('');
  const [terminateOn, setTerminateOn] = useState('');
  const [unmatched, setUnmatched] = useState(false);
  const [reading, setReading] = useState<Reading>({ status: 'idle' });
  const filled = reading.status === 'done' ? 'animate-filled' : '';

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
    setReading({ status: 'idle' });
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

  const applyProposal = (proposal: Proposal) => {
    setTitle(proposal.title);
    setTitleEdited(true);
    setCategory(proposal.category);
    setSubjectId(proposal.subjectId ?? '');
    setVisibility(proposal.visibility);
    setSensitive(proposal.sensitive);
    setPrivacyEdited(true);
    setIssuedOn(proposal.issuedOn ?? '');
    setExpiresOn(proposal.expiresOn ?? '');
    const plan = planProposal(proposal, {
      homes,
      contracts,
      today,
      viewerId,
      kindLabel: (kind) => labels.contract.kinds[kind],
    });
    setBillContract(
      suggestContract(contracts, `${proposal.title} ${plan.deadline?.title ?? ''}`, today)?.id ??
        '',
    );
    const closing = plan.termination;
    setTerminating(closing !== null);
    setTerminateContract(closing?.contractId ?? '');
    setTerminateOn(closing?.on ?? '');
    setUnmatched(closing !== null && closing.contractId === '');
    setWithWork(proposal.work !== null);
    setWork(proposal.work === null ? emptyWorkFields : workFieldsOf(proposal.work));
    setWithContract(plan.contract !== null);
    setContract(plan.contract ?? emptyContractFields);
    setWithDeadline(plan.deadline !== null);
    if (plan.deadline !== null) {
      setDeadlineTitle(plan.deadline.title);
      setDeadlineDueOn(plan.deadline.dueOn);
      setDeadlineAmount(plan.deadline.amount);
      setDeadlineRecurrence(plan.deadline.recurrence);
      setDeadlineAutoPay(plan.deadline.autoPay);
    }
  };

  const askOiva = async () => {
    if (file === null) {
      return;
    }
    setReading({ status: 'reading' });
    const form = new FormData();
    form.set('file', (await firstPageAsImage(file).catch(() => null)) ?? file);
    const outcome = await readWithOiva(form).catch((): OivaReading => ({
      ok: false,
      reason: 'failed',
    }));
    if (outcome.ok) {
      applyProposal(outcome.proposal);
      setReading({ status: 'done', proposal: outcome.proposal });
    } else {
      setReading({ status: 'failed', reason: outcome.reason });
    }
  };

  const readable =
    file === null
      ? null
      : readableKind(fileTypeOf({ name: file.name, size: file.size, type: file.type }), file.size);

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
        {file !== null && localFileProblem === undefined && (
          <div
            key={reading.status}
            className="animate-rise rounded-[var(--radius-card)] border border-line bg-surface p-4"
          >
            <div className="flex items-start gap-3">
              <Oiva
                round
                eyes={reading.status === 'reading' ? 'closed' : 'blinking'}
                className={`size-11 shrink-0 ${reading.status === 'reading' ? 'oiva-busy' : 'oiva-wave'} ${reading.status === 'failed' ? 'oiva-sad' : ''}`}
              />
              <div className="min-w-0 flex-1 text-sm">
                {reading.status === 'idle' &&
                  (readable?.ok === false ? (
                    <p className="text-muted">{labels.oiva.failures[readable.reason]}</p>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          void askOiva();
                        }}
                        className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 font-medium text-paper transition hover:-translate-y-px"
                      >
                        {labels.oiva.cta}
                      </button>
                      <p className="mt-2 text-xs text-muted">{labels.oiva.note}</p>
                    </>
                  ))}
                {reading.status === 'reading' && (
                  <p className="pt-2 font-medium">
                    {labels.oiva.reading}
                    <span className="ml-1 inline-flex gap-0.5 align-middle">
                      {[0, 1, 2].map((dot) => (
                        <span
                          key={dot}
                          className="size-1 animate-bounce bg-ink"
                          style={{ animationDelay: `${String(dot * 120)}ms` }}
                        />
                      ))}
                    </span>
                  </p>
                )}
                {reading.status === 'done' && (
                  <>
                    <p className="font-medium">{labels.oiva.done[reading.proposal.confidence]}</p>
                    {reading.proposal.summary !== '' && (
                      <p className="mt-1 text-muted">{reading.proposal.summary}</p>
                    )}
                  </>
                )}
                {reading.status === 'failed' && (
                  <>
                    <p className="text-warn">{labels.oiva.failures[reading.reason]}</p>
                    {(reading.reason === 'failed' || reading.reason === 'unavailable') && (
                      <button
                        type="button"
                        onClick={() => {
                          void askOiva();
                        }}
                        className="mt-2 text-xs font-medium text-accent underline-offset-4 hover:underline"
                      >
                        {labels.oiva.again}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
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
            className={`${inputClass} ${filled}`}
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
                {(kinships[member.id] ?? '') !== '' && (
                  <span className="text-xs font-normal opacity-70">{kinships[member.id]}</span>
                )}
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
            <input
              type="date"
              name="issuedOn"
              value={issuedOn}
              onChange={(event) => {
                setIssuedOn(event.target.value);
              }}
              className={`${inputClass} ${issuedOn === '' ? '' : filled}`}
            />
          </Field>
          <Field
            label={labels.expiresOn}
            hint={labels.optional}
            error={problem('expiresOn')}
            index={8}
          >
            <input
              type="date"
              name="expiresOn"
              value={expiresOn}
              onChange={(event) => {
                setExpiresOn(event.target.value);
              }}
              className={`${inputClass} ${expiresOn === '' ? '' : filled}`}
            />
          </Field>
        </div>

        <section className="animate-rise space-y-3" style={{ '--i': 9 }}>
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-ink/30">
            <input
              type="checkbox"
              name="withDeadline"
              checked={withDeadline}
              onChange={(event) => {
                setWithDeadline(event.target.checked);
              }}
              className="size-4 accent-[var(--color-accent)]"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{labels.deadline.toggle}</span>
              <span className="block text-xs text-muted">{labels.deadline.hint}</span>
            </span>
          </label>
          {withDeadline && (
            <div
              className={`animate-rise grid gap-3 rounded-2xl bg-accent-soft/50 p-4 sm:grid-cols-[2fr_1fr_1fr_1fr] ${filled}`}
            >
              <label className="block text-xs text-muted">
                {labels.deadline.title}
                <input
                  name="deadlineTitle"
                  value={deadlineTitle}
                  required
                  maxLength={200}
                  onChange={(event) => {
                    setDeadlineTitle(event.target.value);
                  }}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="block text-xs text-muted">
                {labels.deadline.dueOn}
                <input
                  type="date"
                  name="deadlineDueOn"
                  value={deadlineDueOn}
                  required
                  onChange={(event) => {
                    setDeadlineDueOn(event.target.value);
                  }}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="block text-xs text-muted">
                {labels.deadline.amount}
                <input
                  name="deadlineAmount"
                  inputMode="decimal"
                  value={deadlineAmount}
                  placeholder="0,00"
                  onChange={(event) => {
                    setDeadlineAmount(event.target.value);
                  }}
                  className={`${inputClass} mt-1`}
                />
              </label>
              <label className="block text-xs text-muted">
                {labels.deadline.recurrence}
                <select
                  name="deadlineRecurrence"
                  value={deadlineRecurrence}
                  onChange={(event) => {
                    const next = recurrenceChoices.find((item) => item === event.target.value);
                    setDeadlineRecurrence(next ?? 'none');
                  }}
                  className={`${inputClass} mt-1`}
                >
                  {recurrenceChoices.map((choice) => (
                    <option key={choice} value={choice}>
                      {labels.deadline.recurrences[choice]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {withDeadline && (
            <label className="inline-flex cursor-pointer items-center gap-2 px-1 text-sm">
              <input
                type="checkbox"
                name="deadlineAutoPay"
                checked={deadlineAutoPay}
                onChange={(event) => {
                  setDeadlineAutoPay(event.target.checked);
                }}
                className="size-4 accent-[var(--color-accent)]"
              />
              {labels.deadline.autoPay}
            </label>
          )}
          {state.errors.deadline !== undefined && (
            <p role="alert" className="animate-nudge text-sm text-warn">
              {labels.problems[state.errors.deadline]}
            </p>
          )}
        </section>

        {(category === 'bill' || category === 'contract') &&
          !withContract &&
          contracts.length > 0 && (
            <section className="animate-rise" style={{ '--i': 9 }}>
              <label className="block text-xs text-muted">
                {labels.contract.billOf}
                <select
                  name="contractId"
                  value={billContract}
                  onChange={(event) => {
                    setBillContract(event.target.value);
                  }}
                  className={`${inputClass} mt-1`}
                >
                  <option value="">{labels.contract.none}</option>
                  {contracts.map((item) => (
                    <option key={item.id} value={item.id}>
                      {labels.contract.kinds[item.kind]} · {item.provider}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block">{labels.contract.billOfHint}</span>
              </label>
            </section>
          )}

        {contracts.length > 0 && (
          <section className="animate-rise space-y-3" style={{ '--i': 10 }}>
            <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-ink/30">
              <input
                type="checkbox"
                checked={terminating}
                onChange={(event) => {
                  setTerminating(event.target.checked);
                  if (event.target.checked) {
                    setWithContract(false);
                  }
                }}
                className="size-4 accent-[var(--color-accent)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{labels.contract.terminate}</span>
                <span className="block text-xs text-muted">{labels.contract.terminateHint}</span>
              </span>
            </label>
            {terminating && (
              <div
                className={`animate-rise grid gap-3 rounded-2xl bg-warn-soft/60 p-4 sm:grid-cols-[2fr_1fr] ${filled}`}
              >
                <label className="block text-xs text-muted">
                  {labels.contract.terminateWhich}
                  <select
                    name="terminateContract"
                    value={terminateContract}
                    required
                    onChange={(event) => {
                      setTerminateContract(event.target.value);
                      setUnmatched(false);
                    }}
                    className={`${inputClass} mt-1`}
                  >
                    <option value="" disabled>
                      {labels.contract.none}
                    </option>
                    {contracts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {labels.contract.kinds[item.kind]} · {item.provider}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs text-muted">
                  {labels.contract.terminateOn}
                  <input
                    type="date"
                    name="terminateOn"
                    value={terminateOn}
                    required
                    onChange={(event) => {
                      setTerminateOn(event.target.value);
                    }}
                    className={`${inputClass} mt-1`}
                  />
                </label>
                {unmatched && (
                  <p className="text-xs text-warn sm:col-span-2">{labels.contract.noMatch}</p>
                )}
              </div>
            )}
          </section>
        )}

        <section className="animate-rise space-y-3" style={{ '--i': 11 }}>
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-ink/30">
            <input
              type="checkbox"
              checked={withContract}
              onChange={(event) => {
                setWithContract(event.target.checked);
                if (event.target.checked) {
                  setTerminating(false);
                }
              }}
              className="size-4 accent-[var(--color-accent)]"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{labels.contract.toggle}</span>
              <span className="block text-xs text-muted">{labels.contract.hint}</span>
            </span>
          </label>
          {withContract && (
            <div className={filled}>
              <ContractEditor
                fields={contract}
                onChange={setContract}
                homes={homes}
                people={members}
                labels={labels.contract}
                formatDay={(day) => formatDate(locale, day)}
                formatAmount={(cents) => formatMoney(locale, cents)}
              />
            </div>
          )}
          {state.errors.contract !== undefined && (
            <p role="alert" className="animate-nudge text-sm text-warn">
              {labels.contract.invalid}
            </p>
          )}
        </section>

        <section className="animate-rise space-y-3" style={{ '--i': 11 }}>
          <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition hover:border-ink/30">
            <input
              type="checkbox"
              name="withWork"
              checked={withWork}
              onChange={(event) => {
                setWithWork(event.target.checked);
              }}
              className="size-4 accent-[var(--color-accent)]"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{labels.work.toggle}</span>
              <span className="block text-xs text-muted">{labels.work.hint}</span>
            </span>
          </label>
          {withWork && (
            <div className={filled}>
              <WorkEditor fields={work} onChange={setWork} labels={labels.work} />
            </div>
          )}
          {state.errors.work !== undefined && (
            <p role="alert" className="animate-nudge text-sm text-warn">
              {labels.work.invalid}
            </p>
          )}
        </section>

        {state.failure !== null && (
          <p
            role="alert"
            className="animate-nudge rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn"
          >
            {labels.failures[state.failure]}
          </p>
        )}

        <div className="animate-rise flex items-center gap-3 pt-2" style={{ '--i': 12 }}>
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
