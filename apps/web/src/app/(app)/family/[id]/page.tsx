import { addMonths } from '@kotelo/domain';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  loadContracts,
  loadDeadlines,
  loadDocuments,
  loadFacts,
  loadGuardianships,
  loadMembers,
  loadRelations,
  loadViewer,
} from '../../../../adapters/supabase/readers';
import { formLabels, linkLabels } from '../../../../features/family/labels';
import { canManageFamily } from '../../../../features/family/person-draft';
import { factsOf, valueOf } from '../../../../features/knowledge/facts';
import { buildFamily, type FamilyPerson } from '../../../../features/family/relations';
import { contractKindLabels } from '../../../../features/house/contract-labels';
import { scheduleOpen } from '../../../../features/today/schedule';
import type { TranslationKey } from '../../../../i18n/i18n';
import { appTimeZone, requestLocale, requestTranslator } from '../../../../i18n/server';
import { formatDate, isoDateIn } from '../../../../lib/format';
import { unlinkPerson } from '../actions';
import { EditPersonForm, LinkForm } from '../person-forms';

type Translate = Awaited<ReturnType<typeof requestTranslator>>['t'];

const sectionTitle = 'mb-3 text-xs font-medium tracking-wide text-muted uppercase';

function Members({
  title,
  role,
  ids,
  person,
  names,
  manage,
  t,
}: {
  title: string;
  role: 'parent' | 'child' | 'partner' | 'guardian';
  ids: readonly string[];
  person: FamilyPerson;
  names: ReadonlyMap<string, string>;
  manage: boolean;
  t: Translate;
}) {
  if (ids.length === 0) {
    return null;
  }
  return (
    <div>
      <h3 className="mb-1 text-sm text-muted">{title}</h3>
      <ul className="space-y-1">
        {ids.map((id) => (
          <li key={id} className="flex items-center gap-3">
            <Link href={`/family/${id}`} className="font-display text-lg hover:text-accent">
              {names.get(id)}
            </Link>
            {manage && (
              <form action={unlinkPerson}>
                <input type="hidden" name="id" value={person.id} />
                <input type="hidden" name="role" value={role} />
                <input type="hidden" name="otherId" value={id} />
                <button type="submit" className="text-xs text-muted transition hover:text-warn">
                  {t('family.person.remove')}
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [
    viewer,
    members,
    relations,
    guardianships,
    documents,
    contracts,
    deadlines,
    facts,
    { t },
    locale,
  ] = await Promise.all([
    loadViewer(),
    loadMembers(),
    loadRelations(),
    loadGuardianships(),
    loadDocuments(),
    loadContracts(),
    loadDeadlines(),
    loadFacts(),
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
  const person = family.byId.get(id);
  if (person === undefined) {
    notFound();
  }
  const names = new Map(members.map((member) => [member.id, member.displayName]));
  const membership = viewer?.membership ?? null;
  const manage = membership !== null && canManageFamily(membership);
  const isSelf = person.kinship === 'self';
  const kinds = contractKindLabels(t);
  const ownDocuments = documents.filter((document) => document.subjectId === person.id);
  const ownContracts = contracts.filter((contract) => contract.memberId === person.id);
  const sourceIds = new Set([
    ...ownDocuments.map((document) => document.id),
    ...ownContracts.map((contract) => contract.documentId),
  ]);
  const ownDeadlines = scheduleOpen(
    deadlines.filter(
      (deadline) => deadline.documentId !== null && sourceIds.has(deadline.documentId),
    ),
    today,
  );
  const workFacts = factsOf(facts, person.id).filter((fact) => fact.module === 'work');
  const others = members
    .filter((member) => member.id !== person.id)
    .map((member) => ({ id: member.id, name: member.displayName }));
  const meta = [
    person.age === null ? null : t('family.age', { count: person.age }),
    person.kinship === 'other' ? null : t(`family.kinship.${person.kinship}`),
  ].filter((part) => part !== null);
  const emptyLinks =
    person.parents.length +
      person.partners.length +
      person.children.length +
      person.guardians.length ===
    0;

  return (
    <main className="space-y-10 pt-6 pb-10">
      <div className="animate-rise" style={{ '--i': 1 }}>
        <Link href="/family" className="text-sm text-muted transition hover:text-ink">
          ← {t('family.person.back')}
        </Link>
        <div className="mt-4 flex items-center gap-4">
          <span
            className={`grid size-16 place-items-center rounded-full font-display text-2xl ${
              isSelf ? 'bg-accent text-surface' : 'bg-accent-soft text-accent'
            }`}
          >
            {person.displayName.charAt(0)}
          </span>
          <div>
            <h1 className="font-display text-3xl font-normal sm:text-4xl">{person.displayName}</h1>
            {meta.length > 0 && <p className="text-muted">{meta.join(' · ')}</p>}
          </div>
        </div>
      </div>

      <section className="animate-rise" style={{ '--i': 2 }}>
        <h2 className={sectionTitle}>{t('family.person.links')}</h2>
        <div className="space-y-4">
          <Members
            title={t('family.person.parents')}
            role="parent"
            ids={person.parents}
            person={person}
            names={names}
            manage={manage}
            t={t}
          />
          <Members
            title={t('family.person.partners')}
            role="partner"
            ids={person.partners}
            person={person}
            names={names}
            manage={manage}
            t={t}
          />
          <Members
            title={t('family.person.children')}
            role="child"
            ids={person.children}
            person={person}
            names={names}
            manage={manage}
            t={t}
          />
          <Members
            title={t('family.person.guardians')}
            role="guardian"
            ids={person.guardians}
            person={person}
            names={names}
            manage={manage}
            t={t}
          />
          {person.guardians.length > 0 && person.birthDate !== null && (
            <p className="text-xs text-warn">
              {t('family.person.guardianEnds', {
                date: formatDate(locale, addMonths(person.birthDate, 216)),
              })}
            </p>
          )}
          {emptyLinks && <p className="text-sm text-muted">{t('family.person.noLinks')}</p>}
        </div>
        {manage && others.length > 0 && (
          <div className="mt-5">
            <h3 className="mb-2 text-sm text-muted">{t('family.person.addLink')}</h3>
            <LinkForm id={person.id} others={others} labels={linkLabels(t, person.displayName)} />
          </div>
        )}
      </section>

      <section className="animate-rise" style={{ '--i': 3 }}>
        <h2 className={sectionTitle}>{t('family.person.documents')}</h2>
        {ownDocuments.length === 0 ? (
          <p className="text-sm text-muted">{t('family.person.nothing')}</p>
        ) : (
          <ul className="space-y-1.5">
            {ownDocuments.map((document) => (
              <li key={document.id}>
                <Link href={`/documents/${document.id}`} className="hover:text-accent">
                  {document.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {ownContracts.length > 0 && (
        <section className="animate-rise" style={{ '--i': 4 }}>
          <h2 className={sectionTitle}>{t('family.person.contracts')}</h2>
          <ul className="space-y-1.5">
            {ownContracts.map((contract) => (
              <li key={contract.id}>
                <Link href={`/documents/${contract.documentId}`} className="hover:text-accent">
                  {kinds[contract.kind]} · {contract.provider}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ownDeadlines.length > 0 && (
        <section className="animate-rise" style={{ '--i': 5 }}>
          <h2 className={sectionTitle}>{t('family.person.deadlines')}</h2>
          <ul className="space-y-1.5">
            {ownDeadlines.map((deadline) => (
              <li key={deadline.id} className="flex gap-3">
                <span className="w-24 shrink-0 text-sm text-muted">
                  {formatDate(locale, deadline.dueOn)}
                </span>
                <span>{deadline.title}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {workFacts.length > 0 && (
        <section className="animate-rise" style={{ '--i': 5 }}>
          <h2 className={sectionTitle}>{t('work.profile')}</h2>
          <dl className="space-y-1.5">
            {workFacts.map((fact) => (
              <div key={fact.id} className="flex flex-wrap gap-x-3">
                <dt className="w-44 shrink-0 text-sm text-muted">
                  {t(`work.fact.${fact.kind}` as TranslationKey)}
                </dt>
                <dd>
                  {fact.kind.startsWith('work.contract_type')
                    ? t(`work.type.${fact.text ?? 'other'}` as TranslationKey)
                    : valueOf(fact)}
                  <span className="ml-2 text-xs text-muted">
                    {t(`work.status.${fact.status}`)}
                    {fact.validFrom === null ? '' : ` · ${formatDate(locale, fact.validFrom)}`}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {manage && (
        <section className="animate-rise" style={{ '--i': 6 }}>
          <h2 className={sectionTitle}>{t('family.person.details')}</h2>
          <EditPersonForm
            id={person.id}
            name={person.displayName}
            birthDate={person.birthDate}
            labels={formLabels(t)}
          />
        </section>
      )}
    </main>
  );
}
