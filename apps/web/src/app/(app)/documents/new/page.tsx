import { redirect } from 'next/navigation';
import {
  loadContracts,
  loadHomes,
  loadMembers,
  loadRelations,
  loadViewer,
} from '../../../../adapters/supabase/readers';
import { kinshipLabels } from '../../../../features/family/labels';
import { isActive } from '@kotelo/home';
import { isoDateIn } from '../../../../lib/format';
import { contractEditorLabels } from '../../../../features/house/contract-labels';
import { canContribute } from '../../../../features/documents/detail';
import { visibilities } from '../../../../features/documents/filter';
import { categoryGroups } from '../../../../features/today/labels';
import { appTimeZone, requestLocale, requestTranslator } from '../../../../i18n/server';
import { UploadForm } from './upload-form';

const problems = [
  'required',
  'tooLarge',
  'unsupported',
  'tooLong',
  'invalid',
  'notFamilyWide',
  'beforeIssue',
] as const;

const failures = ['forbidden', 'database', 'storage', 'missing'] as const;

export default async function NewDocumentPage() {
  const [viewer, members, relations, homes, contracts, { t }, locale] = await Promise.all([
    loadViewer(),
    loadMembers(),
    loadRelations(),
    loadHomes(),
    loadContracts(),
    requestTranslator(),
    requestLocale(),
  ]);
  const today = isoDateIn(new Date(), appTimeZone());
  const membership = viewer?.membership ?? null;
  if (membership === null || !canContribute(membership)) {
    redirect('/documents');
  }

  return (
    <main className="pt-6">
      <div className="animate-rise mb-8" style={{ '--i': 1 }}>
        <h1 className="font-display text-3xl font-normal sm:text-4xl">{t('upload.title')}</h1>
        <p className="mt-1 text-muted">{t('upload.subtitle')}</p>
      </div>
      <UploadForm
        viewerId={membership.memberId}
        members={members}
        kinships={kinshipLabels(
          membership.memberId,
          members.map((member) => member.id),
          relations,
          t,
        )}
        homes={homes}
        contracts={contracts.filter((contract) => isActive(contract, today))}
        today={today}
        locale={locale}
        labels={{
          drop: t('upload.drop'),
          choose: t('upload.choose'),
          dropActive: t('upload.dropActive'),
          types: t('upload.types'),
          change: t('upload.change'),
          title: t('upload.field.title'),
          category: t('upload.field.category'),
          subject: t('upload.field.subject'),
          subjectNone: t('upload.subject.none'),
          visibility: t('upload.field.visibility'),
          sharedWith: t('upload.field.sharedWith'),
          sharedWithNobody: t('upload.sharedWith.nobody'),
          sensitive: t('upload.field.sensitive'),
          sensitiveHint: t('upload.sensitive.hint'),
          issuedOn: t('upload.field.issuedOn'),
          expiresOn: t('upload.field.expiresOn'),
          optional: t('upload.optional'),
          submit: t('upload.submit'),
          pending: t('upload.pending'),
          cancel: t('upload.cancel'),
          mascot: t('assistant.name'),
          categories: Object.fromEntries(
            categoryGroups.map((group) => [group, t(`category.${group}`)]),
          ) as Record<(typeof categoryGroups)[number], string>,
          visibilities: Object.fromEntries(
            visibilities.map((key) => [
              key,
              { name: t(`upload.visibility.${key}`), hint: t(`upload.visibility.${key}.hint`) },
            ]),
          ) as Record<(typeof visibilities)[number], { name: string; hint: string }>,
          problems: Object.fromEntries(
            problems.map((problem) => [problem, t(`upload.error.${problem}`)]),
          ) as Record<(typeof problems)[number], string>,
          oiva: {
            cta: t('oiva.cta'),
            note: t('oiva.note'),
            reading: t('oiva.reading'),
            again: t('oiva.again'),
            done: {
              high: t('oiva.done.high'),
              medium: t('oiva.done.medium'),
              low: t('oiva.done.low'),
            },
            failures: {
              unsupported: t('oiva.failure.unsupported'),
              tooLarge: t('oiva.failure.tooLarge'),
              unavailable: t('oiva.failure.unavailable'),
              declined: t('oiva.failure.declined'),
              failed: t('oiva.failure.failed'),
              forbidden: t('oiva.failure.forbidden'),
            },
          },
          deadline: {
            toggle: t('deadline.toggle'),
            hint: t('deadline.hint'),
            title: t('deadline.title'),
            dueOn: t('deadline.dueOn'),
            amount: t('deadline.amount'),
            recurrence: t('deadline.recurrence'),
            recurrences: {
              none: t('deadline.recurrence.none'),
              monthly: t('today.recurrence.monthly'),
              bimonthly: t('today.recurrence.bimonthly'),
              quarterly: t('today.recurrence.quarterly'),
              semiannual: t('today.recurrence.semiannual'),
              yearly: t('today.recurrence.yearly'),
            },
            autoPay: t('deadline.autoPay'),
          },
          work: {
            toggle: t('work.form.toggle'),
            hint: t('work.form.hint'),
            invalid: t('work.form.invalid'),
            kind: t('work.form.kind'),
            kinds: {
              payslip: t('work.kind.payslip'),
              employment_contract: t('work.kind.employment_contract'),
            },
            employer: t('work.form.employer'),
            period: t('work.form.period'),
            gross: t('work.form.gross'),
            net: t('work.form.net'),
            contractType: t('work.form.contractType'),
            contractTypes: {
              permanent: t('work.type.permanent'),
              fixed_term: t('work.type.fixed_term'),
              apprenticeship: t('work.type.apprenticeship'),
              other: t('work.type.other'),
            },
            none: t('work.form.none'),
            role: t('work.form.role'),
            startsOn: t('work.form.startsOn'),
            endsOn: t('work.form.endsOn'),
          },
          contract: {
            ...contractEditorLabels(t),
            toggle: t('contract.form.toggle'),
            hint: t('contract.form.hint'),
            invalid: t('contract.form.invalid'),
            terminate: t('contract.form.terminate'),
            terminateHint: t('contract.form.terminateHint'),
            terminateWhich: t('contract.form.terminateWhich'),
            terminateOn: t('contract.form.terminateOn'),
            noMatch: t('contract.form.noMatch'),
          },
          failures: Object.fromEntries(
            failures.map((failure) => [failure, t(`failure.${failure}`)]),
          ) as Record<(typeof failures)[number], string>,
        }}
      />
    </main>
  );
}
