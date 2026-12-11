import { requestTranslator } from '../../i18n/server';
import { LoginForm } from './login-form';

export default async function LoginPage() {
  const { t } = await requestTranslator();
  const isLocal = process.env.NODE_ENV !== 'production';
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <div className="w-full max-w-sm">
        <div className="animate-rise mb-10 text-center">
          <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-accent text-2xl font-semibold text-paper shadow-lg shadow-accent/20">
            K
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">{t('login.title')}</h1>
          <p className="mt-1 text-sm text-muted">{t('login.subtitle')}</p>
        </div>
        <LoginForm
          labels={{
            email: t('login.email'),
            password: t('login.password'),
            submit: t('login.submit'),
            error: t('login.error'),
          }}
        />
        {isLocal && (
          <p className="animate-rise mt-6 text-center text-xs text-muted" style={{ '--i': 4 }}>
            {t('login.demo', { email: 'anna@kotelo.local', password: 'Kotelo-demo-2026' })}
          </p>
        )}
      </div>
    </main>
  );
}
