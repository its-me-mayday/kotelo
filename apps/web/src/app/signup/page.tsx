import Link from 'next/link';
import { Oiva } from '../../components/oiva';
import { safeNext } from '../../features/auth/signup-draft';
import { requestTranslator } from '../../i18n/server';
import { SignUpForm } from './signup-form';

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, { t }] = await Promise.all([searchParams, requestTranslator()]);
  const target = safeNext(next);
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-10">
      <div className="w-full max-w-sm space-y-5">
        <Oiva className="mx-auto size-16" />
        <SignUpForm
          next={target}
          labels={{
            title: t('signup.title'),
            email: t('login.email'),
            password: t('login.password'),
            hint: t('signup.hint'),
            submit: t('signup.submit'),
            invalidEmail: t('signup.invalidEmail'),
            invalidPassword: t('signup.invalidPassword'),
            failed: t('signup.failed'),
            sent: t('signup.sent'),
          }}
        />
        <p className="text-center text-sm text-muted">
          <Link
            href={target === '/' ? '/login' : `/login?next=${encodeURIComponent(target)}`}
            className="text-accent hover:underline"
          >
            {t('signup.haveAccount')}
          </Link>
        </p>
      </div>
    </main>
  );
}
