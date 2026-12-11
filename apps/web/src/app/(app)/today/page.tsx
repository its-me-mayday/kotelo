import { loadDeadlines, loadViewer } from '../../../adapters/supabase/readers';
import { CalendarIcon, FileIcon } from '../../../components/icons';
import { relativeDays } from '../../../features/today/labels';
import {
  groupDeadlines,
  nextDeadline,
  type ScheduledDeadline,
} from '../../../features/today/schedule';
import type { Locale, Translate } from '../../../i18n/i18n';
import { appTimeZone, requestTranslator } from '../../../i18n/server';
import { formatDate, formatLongDate, formatMoney, isoDateIn } from '../../../lib/format';

const dayAndMonth = (locale: Locale, isoDate: string) => {
  const date = new Date(`${isoDate}T12:00:00Z`);
  return {
    day: new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone: 'UTC' }).format(date),
    month: new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' })
      .format(date)
      .replace('.', ''),
  };
};

const recurrenceLabel = (t: Translate, deadline: ScheduledDeadline): string | null =>
  deadline.recurrence === 'none' ? null : t(`today.recurrence.${deadline.recurrence}`);

function NextCard({
  deadline,
  locale,
  t,
}: {
  deadline: ScheduledDeadline;
  locale: Locale;
  t: Translate;
}) {
  const late = deadline.days < 0;
  return (
    <section
      className={`animate-rise relative overflow-hidden rounded-[var(--radius-card)] p-7 sm:p-8 ${
        late ? 'bg-warn-soft' : 'bg-accent-soft'
      }`}
      style={{ '--i': 2 }}
    >
      <div
        className={`absolute -top-16 -right-16 size-56 rounded-full opacity-40 blur-3xl ${late ? 'bg-warn' : 'bg-accent'}`}
      />
      <p
        className={`relative text-xs font-medium tracking-wide uppercase ${late ? 'text-warn' : 'text-accent'}`}
      >
        {t('today.next')}
      </p>
      <h2 className="relative mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">
        {deadline.title}
      </h2>
      <div className="relative mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p
            className={`text-4xl font-semibold tracking-tight sm:text-5xl ${late ? 'text-warn' : 'text-accent'}`}
          >
            {relativeDays(t, deadline.days)}
          </p>
          <p className="mt-1 text-sm text-muted">{formatDate(locale, deadline.dueOn)}</p>
        </div>
        {deadline.amountCents !== null && (
          <p className="text-xl font-medium tabular-nums">
            {formatMoney(locale, deadline.amountCents)}
          </p>
        )}
      </div>
      {deadline.documentTitle !== null && (
        <p className="relative mt-5 inline-flex items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1 text-xs text-muted">
          <FileIcon className="size-3.5" />
          {t('today.linked', { title: deadline.documentTitle })}
        </p>
      )}
    </section>
  );
}

function DeadlineRow({
  deadline,
  locale,
  t,
  index,
}: {
  deadline: ScheduledDeadline;
  locale: Locale;
  t: Translate;
  index: number;
}) {
  const { day, month } = dayAndMonth(locale, deadline.dueOn);
  const late = deadline.days < 0;
  const recurrence = recurrenceLabel(t, deadline);
  const details = [deadline.documentTitle, recurrence, deadline.autoPay ? t('today.autoPay') : null]
    .filter((value) => value !== null)
    .join(' · ');
  return (
    <li
      id={deadline.id}
      className="animate-rise flex scroll-mt-28 items-center gap-4 rounded-2xl border border-line bg-surface px-4 py-3.5 transition target:ring-2 target:ring-accent hover:-translate-y-px hover:shadow-sm"
      style={{ '--i': index + 3 }}
    >
      <div
        className={`grid w-12 shrink-0 place-items-center rounded-xl py-1.5 leading-none ${
          late ? 'bg-warn-soft text-warn' : 'bg-paper'
        }`}
      >
        <span className="text-lg font-semibold">{day}</span>
        <span className="mt-0.5 text-[10px] tracking-wide uppercase">{month}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">{deadline.title}</p>
        {details !== '' && <p className="truncate text-xs text-muted">{details}</p>}
      </div>
      <div className="text-right">
        {deadline.amountCents !== null && (
          <p className="text-sm font-medium tabular-nums">
            {formatMoney(locale, deadline.amountCents)}
          </p>
        )}
        <p className={`text-xs ${late ? 'text-warn' : 'text-muted'}`}>
          {relativeDays(t, deadline.days)}
        </p>
      </div>
    </li>
  );
}

export default async function TodayPage() {
  const [{ locale, t }, viewer, deadlines] = await Promise.all([
    requestTranslator(),
    loadViewer(),
    loadDeadlines(),
  ]);
  const today = isoDateIn(new Date(), appTimeZone());
  const next = nextDeadline(deadlines, today);
  const groups = groupDeadlines(deadlines, today);
  let rowIndex = 0;

  return (
    <main className="space-y-10 pt-6">
      <div className="animate-rise" style={{ '--i': 1 }}>
        <p className="text-sm text-muted first-letter:uppercase">{formatLongDate(locale, today)}</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
          {t('today.greeting', { name: viewer?.displayName ?? '' })}
        </h1>
      </div>

      {next === undefined ? (
        <section
          className="animate-rise rounded-[var(--radius-card)] border border-dashed border-line p-10 text-center"
          style={{ '--i': 2 }}
        >
          <CalendarIcon className="mx-auto size-8 text-muted" />
          <p className="mt-3 text-muted">{t('today.nothing')}</p>
        </section>
      ) : (
        <NextCard deadline={next} locale={locale} t={t} />
      )}

      {groups.map((group) => (
        <section key={group.key}>
          <h3
            className="animate-rise mb-3 text-xs font-medium tracking-wide text-muted uppercase"
            style={{ '--i': rowIndex + 3 }}
          >
            {t(`today.group.${group.key}`)}
          </h3>
          <ul className="space-y-2">
            {group.items.map((deadline) => (
              <DeadlineRow
                key={deadline.id}
                deadline={deadline}
                locale={locale}
                t={t}
                index={rowIndex++}
              />
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
