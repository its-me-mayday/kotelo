'use client';

import { contractTypes, workKinds } from '@kotelo/work';
import type { WorkFields, WorkLabels } from '../features/work/fields';

const field =
  'mt-1 w-full rounded-xl border border-line bg-paper/60 px-3 py-2 text-sm outline-none transition focus:border-accent focus:bg-surface focus:ring-4 focus:ring-accent/15';

export function WorkEditor({
  fields,
  onChange,
  labels,
}: {
  fields: WorkFields;
  onChange: (next: WorkFields) => void;
  labels: WorkLabels;
}) {
  const set = (change: Partial<WorkFields>) => {
    onChange({ ...fields, ...change });
  };
  const input = (
    name: string,
    label: string,
    key: keyof WorkFields,
    extra: { type?: string; inputMode?: 'decimal'; placeholder?: string; required?: boolean } = {},
  ) => (
    <label className="block text-xs text-muted">
      {label}
      <input
        name={name}
        type={extra.type ?? 'text'}
        inputMode={extra.inputMode}
        placeholder={extra.placeholder}
        required={extra.required}
        value={fields[key]}
        onChange={(event) => {
          set({ [key]: event.target.value });
        }}
        className={field}
      />
    </label>
  );
  const payslip = fields.kind === 'payslip';

  return (
    <div className="animate-rise grid gap-3 rounded-2xl bg-accent-soft/40 p-4 sm:grid-cols-2">
      <label className="block text-xs text-muted">
        {labels.kind}
        <select
          name="workKind"
          value={fields.kind}
          onChange={(event) => {
            set({ kind: event.target.value === 'payslip' ? 'payslip' : 'employment_contract' });
          }}
          className={field}
        >
          {workKinds.map((kind) => (
            <option key={kind} value={kind}>
              {labels.kinds[kind]}
            </option>
          ))}
        </select>
      </label>
      {input('workEmployer', labels.employer, 'employer', { required: true })}
      {payslip ? (
        <>
          {input('workPeriod', labels.period, 'period', { placeholder: '2026-11' })}
          <span />
          {input('workGross', labels.gross, 'gross', { inputMode: 'decimal' })}
          {input('workNet', labels.net, 'net', { inputMode: 'decimal' })}
        </>
      ) : (
        <>
          <label className="block text-xs text-muted">
            {labels.contractType}
            <select
              name="workContractType"
              value={fields.contractType}
              onChange={(event) => {
                set({ contractType: event.target.value });
              }}
              className={field}
            >
              <option value="">{labels.none}</option>
              {contractTypes.map((type) => (
                <option key={type} value={type}>
                  {labels.contractTypes[type]}
                </option>
              ))}
            </select>
          </label>
          {input('workRole', labels.role, 'role')}
          {input('workStartsOn', labels.startsOn, 'startsOn', { type: 'date' })}
          {input('workEndsOn', labels.endsOn, 'endsOn', { type: 'date' })}
        </>
      )}
    </div>
  );
}
