import { loadContracts, loadHomes, loadViewer } from '../../../adapters/supabase/readers';
import { questionLimit } from '../../../features/asking/question';
import { requestTranslator } from '../../../i18n/server';
import { AskBox } from './ask-box';

export default async function AskPage() {
  const [viewer, homes, contracts, { t }] = await Promise.all([
    loadViewer(),
    loadHomes(),
    loadContracts(),
    requestTranslator(),
  ]);
  const home = homes.find((item) => item.isPrimary) ?? homes[0];
  const place = home?.address ?? home?.name ?? null;
  const suggestions = [
    place === null || !contracts.some((contract) => contract.kind === 'electricity')
      ? null
      : t('ask.suggestion.electricity', { place }),
    t('ask.suggestion.month'),
    contracts.length > 0 ? t('ask.suggestion.spending') : null,
    t('ask.suggestion.expiring'),
  ].filter((item) => item !== null);

  return (
    <AskBox
      limit={questionLimit}
      suggestions={suggestions}
      labels={{
        greeting: t('ask.greeting', { name: viewer?.displayName ?? '' }),
        lead: t('ask.lead'),
        placeholder: t('ask.placeholder'),
        send: t('ask.send'),
        thinking: t('ask.thinking'),
        note: t('ask.note'),
        sources: t('ask.sources'),
        failures: {
          empty: t('ask.failure.empty'),
          forbidden: t('ask.failure.forbidden'),
          unavailable: t('ask.failure.unavailable'),
          declined: t('ask.failure.declined'),
          failed: t('ask.failure.failed'),
        },
      }}
    />
  );
}
