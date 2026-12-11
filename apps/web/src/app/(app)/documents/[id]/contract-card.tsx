import Link from 'next/link';
import { ContractIcon } from '../../../../components/contract-icon';
import { lastDayOf, upcomingInstallments, type Contract, type Home } from '@kotelo/home';
import { linkBills } from './link-actions';
import {
  billsTotal,
  inGroup,
  type Bill,
  type UnlinkedBill,
} from '../../../../features/house/bills';
import type { FamilyMember } from '../../../../features/documents/detail';
import type { Locale } from '../../../../i18n/i18n';
import type { requestTranslator } from '../../../../i18n/server';
import { formatDate, formatMoney } from '../../../../lib/format';

type Translate = Awaited<ReturnType<typeof requestTranslator>>['t'];

export function ContractCard({
  contract,
  homes,
  members,
  bills,
  proposals,
  locale,
  t,
}: {
  contract: Contract;
  homes: readonly Home[];
  members: readonly FamilyMember[];
  bills: readonly Bill[];
  proposals: readonly UnlinkedBill[];
  locale: Locale;
  t: Translate;
}) {
  const billList = inGroup('bill', bills);
  const home = homes.find((item) => item.id === contract.homeId);
  const person = members.find((item) => item.id === contract.memberId);
  const place =
    home === undefined
      ? person === undefined
        ? null
        : t('contract.ofPerson', { person: person.displayName })
      : t('contract.inHome', { home: home.name });
  const schedule = upcomingInstallments(
    {
      amountCents: contract.installmentCents,
      frequency: contract.frequency,
      nextDueOn: contract.nextDueOn,
      endsOn: lastDayOf(contract) ?? contract.endsOn,
    },
    6,
  );
  const period = [
    contract.startsOn === null
      ? null
      : t('contract.from', { date: formatDate(locale, contract.startsOn) }),
    contract.endsOn === null
      ? null
      : t('contract.until', { date: formatDate(locale, contract.endsOn) }),
  ]
    .filter((part) => part !== null)
    .join(' ');
  const terms = [
    contract.autoRenew ? t('contract.autoRenew') : t('contract.noAutoRenew'),
    contract.noticeDays === null ? null : t('contract.notice', { days: contract.noticeDays }),
    contract.paymentMethod === null ? null : t(`contract.paymentMethod.${contract.paymentMethod}`),
    contract.installments === null
      ? null
      : t('contract.installments', { count: contract.installments }),
  ].filter((term) => term !== null);

  return (
    <section
      className="animate-rise space-y-4 rounded-[var(--radius-card)] border border-line bg-surface p-5"
      style={{ '--i': 4 }}
    >
      <header className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent">
          <ContractIcon kind={contract.kind} className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs tracking-wide text-muted uppercase">{t('contract.title')}</p>
          <h2 className="font-semibold">
            {t(`contract.kind.${contract.kind}`)} · {contract.provider}
          </h2>
          {place !== null && <p className="text-sm text-muted">{place}</p>}
        </div>
      </header>

      {contract.terminatedOn !== null && (
        <p className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          {t('contract.terminated', { date: formatDate(locale, contract.terminatedOn) })}
          {contract.terminationDocumentId !== null && (
            <>
              {' '}
              <Link
                href={`/documents/${contract.terminationDocumentId}`}
                className="font-medium underline underline-offset-2"
              >
                {t('contract.terminationLetter')}
              </Link>
            </>
          )}
        </p>
      )}

      {contract.installmentCents !== null && contract.frequency !== null && (
        <p className="text-2xl font-semibold tabular-nums">
          {formatMoney(locale, contract.installmentCents)}{' '}
          <span className="text-sm font-normal text-muted">
            {t(`contract.frequency.${contract.frequency}`)}
          </span>
        </p>
      )}

      <dl className="space-y-1.5 text-sm">
        {contract.reference !== null && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t('contract.reference')}</dt>
            <dd className="text-right font-medium">{contract.reference}</dd>
          </div>
        )}
        {period !== '' && (
          <div className="flex justify-between gap-4">
            <dt className="text-muted">{t('contract.period')}</dt>
            <dd className="text-right font-medium">{period}</dd>
          </div>
        )}
      </dl>

      <ul className="flex flex-wrap gap-1.5">
        {terms.map((term) => (
          <li key={term} className="rounded-full bg-paper px-2.5 py-1 text-xs">
            {term}
          </li>
        ))}
      </ul>

      {schedule.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">
            {t('contract.schedule')}
          </h3>
          <ol className="divide-y divide-line rounded-2xl bg-paper/70 px-3">
            {schedule.map((installment, index) => (
              <li
                key={installment.dueOn}
                className="flex justify-between py-2 text-sm"
                style={{ opacity: 1 - index * 0.1 }}
              >
                <span>{formatDate(locale, installment.dueOn)}</span>
                <span className="font-medium tabular-nums">
                  {installment.amountCents === null
                    ? '—'
                    : formatMoney(locale, installment.amountCents)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {contract.highlights.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">
            {t('contract.highlights')}
          </h3>
          <ul className="space-y-1.5 text-sm">
            {contract.highlights.map((highlight) => (
              <li key={highlight} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500" />
                {highlight}
              </li>
            ))}
          </ul>
        </div>
      )}

      {inGroup('contract', bills).length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-medium tracking-wide text-muted uppercase">
            {t('contract.documents')}
          </h3>
          <ul className="divide-y divide-line rounded-2xl bg-paper/70 px-3">
            {inGroup('contract', bills).map((bill) => (
              <li key={bill.id}>
                <Link
                  href={`/documents/${bill.id}`}
                  className="flex items-center justify-between gap-3 py-2 text-sm hover:text-accent"
                >
                  <span className="min-w-0 truncate">{bill.title}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {formatDate(locale, bill.date)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <h3 className="mb-2 flex items-baseline justify-between text-xs font-medium tracking-wide text-muted uppercase">
          <span>{t('contract.bills')}</span>
          {billList.length > 0 && billsTotal(billList) > 0 && (
            <span className="font-normal normal-case tabular-nums">
              {t('contract.bills.total', { amount: formatMoney(locale, billsTotal(billList)) })}
            </span>
          )}
        </h3>
        {billList.length === 0 ? (
          <p className="text-sm text-muted">{t('contract.bills.none')}</p>
        ) : (
          <ul className="divide-y divide-line rounded-2xl bg-paper/70 px-3">
            {billList.map((bill) => (
              <li key={bill.id}>
                <Link
                  href={`/documents/${bill.id}`}
                  className="flex items-center justify-between gap-3 py-2 text-sm hover:text-accent"
                >
                  <span className="min-w-0">
                    <span className="block truncate">{bill.title}</span>
                    <span className="block text-xs text-muted">
                      {formatDate(locale, bill.date)}
                    </span>
                  </span>
                  {bill.amountCents !== null && (
                    <span className="font-medium tabular-nums">
                      {formatMoney(locale, bill.amountCents)}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {proposals.length > 0 && (
        <form action={linkBills} className="space-y-2 rounded-2xl bg-accent-soft/60 p-3">
          <input type="hidden" name="contractId" value={contract.id} />
          <p className="text-xs font-medium text-accent">{t('contract.bills.propose')}</p>
          <ul className="space-y-1.5">
            {proposals.map((bill) => (
              <li key={bill.id} className="flex items-center justify-between gap-3 text-sm">
                <input type="hidden" name="documentId" value={bill.id} disabled />
                <Link href={`/documents/${bill.id}`} className="min-w-0 truncate hover:underline">
                  {bill.title}
                  <span className="text-xs text-muted"> · {formatDate(locale, bill.date)}</span>
                </Link>
                <button
                  type="submit"
                  name="documentId"
                  value={bill.id}
                  className="shrink-0 rounded-full bg-surface px-3 py-1 text-xs font-medium transition hover:-translate-y-px"
                >
                  {t('contract.bills.link')}
                </button>
              </li>
            ))}
          </ul>
        </form>
      )}
    </section>
  );
}
