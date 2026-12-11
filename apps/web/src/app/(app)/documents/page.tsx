import { loadDocuments } from '../../../adapters/supabase/readers';
import { countByVisibility, visibilities } from '../../../features/documents/filter';
import { categoryGroups } from '../../../features/today/labels';
import { requestTranslator } from '../../../i18n/server';
import { formatDate } from '../../../lib/format';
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
      <h1
        className="animate-rise text-3xl font-semibold tracking-tight sm:text-4xl"
        style={{ '--i': 1 }}
      >
        {t('documents.title')}
      </h1>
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
