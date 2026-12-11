import { Oiva } from '../../../components/oiva';
import { readToken } from '../../../features/family/invite-draft';
import { requestTranslator } from '../../../i18n/server';
import { acceptInvite } from './actions';

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ failed?: string }>;
}) {
  const [{ token }, { failed }, { t }] = await Promise.all([
    params,
    searchParams,
    requestTranslator(),
  ]);
  const valid = readToken(token);
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-6">
      <div className="animate-rise space-y-5 text-center">
        <Oiva className="mx-auto size-16" />
        <h1 className="font-display text-3xl font-normal">{t('invite.title')}</h1>
        <p className="text-muted">{t('invite.hint')}</p>
        {(failed !== undefined || valid === null) && (
          <p role="alert" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
            {t('invite.failed')}
          </p>
        )}
        {valid !== null && (
          <form action={acceptInvite}>
            <input type="hidden" name="token" value={valid} />
            <button
              type="submit"
              className="rounded-2xl bg-accent px-6 py-3 text-[15px] font-medium text-paper transition hover:brightness-110"
            >
              {t('invite.accept')}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
