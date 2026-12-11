import Link from 'next/link';
import { mapLink } from '../../../features/places/places';
import {
  loadContracts,
  loadHomes,
  loadMembers,
  loadRelations,
  loadViewer,
} from '../../../adapters/supabase/readers';
import { ContractIcon } from '../../../components/contract-icon';
import { PlusIcon } from '../../../components/icons';
import { Oiva } from '../../../components/oiva';
import { kinshipLabels } from '../../../features/family/labels';
import { canContribute } from '../../../features/documents/detail';
import { buildHousehold, monthlyCents, type Contract, type HouseView } from '@kotelo/home';
import { appTimeZone, requestLocale, requestTranslator } from '../../../i18n/server';
import type { Locale } from '../../../i18n/i18n';
import { formatDate, formatMoney, isoDateIn } from '../../../lib/format';
import { AddHomeForm } from './add-home-form';

type Translate = Awaited<ReturnType<typeof requestTranslator>>['t'];

const statusOf = (contract: Contract, locale: Locale, t: Translate): string | null => {
  if (contract.terminatedOn !== null) {
    return t('house.until', { date: formatDate(locale, contract.terminatedOn) });
  }
  return contract.nextDueOn === null
    ? null
    : t('house.next', { date: formatDate(locale, contract.nextDueOn) });
};

function DebitChip({ contract, t }: { contract: Contract; t: Translate }) {
  return contract.paymentMethod === 'direct_debit' && contract.terminatedOn === null ? (
    <span className="ml-1.5 rounded-full bg-surface px-1.5 py-px align-middle text-[10px] font-medium tracking-wide text-accent uppercase">
      {t('house.autoPay')}
    </span>
  ) : null;
}

function ContractLine({
  contract,
  locale,
  t,
}: {
  contract: Contract;
  locale: Locale;
  t: Translate;
}) {
  const monthly = monthlyCents(contract.installmentCents, contract.frequency);
  return (
    <Link
      href={`/documents/${contract.documentId}`}
      className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-paper"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
        <ContractIcon kind={contract.kind} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {t(`contract.kind.${contract.kind}`)} · {contract.provider}
          <DebitChip contract={contract} t={t} />
        </span>
        <span
          className={`block truncate text-xs ${contract.terminatedOn === null ? 'text-muted' : 'text-warn'}`}
        >
          {statusOf(contract, locale, t) ?? contract.documentTitle}
        </span>
      </span>
      {monthly > 0 && (
        <span className="text-sm font-medium tabular-nums">
          {t('house.monthly', { amount: formatMoney(locale, monthly) })}
        </span>
      )}
    </Link>
  );
}

