import Link from 'next/link';
import { safeNext } from '../../features/auth/signup-draft';
import { requestTranslator } from '../../i18n/server';
import { LoginForm } from './login-form';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, { t }] = await Promise.all([searchParams, requestTranslator()]);
  const target = safeNext(next);
  const isLocal = process.env.NODE_ENV !== 'production';
  return (
    <main className="grid min-h-dvh place-items-center px-6 py-10">
      <div className="w-full max-w-sm">
        <LoginForm
          next={target}
          labels={{
            title: t('login.title'),
            email: t('login.email'),
            password: t('login.password'),
            submit: t('login.submit'),
            pending: t('login.pending'),
            error: t('login.error'),
            show: t('login.show'),
            hide: t('login.hide'),
            mascot: t('assistant.name'),
            bubbles: {
              idle: t('login.bubble.idle'),
              email: t('login.bubble.email'),
              shy: t('login.bubble.shy'),
              peek: t('login.bubble.peek'),
              busy: t('login.bubble.busy'),
              sad: t('login.bubble.sad'),
            },
          }}
        />
        <p className="animate-rise mt-5 text-center text-xs text-muted" style={{ '--i': 3 }}>
          {t('login.subtitle')}
        </p>
        <p className="animate-rise mt-3 text-center text-sm" style={{ '--i': 4 }}>
          <Link
            href={target === '/' ? '/signup' : `/signup?next=${encodeURIComponent(target)}`}
            className="text-accent hover:underline"
          >
            {t('login.signup')}
          </Link>
        </p>
        {isLocal && (
          <p className="animate-rise mt-2 text-center text-xs text-muted" style={{ '--i': 4 }}>
            {t('login.demo', { email: 'luca@kotelo.local', password: 'Kotelo-demo-2026' })}
          </p>
        )}
      </div>
    </main>
  );
}
