import Link from 'next/link';
import {
  loadGuardianships,
  loadMembers,
  loadRelations,
  loadViewer,
} from '../../../adapters/supabase/readers';
import { formLabels } from '../../../features/family/labels';
import { canManageFamily } from '../../../features/family/person-draft';
import {
  buildBranches,
  buildFamily,
  type FamilyBranch,
  type FamilyPerson,
} from '../../../features/family/relations';
import type { Locale } from '../../../i18n/i18n';
import { appTimeZone, requestLocale, requestTranslator } from '../../../i18n/server';
import { isoDateIn } from '../../../lib/format';
import { AddPersonForm, InviteForm } from './person-forms';

type Translate = Awaited<ReturnType<typeof requestTranslator>>['t'];

interface Context {
  readonly names: ReadonlyMap<string, string>;
  readonly locale: Locale;
  readonly t: Translate;
}

function Person({ person, context }: { person: FamilyPerson; context: Context }) {
  const { names, locale, t } = context;
  const isSelf = person.kinship === 'self';
  const guardians = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(
    person.guardians.map((id) => names.get(id) ?? ''),
  );
  const meta = [
    person.age === null ? null : t('family.age', { count: person.age }),
    person.kinship === 'other' ? null : t(`family.kinship.${person.kinship}`),
  ].filter((part) => part !== null);
  return (
    <Link
      href={`/family/${person.id}`}
      className="group flex w-36 flex-col items-center text-center"
    >
      <span
        className={`grid size-14 place-items-center rounded-full font-display text-xl ${
          isSelf ? 'bg-accent text-surface' : 'bg-accent-soft text-accent'
        }`}
      >
        {person.displayName.charAt(0)}
      </span>
      <span className="mt-2 font-display text-lg leading-tight transition group-hover:text-accent">
        {person.displayName}
      </span>
      {meta.length > 0 && <span className="mt-0.5 text-xs text-muted">{meta.join(' · ')}</span>}
      {person.guardians.length > 0 && (
        <span className="mt-1 text-xs text-warn">
          {t('family.guardians', { names: guardians })}
        </span>
      )}
    </Link>
  );
}

function Branch({ branch, context }: { branch: FamilyBranch; context: Context }) {
  return (
    <div className="flex flex-col items-center">
      <div className="flex items-start">
        {branch.members.map((person, position) => (
          <div key={person.id} className="flex items-start">
            {position > 0 && <span aria-hidden className="mt-7 h-px w-8 bg-moss" />}
            <Person person={person} context={context} />
          </div>
        ))}
      </div>
      {branch.children.length > 0 && (
        <>
          <span aria-hidden className="h-8 w-px bg-moss/50" />
          <div className="flex items-start">
            {branch.children.map((child, position) => {
              const only = branch.children.length === 1;
              const first = position === 0;
              const last = position === branch.children.length - 1;
              return (
                <div
                  key={child.members.map((person) => person.id).join('-')}
                  className="relative flex flex-col items-center px-3"
                >
                  {!only && (
                    <span
                      aria-hidden
                      className={`absolute top-0 h-px bg-moss/50 ${
                        first ? 'left-1/2 right-0' : last ? 'left-0 right-1/2' : 'inset-x-0'
                      }`}
                    />
                  )}
                  <span aria-hidden className="h-8 w-px bg-moss/50" />
                  <Branch branch={child} context={context} />
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default async function FamilyPage() {
  const [viewer, members, relations, guardianships, { t }, locale] = await Promise.all([
    loadViewer(),
    loadMembers(),
    loadRelations(),
    loadGuardianships(),
    requestTranslator(),
    requestLocale(),
  ]);
  const family = buildFamily(
    members,
    relations,
    guardianships,
    viewer?.membership?.memberId ?? '',
    isoDateIn(new Date(), appTimeZone()),
  );
  const membership = viewer?.membership ?? null;
  const branches = buildBranches(family);
  const context: Context = {
    names: new Map(members.map((member) => [member.id, member.displayName])),
    locale,
    t,
  };

  return (
    <main className="pt-6 pb-10">
      <div className="animate-rise mb-10" style={{ '--i': 1 }}>
        <h1 className="font-display text-3xl font-normal sm:text-4xl">{t('family.title')}</h1>
        <p className="mt-1 text-muted">{t('family.subtitle')}</p>
      </div>
      {branches.length === 0 ? (
        <p className="text-muted">{t('family.empty')}</p>
      ) : (
        <div
          className="animate-rise flex flex-wrap items-start justify-center gap-x-16 gap-y-12 overflow-x-auto pb-4"
          style={{ '--i': 2 }}
        >
          {branches.map((branch) => (
            <Branch
              key={branch.members.map((person) => person.id).join('-')}
              branch={branch}
              context={context}
            />
          ))}
        </div>
      )}
      {membership !== null && canManageFamily(membership) && (
        <details className="mx-auto mt-14 max-w-xl rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <summary className="cursor-pointer text-sm font-medium">{t('family.add')}</summary>
          <p className="mt-2 mb-4 text-xs text-muted">{t('family.add.hint')}</p>
          <AddPersonForm labels={formLabels(t)} />
        </details>
      )}
      {membership !== null && canManageFamily(membership) && (
        <details className="mx-auto mt-4 max-w-xl rounded-[var(--radius-card)] border border-line bg-surface p-5">
          <summary className="cursor-pointer text-sm font-medium">{t('family.invite')}</summary>
          <p className="mt-2 mb-4 text-xs text-muted">{t('family.invite.hint')}</p>
          <InviteForm
            labels={{
              email: t('family.invite.email'),
              name: t('family.invite.name'),
              role: t('family.invite.role'),
              roles: {
                member: t('family.invite.role.member'),
                viewer: t('family.invite.role.viewer'),
                admin: t('family.invite.role.admin'),
              },
              send: t('family.invite.send'),
              link: t('family.invite.link'),
              problem: t('family.invite.problem'),
              failures: {
                forbidden: t('family.failure.forbidden'),
                duplicate: t('family.invite.duplicate'),
                database: t('family.failure.database'),
              },
            }}
          />
        </details>
      )}
    </main>
  );
}
