'use client';

import { useActionState } from 'react';
import type { FormLabels, LinkLabels } from '../../../features/family/labels';
import type { PersonProblem } from '../../../features/family/person-draft';
import { initialInviteState, type InviteFailure } from '../../../features/family/invite-state';
import { initialFamilyState, type FamilyState } from '../../../features/family/state';
import { addPerson, editPerson, linkPerson } from './actions';
import { inviteMember } from './invite-actions';

const inputClass =
  'mt-1 w-full rounded-2xl border border-line bg-paper/60 px-4 py-2.5 text-[15px] outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

const buttonClass =
  'rounded-full bg-accent px-5 py-2.5 text-sm font-medium text-surface transition hover:brightness-110 disabled:opacity-60';

function Failure({ state, labels }: { state: FamilyState; labels: FormLabels }) {
  return state.failure === null ? null : (
    <p role="alert" className="text-sm text-warn">
      {labels.failures[state.failure]}
    </p>
  );
}

function Problem({ problem, labels }: { problem: PersonProblem | undefined; labels: FormLabels }) {
  return problem === undefined ? null : (
    <span className="mt-1 block text-xs text-warn">{labels.problems[problem]}</span>
  );
}

export function AddPersonForm({ labels }: { labels: FormLabels }) {
  const [state, action, pending] = useActionState(addPerson, initialFamilyState);
  return (
    <form key={state.saved} action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm">
        {labels.name}
        <input name="name" required maxLength={100} className={inputClass} />
        <Problem problem={state.errors.name} labels={labels} />
      </label>
      <label className="block text-sm">
        {labels.birthDate}
        <input name="birthDate" type="date" className={inputClass} />
        <Problem problem={state.errors.birthDate} labels={labels} />
      </label>
      <label className="block text-sm sm:col-span-2">
        {labels.relation}
        <select name="relation" defaultValue="" className={inputClass}>
          <option value="">{labels.relations.none}</option>
          <option value="child">{labels.relations.child}</option>
          <option value="partner">{labels.relations.partner}</option>
          <option value="parent">{labels.relations.parent}</option>
        </select>
      </label>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={pending} className={buttonClass}>
          {labels.save}
        </button>
        <Failure state={state} labels={labels} />
      </div>
    </form>
  );
}

export function EditPersonForm({
  id,
  name,
  birthDate,
  labels,
}: {
  id: string;
  name: string;
  birthDate: string | null;
  labels: FormLabels;
}) {
  const [state, action, pending] = useActionState(editPerson, initialFamilyState);
  return (
    <form key={state.saved} action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
      <input type="hidden" name="id" value={id} />
      <label className="block text-sm">
        {labels.name}
        <input name="name" required maxLength={100} defaultValue={name} className={inputClass} />
        <Problem problem={state.errors.name} labels={labels} />
      </label>
      <label className="block text-sm">
        {labels.birthDate}
        <input name="birthDate" type="date" defaultValue={birthDate ?? ''} className={inputClass} />
        <Problem problem={state.errors.birthDate} labels={labels} />
      </label>
      <button type="submit" disabled={pending} className={`${buttonClass} self-end`}>
        {labels.save}
      </button>
      <div className="sm:col-span-3">
        <Failure state={state} labels={labels} />
      </div>
    </form>
  );
}

export function LinkForm({
  id,
  others,
  labels,
}: {
  id: string;
  others: readonly { readonly id: string; readonly name: string }[];
  labels: LinkLabels;
}) {
  const [state, action, pending] = useActionState(linkPerson, initialFamilyState);
  return (
    <form key={state.saved} action={action} className="flex flex-wrap items-center gap-2 text-sm">
      <input type="hidden" name="id" value={id} />
      <select name="otherId" required defaultValue="" className={`${inputClass} !mt-0 w-auto`}>
        <option value="" disabled>
          {labels.choose}
        </option>
        {others.map((other) => (
          <option key={other.id} value={other.id}>
            {other.name}
          </option>
        ))}
      </select>
      <span className="text-muted">{labels.is}</span>
      <select name="role" defaultValue="parent" className={`${inputClass} !mt-0 w-auto`}>
        <option value="parent">{labels.roles.parent}</option>
        <option value="child">{labels.roles.child}</option>
        <option value="partner">{labels.roles.partner}</option>
        <option value="guardian">{labels.roles.guardian}</option>
      </select>
      <span className="text-muted">{labels.of}</span>
      <button type="submit" disabled={pending} className={buttonClass}>
        {labels.save}
      </button>
      {state.failure !== null && (
        <p role="alert" className="w-full text-sm text-warn">
          {labels.failures[state.failure]}
        </p>
      )}
    </form>
  );
}

export interface InviteLabels {
  readonly email: string;
  readonly name: string;
  readonly role: string;
  readonly roles: Readonly<{ member: string; viewer: string; admin: string }>;
  readonly send: string;
  readonly link: string;
  readonly problem: string;
  readonly failures: Readonly<Record<InviteFailure, string>>;
}

export function InviteForm({ labels }: { labels: InviteLabels }) {
  const [state, action, pending] = useActionState(inviteMember, initialInviteState);
  const failure = state.failure === null ? null : labels.failures[state.failure];
  return (
    <form key={state.sent} action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm">
        {labels.email}
        <input name="email" type="email" required maxLength={254} className={inputClass} />
      </label>
      <label className="block text-sm">
        {labels.name}
        <input name="name" required maxLength={100} className={inputClass} />
      </label>
      <label className="block text-sm sm:col-span-2">
        {labels.role}
        <select name="role" defaultValue="member" className={inputClass}>
          <option value="member">{labels.roles.member}</option>
          <option value="viewer">{labels.roles.viewer}</option>
          <option value="admin">{labels.roles.admin}</option>
        </select>
      </label>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button type="submit" disabled={pending} className={buttonClass}>
          {labels.send}
        </button>
        {Object.keys(state.errors).length > 0 && (
          <p role="alert" className="text-sm text-warn">
            {labels.problem}
          </p>
        )}
        {failure !== null && (
          <p role="alert" className="text-sm text-warn">
            {failure}
          </p>
        )}
      </div>
      {state.link !== null && (
        <label className="block text-sm sm:col-span-2">
          {labels.link}
          <input
            readOnly
            value={state.link}
            onFocus={(event) => {
              event.currentTarget.select();
            }}
            className={inputClass}
          />
        </label>
      )}
    </form>
  );
}
