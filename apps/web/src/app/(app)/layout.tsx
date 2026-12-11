import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { loadDeadlines, loadDocuments, loadViewer } from '../../adapters/supabase/readers';
import { AssistantBar } from '../../components/assistant-bar';
import { LogOutIcon } from '../../components/icons';
import { NavLinks } from '../../components/nav-links';
import { Oiva } from '../../components/oiva';
import { buildCommands } from '../../features/assistant/commands';
import { upcomingCount } from '../../features/today/schedule';
import { isoDateIn } from '../../lib/format';
import { appTimeZone, requestTranslator } from '../../i18n/server';
import { signOut } from '../actions';

export default async function AppLayout({ children }: { children: ReactNode }) {
  const viewer = await loadViewer();
  if (viewer === null) {
    redirect('/login');
  }
  const [{ t }, deadlines, documents] = await Promise.all([
    requestTranslator(),
    loadDeadlines(),
    loadDocuments(),
  ]);
  const today = isoDateIn(new Date(), appTimeZone());
  const pages = [
    { href: '/today', label: t('nav.today') },
    { href: '/documents', label: t('nav.documents') },
    { href: '/house', label: t('nav.house') },
    { href: '/family', label: t('nav.family') },
  ];
  const commands = buildCommands({
    pages: [
      ...pages,
      { href: '/documents/new', label: t('assistant.upload') },
      { href: '/documents/import', label: t('assistant.import') },
      { href: '/house', label: t('assistant.house') },
      { href: '/family', label: t('assistant.family') },
    ],
    documents,
    deadlines: deadlines.filter((deadline) => !deadline.completed),
  });

  return (
    <div className="mx-auto min-h-dvh max-w-5xl px-5 pb-36 sm:px-8">
      <header className="animate-fade sticky top-0 z-20 flex items-center justify-between gap-4 py-5 backdrop-blur-md">
        <Link href="/" className="group flex items-center gap-2.5" title={t('nav.ask')}>
          <Oiva className="size-8 transition group-hover:scale-105" />
          <span className="hidden text-[15px] font-semibold tracking-tight sm:block">
            {t('app.name')}
          </span>
        </Link>
        <NavLinks items={pages} />
        <form action={signOut}>
          <button
            type="submit"
            title={t('nav.signOut')}
            className="grid size-9 place-items-center rounded-full text-muted transition hover:bg-surface hover:text-ink"
          >
            <LogOutIcon className="size-4.5" />
            <span className="sr-only">{t('nav.signOut')}</span>
          </button>
        </form>
      </header>
      {children}
      <AssistantBar
        paths={pages.map((page) => page.href)}
        commands={commands}
        labels={{
          name: t('assistant.name'),
          summary: t('assistant.summary', { count: upcomingCount(deadlines, today, 30) }),
          placeholder: t('assistant.placeholder'),
          hint: t('assistant.hint'),
          noResults: t('assistant.noResults', { query: '{query}' }),
          sections: {
            page: t('assistant.section.go'),
            document: t('assistant.section.documents'),
            deadline: t('assistant.section.deadlines'),
          },
        }}
      />
    </div>
  );
}
