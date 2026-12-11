import { redirect } from 'next/navigation';
import { loadHomes, loadMembers, loadViewer } from '../../../../adapters/supabase/readers';
import { contractEditorLabels } from '../../../../features/house/contract-labels';
import { canContribute } from '../../../../features/documents/detail';
import { visibilities } from '../../../../features/documents/filter';
import { categoryGroups } from '../../../../features/today/labels';
import { requestLocale, requestTranslator } from '../../../../i18n/server';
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
  const [viewer, members, homes, { t }, locale] = await Promise.all([
    loadViewer(),
    loadMembers(),
    loadHomes(),
    requestTranslator(),
    requestLocale(),
  ]);
  const membership = viewer?.membership ?? null;
  if (membership === null || !canContribute(membership)) {
    redirect('/documents');
  }

  return (
    <main className="pt-6">
      <div className="animate-rise mb-8" style={{ '--i': 1 }}>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t('upload.title')}</h1>
        <p className="mt-1 text-muted">{t('upload.subtitle')}</p>
      </div>
      <UploadForm
        viewerId={membership.memberId}
        members={members}
        homes={homes}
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
          contract: {
            ...contractEditorLabels(t),
            toggle: t('contract.form.toggle'),
            hint: t('contract.form.hint'),
            invalid: t('contract.form.invalid'),
          },
          failures: Object.fromEntries(
            failures.map((failure) => [failure, t(`failure.${failure}`)]),
          ) as Record<(typeof failures)[number], string>,
        }}
      />
    </main>
  );
}
