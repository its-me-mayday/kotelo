import Link from 'next/link';
import { loadDocuments } from '../../../adapters/supabase/readers';
import { countByVisibility, visibilities } from '../../../features/documents/filter';
import { categoryGroups } from '../../../features/today/labels';
import { requestTranslator } from '../../../i18n/server';
import { formatDate } from '../../../lib/format';
import { PlusIcon, UploadIcon } from '../../../components/icons';
import { DocumentsView } from './documents-view';

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale, t }, documents, params] = await Promise.all([
    requestTranslator(),
    loadDocuments(),
    searchParams,
  ]);
  const query = typeof params.q === 'string' ? params.q : '';

  return (
    <main className="space-y-8 pt-6">
      <div className="animate-rise flex items-center justify-between gap-4" style={{ '--i': 1 }}>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {t('documents.title')}
        </h1>
        <div className="flex items-center gap-2">
          <Link
            href="/documents/import"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-medium transition hover:-translate-y-px hover:border-ink/30"
          >
            <UploadIcon className="size-4" />
            {t('documents.import')}
          </Link>
          <Link
            href="/documents/new"
            className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-medium text-paper shadow-[0_10px_24px_-12px_rgb(47_107_95/0.9)] transition hover:-translate-y-px hover:brightness-110"
          >
            <PlusIcon className="size-4" />
            {t('documents.new')}
          </Link>
        </div>
      </div>
      <DocumentsView
        key={query}
        documents={documents.map((document) => ({
          ...document,
          expiresLabel:
            document.expiresOn === null
              ? null
              : t('documents.expires', { date: formatDate(locale, document.expiresOn) }),
        }))}
        counts={countByVisibility(documents)}
        initialQuery={query}
        labels={{
          search: t('documents.search'),
          empty: t('documents.empty'),
          sensitive: t('documents.sensitive'),
          filters: Object.fromEntries(
            (['all', ...visibilities] as const).map((key) => [key, t(`documents.filter.${key}`)]),
          ) as Record<'all' | (typeof visibilities)[number], string>,
          categories: Object.fromEntries(
            categoryGroups.map((group) => [group, t(`category.${group}`)]),
          ) as Record<(typeof categoryGroups)[number], string>,
        }}
      />
    </main>
  );
}
