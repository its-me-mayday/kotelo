'use client';

import type { ContractFields } from '../features/house/contract-fields';
import {
  contractKinds,
  frequencies,
  isContractKind,
  isFrequency,
  isPaymentMethod,
  paymentMethods,
  upcomingInstallments,
  type Home,
} from '../features/house/contracts';
import { parseAmount } from '../features/today/deadline-draft';
import type { ContractLabels } from '../features/house/contract-labels';
import { ContractIcon } from './contract-icon';

const field =
  'mt-1 w-full rounded-xl border border-line bg-paper/60 px-3 py-2 text-sm outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

export function ContractEditor({
  fields,
  onChange,
  homes,
  people,
  labels,
  formatDay,
  formatAmount,
}: {
  fields: ContractFields;
  onChange: (next: ContractFields) => void;
  homes: readonly Home[];
  people: readonly { readonly id: string; readonly displayName: string }[];
  labels: ContractLabels;
  formatDay: (isoDay: string) => string;
  formatAmount: (cents: number) => string;
}) {
  const set = (change: Partial<ContractFields>) => {
    onChange({ ...fields, ...change });
  };
  const cents = parseAmount(fields.amount);
  const schedule = upcomingInstallments(
    {
      amountCents: cents ?? null,
      frequency: fields.frequency === '' ? null : fields.frequency,
      nextDueOn: fields.nextDueOn === '' ? null : fields.nextDueOn,
      endsOn: fields.endsOn === '' ? null : fields.endsOn,
    },
    4,
  );
  const text = (
    name: string,
    label: string,
    value: string,
    key: keyof ContractFields,
    extra: {
      type?: string;
      inputMode?: 'decimal' | 'numeric';
      className?: string;
      required?: boolean;
    } = {},
  ) => (
    <label className={`block text-xs text-muted ${extra.className ?? ''}`}>
      {label}
      <input
        name={name}
        type={extra.type ?? 'text'}
        inputMode={extra.inputMode}
        value={value}
        required={extra.required}
        onChange={(event) => {
          set({ [key]: event.target.value });
        }}
        className={field}
      />
    </label>
  );

  return (
    <div className="animate-rise space-y-4 rounded-2xl bg-accent-soft/40 p-4">
      <input type="hidden" name="withContract" value="on" />
      <div className="grid gap-3 sm:grid-cols-6">
        <label className="block text-xs text-muted sm:col-span-2">
          {labels.kind}
          <span className="relative block">
            <select
              name="contractKind"
              value={fields.kind}
              required
              onChange={(event) => {
                const kind = event.target.value;
                set({ kind: isContractKind(kind) ? kind : '' });
              }}
              className={`${field} pl-9`}
            >
              <option value="" disabled>
                {labels.none}
              </option>
              {contractKinds.map((kind) => (
                <option key={kind} value={kind}>
                  {labels.kinds[kind]}
                </option>
              ))}
            </select>
            <ContractIcon
              kind={fields.kind === '' ? 'other' : fields.kind}
              className="pointer-events-none absolute top-1/2 left-3 mt-0.5 size-4 -translate-y-1/2 text-accent"
            />
          </span>
        </label>
        {text('contractProvider', labels.provider, fields.provider, 'provider', {
          className: 'sm:col-span-2',
          required: true,
        })}
        <label className="block text-xs text-muted sm:col-span-2">
          {labels.owner}
          <select
            name="contractOwner"
            value={fields.owner}
            required
            onChange={(event) => {
              set({ owner: event.target.value });
            }}
            className={field}
          >
            <option value="" disabled>
              {labels.none}
            </option>
            {homes.length === 0 && <option disabled>{labels.noHome}</option>}
            {homes.map((home) => (
              <option key={home.id} value={`home:${home.id}`}>
                ⌂ {home.name}
              </option>
            ))}
            {people.map((person) => (
              <option key={person.id} value={`member:${person.id}`}>
                {person.displayName}
              </option>
            ))}
          </select>
        </label>
        {text('contractAmount', labels.amount, fields.amount, 'amount', {
          inputMode: 'decimal',
          className: 'sm:col-span-2',
        })}
        <label className="block text-xs text-muted sm:col-span-2">
          {labels.frequency}
          <select
            name="contractFrequency"
            value={fields.frequency}
            onChange={(event) => {
              const next = event.target.value;
              set({ frequency: isFrequency(next) ? next : '' });
            }}
            className={field}
          >
            <option value="">{labels.none}</option>
            {frequencies.map((frequency) => (
              <option key={frequency} value={frequency}>
                {labels.frequencies[frequency]}
              </option>
            ))}
          </select>
        </label>
        {text('contractInstallments', labels.count, fields.count, 'count', {
          inputMode: 'numeric',
        })}
        {text('contractNextDueOn', labels.nextDueOn, fields.nextDueOn, 'nextDueOn', {
          type: 'date',
        })}
        {text('contractStartsOn', labels.startsOn, fields.startsOn, 'startsOn', {
          type: 'date',
          className: 'sm:col-span-2',
        })}
        {text('contractEndsOn', labels.endsOn, fields.endsOn, 'endsOn', {
          type: 'date',
          className: 'sm:col-span-2',
        })}
        {text('contractNoticeDays', labels.notice, fields.noticeDays, 'noticeDays', {
          inputMode: 'numeric',
        })}
        {text('contractReference', labels.reference, fields.reference, 'reference')}
        <label className="block text-xs text-muted sm:col-span-2">
          {labels.paymentMethod}
          <select
            name="contractPaymentMethod"
            value={fields.paymentMethod}
            onChange={(event) => {
              const next = event.target.value;
              set({ paymentMethod: isPaymentMethod(next) ? next : '' });
            }}
            className={field}
          >
            <option value="">{labels.none}</option>
            {paymentMethods.map((method) => (
              <option key={method} value={method}>
                {labels.paymentMethods[method]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="contractAutoRenew"
          checked={fields.autoRenew}
          onChange={(event) => {
            set({ autoRenew: event.target.checked });
          }}
          className="size-4 accent-[var(--color-accent)]"
        />
        {labels.autoRenew}
      </label>
      {fields.highlights.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-muted">{labels.highlights}</p>
          <ul className="space-y-1.5">
            {fields.highlights.map((highlight, index) => (
              <li key={index} className="flex items-center gap-2">
                <span className="size-1.5 shrink-0 rounded-full bg-amber-500" />
                <input
                  name="contractHighlights"
                  value={highlight}
                  maxLength={240}
                  onChange={(event) => {
                    set({
                      highlights: fields.highlights.map((item, position) =>
                        position === index ? event.target.value : item,
                      ),
                    });
                  }}
                  className="w-full rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm outline-none focus:border-line focus:bg-surface"
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      {schedule.length > 0 && (
        <div>
          <p className="mb-1 text-xs text-muted">{labels.schedule}</p>
          <ol className="flex flex-wrap gap-2">
            {schedule.map((installment) => (
              <li
                key={installment.dueOn}
                className="rounded-xl bg-surface px-3 py-1.5 text-xs tabular-nums"
              >
                {formatDay(installment.dueOn)}
                {installment.amountCents === null
                  ? ''
                  : ` · ${formatAmount(installment.amountCents)}`}
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
