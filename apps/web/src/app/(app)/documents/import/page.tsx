import { redirect } from 'next/navigation';
import {
  loadContracts,
  loadHomes,
  loadMembers,
  loadViewer,
} from '../../../../adapters/supabase/readers';
import { canContribute } from '../../../../features/documents/detail';
import { contractKindLabels } from '../../../../features/house/contract-labels';
import { isActive } from '@kotelo/home';
import { driveConfig } from '../../../../features/importing/drive';
import { appTimeZone, requestLocale, requestTranslator } from '../../../../i18n/server';
import { isoDateIn } from '../../../../lib/format';
import { ImportBoard } from './import-board';

export default async function ImportPage() {
  const [viewer, members, homes, contracts, { t }, locale] = await Promise.all([
    loadViewer(),
    loadMembers(),
    loadHomes(),
    loadContracts(),
    requestTranslator(),
    requestLocale(),
  ]);
  const membership = viewer?.membership ?? null;
  if (membership === null || !canContribute(membership)) {
    redirect('/documents');
  }

  const today = isoDateIn(new Date(), appTimeZone());

  return (
    <main className="pt-6 pb-10">
      <div className="animate-rise mb-8" style={{ '--i': 1 }}>
        <h1 className="font-display text-3xl font-normal sm:text-4xl">{t('import.title')}</h1>
        <p className="mt-1 text-muted">{t('import.subtitle')}</p>
      </div>
      <ImportBoard
        members={members}
        homes={homes}
        contracts={contracts.filter((contract) => isActive(contract, today))}
        today={today}
        viewerId={membership.memberId}
        drive={driveConfig({
          NEXT_PUBLIC_GOOGLE_CLIENT_ID: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
          NEXT_PUBLIC_GOOGLE_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_API_KEY,
        })}
        locale={locale}
        labels={{
          computer: t('import.computer'),
          computerHint: t('import.computer.hint'),
          drive: t('import.drive'),
          driveHint: t('import.drive.hint'),
          driveOff: t('import.drive.off'),
          driveFailed: t('import.drive.failed'),
          consent: t('import.consent'),
          consentHint: t('import.consent.hint'),
          empty: t('import.empty'),
          reading: t('import.status.reading'),
          waiting: t('import.status.waiting'),
          ready: t('import.status.ready'),
          saved: t('import.status.saved'),
          open: t('import.open'),
          remove: t('import.remove'),
          title: t('upload.field.title'),
          category: t('upload.field.category'),
          choose: t('import.choose'),
          subject: t('upload.field.subject'),
          subjectNone: t('upload.subject.none'),
          visibility: t('upload.field.visibility'),
          sensitive: t('upload.field.sensitive'),
          expiresOn: t('upload.field.expiresOn'),
          deadline: t('import.deadline'),
          contract: t('import.contract'),
          terminate: t('import.terminate'),
          kinds: contractKindLabels(t),
          importAll: t('import.all'),
          importing: t('import.importing'),
          progress: t('import.progress'),
          done: t('import.done'),
          categories: {
            bill: t('category.bill'),
            vehicle: t('category.vehicle'),
            identity: t('category.identity'),
            health: t('category.health'),
            home: t('category.home'),
            contract: t('category.contract'),
            work: t('category.work'),
            note: t('category.note'),
            other: t('category.other'),
          },
          visibilities: {
            family: t('upload.visibility.family'),
            personal: t('upload.visibility.personal'),
            private: t('upload.visibility.private'),
          },
          problems: {
            required: t('upload.error.required'),
            tooLarge: t('upload.error.tooLarge'),
            unsupported: t('upload.error.unsupported'),
            tooLong: t('upload.error.tooLong'),
            invalid: t('upload.error.invalid'),
            notFamilyWide: t('upload.error.notFamilyWide'),
            beforeIssue: t('upload.error.beforeIssue'),
          },
          failures: {
            forbidden: t('failure.forbidden'),
            database: t('failure.database'),
            storage: t('failure.storage'),
            missing: t('failure.missing'),
          },
          readingFailures: {
            unsupported: t('oiva.failure.unsupported'),
            tooLarge: t('oiva.failure.tooLarge'),
            unavailable: t('oiva.failure.unavailable'),
            declined: t('oiva.failure.declined'),
            failed: t('oiva.failure.failed'),
            forbidden: t('oiva.failure.forbidden'),
          },
        }}
      />
    </main>
  );
}