function House({
  view,
  locale,
  t,
  index,
}: {
  view: HouseView;
  locale: Locale;
  t: Translate;
  index: number;
}) {
  return (
    <section className="animate-rise" style={{ '--i': index + 2 }}>
      <div className="relative mx-auto -mb-px h-16 w-[92%]" aria-hidden="true">
        <svg viewBox="0 0 400 64" preserveAspectRatio="none" className="size-full">
          <path
            d="M8 64 200 6l192 58"
            className="fill-surface stroke-line"
            strokeWidth="1.5"
            vectorEffect="non-scaling-stroke"
          />
          <rect x="300" y="14" width="22" height="30" className="fill-surface stroke-line" />
        </svg>
      </div>
      <div className="rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-[0_20px_50px_-30px_rgb(0_0_0/0.35)] sm:p-6">
        <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              {view.home.name}
              {view.home.isPrimary && (
                <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 align-middle text-xs font-medium text-accent">
                  {t('house.primary')}
                </span>
              )}
            </h2>
            {view.home.address !== null && (
              <p className="text-sm text-muted">
                {view.home.address}
                {view.home.place !== undefined && (
                  <>
                    {' · '}
                    <a
                      href={mapLink(view.home.place.latitude, view.home.place.longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-line underline-offset-2 hover:text-ink"
                    >
                      {t('house.map')}
                    </a>
                  </>
                )}
              </p>
            )}
          </div>
          {view.monthlyCents > 0 && (
            <p className="text-lg font-semibold tabular-nums">
              {t('house.monthly', { amount: formatMoney(locale, view.monthlyCents) })}
            </p>
          )}
        </header>
        {view.slots.length === 0 && view.others.length === 0 && (
          <Link
            href="/documents/new"
            className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-line p-4 text-sm text-muted transition hover:border-accent/50 hover:text-ink"
          >
            <PlusIcon className="size-5" />
            {t('house.noContracts')}
          </Link>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {view.slots.map(({ slot, contracts }, slotIndex) => {
            const first = contracts[0];
            if (first === undefined) {
              return null;
            }
            const monthly = contracts.reduce(
              (total, contract) =>
                total + monthlyCents(contract.installmentCents, contract.frequency),
              0,
            );
            return (
              <Link
                key={slot}
                href={`/documents/${first.documentId}`}
                className="animate-rise flex min-h-32 flex-col justify-between rounded-2xl bg-accent-soft/60 p-3.5 transition hover:-translate-y-0.5 hover:bg-accent-soft"
                style={{ '--i': slotIndex + 3 }}
              >
                <span className="flex items-center justify-between">
                  <ContractIcon kind={slot} className="size-6 text-accent" />
                  {monthly > 0 && (
                    <span className="text-xs font-medium tabular-nums">
                      {t('house.monthly', { amount: formatMoney(locale, monthly) })}
                    </span>
                  )}
                </span>
                <span>
                  <span className="block text-sm font-medium">
                    {t(`house.slot.${slot}`)}
                    <DebitChip contract={first} t={t} />
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {contracts.map((contract) => contract.provider).join(', ')}
                  </span>
                  {statusOf(first, locale, t) !== null && (
                    <span
                      className={`block text-xs ${first.terminatedOn === null ? 'text-muted' : 'text-warn'}`}
                    >
                      {statusOf(first, locale, t)}
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
        {view.others.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-1 px-3 text-xs font-medium tracking-wide text-muted uppercase">
              {t('house.others')}
            </h3>
            {view.others.map((contract) => (
              <ContractLine key={contract.id} contract={contract} locale={locale} t={t} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default async function HousePage() {
  const [viewer, homes, contracts, members, relations, { t }, locale] = await Promise.all([
    loadViewer(),
    loadHomes(),
    loadContracts(),
    loadMembers(),
    loadRelations(),
    requestTranslator(),
    requestLocale(),
  ]);
  const household = buildHousehold(homes, contracts, members, isoDateIn(new Date(), appTimeZone()));
  const membership = viewer?.membership ?? null;
  const contributor = membership !== null && canContribute(membership);
  const kinships = kinshipLabels(
    membership?.memberId ?? '',
    members.map((member) => member.id),
    relations,
    t,
  );

  return (
    <main className="space-y-10 pt-6">
      <div
        className="animate-rise flex flex-wrap items-end justify-between gap-4"
        style={{ '--i': 1 }}
      >
        <div>
          <h1 className="font-display text-3xl font-normal sm:text-4xl">{t('house.title')}</h1>
          <p className="mt-1 text-muted">{t('house.subtitle')}</p>
        </div>
        {household.monthlyCents > 0 && (
          <p className="rounded-full bg-accent-soft px-4 py-2 text-sm font-medium text-accent tabular-nums">
            {t('house.familyMonthly', { amount: formatMoney(locale, household.monthlyCents) })}
          </p>
        )}
      </div>

      {household.houses.length === 0 && (
        <div className="animate-rise flex items-center gap-4 rounded-[var(--radius-card)] bg-surface p-6 text-muted">
          <Oiva round className="oiva-wave size-12 shrink-0" />
          <p>{t('house.empty')}</p>
        </div>
      )}

      {household.houses.map((view, index) => (
        <House key={view.home.id} view={view} locale={locale} t={t} index={index} />
      ))}

      {household.people.length > 0 && (
        <section className="animate-rise space-y-4" style={{ '--i': household.houses.length + 3 }}>
          <h2 className="text-xl font-semibold tracking-tight">{t('house.people')}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {household.people.map((person) => (
              <article
                key={person.memberId}
                className="rounded-[var(--radius-card)] border border-line bg-surface p-4"
              >
                <header className="mb-2 flex items-center justify-between px-3">
                  <span className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent">
                      {person.name.charAt(0)}
                    </span>
                    <span className="font-medium">{person.name}</span>
                    {(kinships[person.memberId] ?? '') !== '' && (
                      <span className="rounded-full bg-paper px-2 py-0.5 text-xs text-accent">
                        {kinships[person.memberId]}
                      </span>
                    )}
                  </span>
                  {person.monthlyCents > 0 && (
                    <span className="text-sm font-semibold tabular-nums">
                      {t('house.monthly', { amount: formatMoney(locale, person.monthlyCents) })}
                    </span>
                  )}
                </header>
                {person.contracts.map((contract) => (
                  <ContractLine key={contract.id} contract={contract} locale={locale} t={t} />
                ))}
              </article>
            ))}
          </div>
        </section>
      )}

      {household.ended.length > 0 && (
        <details className="rounded-[var(--radius-card)] border border-line bg-surface p-4">
          <summary className="cursor-pointer px-3 text-sm font-medium text-muted">
            {t('house.ended')} · {household.ended.length}
          </summary>
          <div className="mt-2">
            {household.ended.map((contract) => (
              <ContractLine key={contract.id} contract={contract} locale={locale} t={t} />
            ))}
          </div>
        </details>
      )}

      {contributor && (
        <details
          className="group animate-rise rounded-[var(--radius-card)] border border-dashed border-line p-4 open:border-solid open:bg-surface"
          open={household.houses.length === 0}
        >
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
            <PlusIcon className="size-4" />
            {t('house.add')}
          </summary>
          <AddHomeForm
            labels={{
              name: t('house.add.name'),
              namePlaceholder: t('house.add.namePlaceholder'),
              address: t('house.add.address'),
              addressHint: t('house.add.addressHint'),
              addressSearching: t('house.add.addressSearching'),
              addressNone: t('house.add.addressNone'),
              submit: t('house.add.submit'),
              problems: {
                required: t('house.problem.required'),
                tooLong: t('house.problem.tooLong'),
                unverified: t('house.problem.unverified'),
              },
              failures: {
                forbidden: t('house.failure.forbidden'),
                database: t('house.failure.database'),
              },
            }}
          />
        </details>
      )}
    </main>
  );
}
