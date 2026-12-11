import {
  loadContracts,
  loadDocuments,
  loadGuardianships,
  loadMembers,
  loadRelations,
  loadViewer,
} from '../../../adapters/supabase/readers';
import { buildFamily, type FamilyPerson } from '../../../features/family/relations';
import type { Locale } from '../../../i18n/i18n';
import { appTimeZone, requestLocale, requestTranslator } from '../../../i18n/server';
import { isoDateIn } from '../../../lib/format';

type Translate = Awaited<ReturnType<typeof requestTranslator>>['t'];

interface Counts {
  readonly documents: number;
  readonly contracts: number;
}

const couples = (generation: readonly FamilyPerson[]): readonly (readonly FamilyPerson[])[] => {
  const groups: FamilyPerson[][] = [];
  generation.forEach((person) => {
    const last = groups.at(-1);
    if (last?.at(-1)?.partners.includes(person.id) === true) {
      last.push(person);
    } else {
      groups.push([person]);
    }
  });
  return groups;
};

function PersonCard({
  person,
  names,
  counts,
  index,
  locale,
  t,
}: {
  person: FamilyPerson;
  locale: Locale;
  names: ReadonlyMap<string, string>;
  counts: Counts;
  index: number;
  t: Translate;
}) {
  const nameList = (ids: readonly string[]): string =>
    new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(
      ids.map((id) => names.get(id) ?? ''),
    );
  const isSelf = person.kinship === 'self';
  return (
    <article
      className={`animate-rise w-64 rounded-[var(--radius-card)] border p-4 ${
        isSelf ? 'border-accent/40 bg-accent-soft/50' : 'border-line bg-surface'
      }`}
      style={{ '--i': index + 2 }}
    >
      <div className="flex items-center gap-3">
        <span
          className={`grid size-12 shrink-0 place-items-center rounded-full text-lg font-medium ${
            isSelf ? 'bg-accent text-surface' : 'bg-accent-soft text-accent'
          }`}
        >
          {person.displayName.charAt(0)}
        </span>
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl leading-tight">{person.displayName}</h2>
          <p className="text-sm text-muted">
            {person.age === null ? t('family.noBirth') : t('family.age', { count: person.age })}
          </p>
        </div>
      </div>
      <p
        className={`mt-3 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${
          isSelf ? 'bg-accent text-surface' : 'bg-paper text-accent'
        }`}
      >
        {t(`family.kinship.${person.kinship}`)}
      </p>
      <ul className="mt-3 space-y-1 text-xs text-muted">
        {person.parents.length > 0 && (
          <li>{t('family.parents', { names: nameList(person.parents) })}</li>
        )}
        {person.partners.length > 0 && (
          <li>{t('family.partners', { names: nameList(person.partners) })}</li>
        )}
        {person.guardians.length > 0 && (
          <li className="text-warn">
            {t('family.guardians', { names: nameList(person.guardians) })}
          </li>
        )}
        <li>{person.hasAccount ? t('family.account') : t('family.noAccount')}</li>
        {(counts.documents > 0 || counts.contracts > 0) && (
          <li className="pt-1 text-ink">
            {[
              counts.documents > 0 ? t('family.documents', { count: counts.documents }) : '',
              counts.contracts > 0 ? t('family.contracts', { count: counts.contracts }) : '',
            ]
              .filter((part) => part !== '')
              .join(' · ')}
          </li>
        )}
      </ul>
    </article>
  );
}

export default async function FamilyPage() {
  const [viewer, members, relations, guardianships, documents, contracts, { t }, locale] =
    await Promise.all([
      loadViewer(),
      loadMembers(),
      loadRelations(),
      loadGuardianships(),
      loadDocuments(),
      loadContracts(),
      requestTranslator(),
      requestLocale(),
    ]);
  const today = isoDateIn(new Date(), appTimeZone());
  const family = buildFamily(
    members,
    relations,
    guardianships,
    viewer?.membership?.memberId ?? '',
    today,
  );
  const names = new Map(members.map((member) => [member.id, member.displayName]));
  const countsOf = (person: FamilyPerson): Counts => ({
    documents: documents.filter((document) => document.subjectName === person.displayName).length,
    contracts: contracts.filter((contract) => contract.memberId === person.id).length,
  });
  let index = 0;

  return (
    <main className="pt-6 pb-10">
      <div className="animate-rise mb-8" style={{ '--i': 1 }}>
        <h1 className="font-display text-3xl font-normal sm:text-4xl">{t('family.title')}</h1>
        <p className="mt-1 text-muted">{t('family.subtitle')}</p>
      </div>
      {family.generations.length === 0 ? (
        <p className="text-muted">{t('family.empty')}</p>
      ) : (
        <div className="flex flex-col items-center">
          {family.generations.map((generation, level) => (
            <div key={generation.map((person) => person.id).join('-')} className="contents">
              {level > 0 && <span aria-hidden className="h-8 w-px bg-line" />}
              <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-5">
                {couples(generation).map((group) => (
                  <div
                    key={group.map((person) => person.id).join('-')}
                    className="flex items-center"
                  >
                    {group.map((person, position) => {
                      index += 1;
                      return (
                        <div key={person.id} className="flex items-stretch">
                          {position > 0 && (
                            <span aria-hidden className="h-px w-6 self-center bg-accent/50" />
                          )}
                          <PersonCard
                            person={person}
                            names={names}
                            counts={countsOf(person)}
                            index={index}
                            locale={locale}
                            t={t}
                          />
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
