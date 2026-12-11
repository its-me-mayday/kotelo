import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  fileLinks,
  loadBills,
  loadUnlinkedBills,
  loadContracts,
  loadDocument,
  loadFacts,
  loadHomes,
  loadMembers,
  loadViewer,
} from '../../../../adapters/supabase/readers';
import { billsOf, proposeLinks } from '../../../../features/house/bills';
import { ContractCard } from './contract-card';
import {
  CategoryIcon,
  ChevronLeftIcon,
  DownloadIcon,
  ExternalIcon,
  FileIcon,
  LockIcon,
} from '../../../../components/icons';
import { currentFacts } from '../../../../features/knowledge/facts';
import { factLabel, factValidity, factValue } from '../../../../features/knowledge/present';
import { canEditDocument, formatBytes, previewKind } from '../../../../features/documents/detail';
import { categoryGroup } from '../../../../features/today/labels';
import { requestTranslator } from '../../../../i18n/server';
import { formatDate } from '../../../../lib/format';
import { DeleteButton } from './delete-button';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const visibilityTone = {
  family: 'bg-accent-soft text-accent',
  personal: 'bg-[#ece8f6] text-[#5b4b8a] dark:bg-[#2a2536] dark:text-[#b9a8ec]',
  private: 'bg-paper text-muted',
  shared: 'bg-[#f6efdc] text-[#8a6a1e] dark:bg-[#342c19] dark:text-[#e2c477]',
} as const;

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!uuid.test(id)) {
    notFound();
  }
  const [document, viewer, { locale, t }, contracts, homes, members, allFacts] = await Promise.all([
    loadDocument(id),
    loadViewer(),
    requestTranslator(),
    loadContracts(id),
    loadHomes(),
    loadMembers(),
    loadFacts(),
  ]);
  if (document === null) {
    notFound();
  }
  const [bills, unlinked, everyContract] = await Promise.all([
    loadBills(contracts.map((contract) => contract.id)),
    loadUnlinkedBills(),
    loadContracts(),
  ]);
  const proposed = proposeLinks(everyContract, unlinked);
  const links =
    document.file === null ? null : await fileLinks(document.file.path, document.file.name);
  const kind = document.file === null ? 'none' : previewKind(document.file.type);
  const membership = viewer?.membership ?? null;
  const editable = membership !== null && canEditDocument(document, membership);
  const group = categoryGroup(document.category);
  const read = currentFacts(allFacts.filter((fact) => fact.documentId === document.id));

  const facts = [
    { label: t('document.subject'), value: document.subjectName },
    { label: t('document.owner'), value: document.ownerName },
    {
      label: t('document.issued'),
      value: document.issuedOn === null ? null : formatDate(locale, document.issuedOn),
    },
    {
      label: t('document.expiresOn'),
      value: document.expiresOn === null ? null : formatDate(locale, document.expiresOn),
    },
    { label: t('document.added'), value: formatDate(locale, document.createdAt.slice(0, 10)) },
    {
      label: t('document.sharedWith'),
      value: document.sharedWith.length === 0 ? null : document.sharedWith.join(', '),
    },
  ].filter((fact) => fact.value !== null && fact.value !== '');

  return (
    <main className="space-y-8 pt-6">
      <Link
        href="/documents"
        className="animate-fade inline-flex items-center gap-1 text-sm text-muted transition hover:text-ink"
      >
        <ChevronLeftIcon className="size-4" />
        {t('document.back')}
      </Link>

      <header className="animate-rise flex flex-wrap items-start gap-4" style={{ '--i': 1 }}>
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
          <CategoryIcon group={group} className="size-7" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-normal sm:text-3xl">{document.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted">{t(`category.${group}`)}</span>
            <span
              className={`rounded-full px-2.5 py-1 font-medium ${visibilityTone[document.visibility]}`}
            >
              {t(`documents.filter.${document.visibility}`)}
            </span>
            {document.sensitive && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warn-soft px-2.5 py-1 font-medium text-warn">
                <LockIcon className="size-3.5" />
                {t('documents.sensitive')}
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section
          className="animate-rise overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface"
          style={{ '--i': 2 }}
        >
          {links === null || kind === 'none' ? (
            <div className="grid min-h-80 place-items-center p-10 text-center text-sm text-muted">
              <div>
                <FileIcon className="mx-auto mb-3 size-10" />
                {document.file === null ? t('document.noFile') : t('document.noPreview')}
              </div>
            </div>
          ) : kind === 'image' ? (
            <img
              src={links.view}
              alt={document.title}
              className="max-h-[70vh] w-full bg-paper object-contain"
            />
          ) : (
            <iframe src={links.view} title={document.title} className="h-[70vh] w-full bg-paper" />
          )}
        </section>

        <aside className="space-y-4">
          <dl
            className="animate-rise divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface px-5"
            style={{ '--i': 3 }}
          >
            {facts.map((fact) => (
              <div key={fact.label} className="flex justify-between gap-4 py-3 text-sm">
                <dt className="text-muted">{fact.label}</dt>
                <dd className="text-right font-medium">{fact.value}</dd>
              </div>
            ))}
            {document.file !== null && (
              <div className="flex justify-between gap-4 py-3 text-sm">
                <dt className="text-muted">{document.file.name}</dt>
                <dd className="text-right font-medium">{formatBytes(document.file.size)}</dd>
              </div>
            )}
          </dl>

          {contracts.map((contract) => (
            <ContractCard
              key={contract.id}
              contract={contract}
              homes={homes}
              members={members}
              bills={billsOf(contract.id, bills)}
              proposals={proposed
                .filter((item) => item.contractId === contract.id)
                .map((item) => item.bill)}
              locale={locale}
              t={t}
            />
          ))}

          {read.length > 0 && (
            <section className="animate-rise" style={{ '--i': 3 }}>
              <h2 className="text-xs font-medium tracking-wide text-muted uppercase">
                {t('document.read')}
              </h2>
              <p className="mb-2 text-xs text-muted">{t('document.read.hint')}</p>
              <dl className="divide-y divide-line">
                {read.map((fact) => (
                  <div key={fact.id} className="flex justify-between gap-4 py-2.5 text-sm">
                    <dt className="text-muted">{factLabel(t, fact.kind)}</dt>
                    <dd className="text-right">
                      <span className="font-medium">{factValue(t, locale, fact)}</span>
                      <span className="block text-xs text-muted">
                        {[t(`work.status.${fact.status}`), factValidity(locale, fact)]
                          .filter((part) => part !== null)
                          .join(' · ')}
                      </span>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {links !== null && (
            <div className="animate-rise flex gap-2" style={{ '--i': 4 }}>
              <a
                href={links.view}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-line bg-surface py-3 text-sm font-medium transition hover:-translate-y-px hover:border-ink/30"
              >
                <ExternalIcon className="size-4" />
                {t('document.open')}
              </a>
              <a
                href={links.download}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-accent py-3 text-sm font-medium text-paper transition hover:-translate-y-px hover:brightness-110"
              >
                <DownloadIcon className="size-4" />
                {t('document.download')}
              </a>
            </div>
          )}

          {editable && (
            <div className="animate-rise" style={{ '--i': 5 }}>
              <DeleteButton
                id={document.id}
                labels={{
                  delete: t('document.delete'),
                  question: t('document.deleteQuestion'),
                  confirm: t('document.confirmDelete'),
                  keep: t('document.keep'),
                  failures: {
                    forbidden: t('failure.forbidden'),
                    database: t('failure.database'),
                    storage: t('failure.storage'),
                    missing: t('failure.missing'),
                  },
                }}
              />
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
