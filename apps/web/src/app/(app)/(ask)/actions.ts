'use server';

import { answerQuestion, type AnswerFailure } from '../../../adapters/deepseek/question-answerer';
import {
  loadContracts,
  loadDeadlines,
  loadDocuments,
  loadFacts,
  loadGuardianships,
  loadHomes,
  loadMembers,
  loadRelations,
  loadViewer,
} from '../../../adapters/supabase/readers';
import { recordUsage } from '../../../adapters/supabase/writers';
import { familySnapshot, readQuestion } from '../../../features/asking/question';
import { appTimeZone, requestLocale } from '../../../i18n/server';
import { isoDateIn } from '../../../lib/format';

export interface AskedDocument {
  readonly id: string;
  readonly title: string;
}

export type AskOutcome =
  | {
      readonly ok: true;
      readonly question: string;
      readonly answer: string;
      readonly documents: readonly AskedDocument[];
    }
  | { readonly ok: false; readonly reason: AnswerFailure | 'empty' | 'forbidden' };

export async function askOiva(form: FormData): Promise<AskOutcome> {
  const question = readQuestion(form.get('question'));
  if (question === null) {
    return { ok: false, reason: 'empty' };
  }
  const viewer = await loadViewer();
  const membership = viewer?.membership ?? null;
  if (viewer === null || membership === null) {
    return { ok: false, reason: 'forbidden' };
  }
  const [members, relations, guardianships, homes, contracts, deadlines, documents, facts, locale] =
    await Promise.all([
      loadMembers(),
      loadRelations(),
      loadGuardianships(),
      loadHomes(),
      loadContracts(),
      loadDeadlines(),
      loadDocuments(),
      loadFacts(),
      requestLocale(),
    ]);
  const snapshot = familySnapshot({
    today: isoDateIn(new Date(), appTimeZone()),
    viewer: viewer.displayName,
    viewerId: membership.memberId,
    relations,
    guardianships,
    members,
    homes,
    contracts,
    deadlines,
    documents,
    facts,
  });
  const titles = new Map(documents.map((document) => [document.id, document.title]));
  const { outcome, usage } = await answerQuestion({
    question,
    snapshot,
    documentIds: new Set(titles.keys()),
    locale,
  });
  if (usage !== null) {
    const recorded = await recordUsage(membership, usage).catch(() => false);
    process.stdout.write(
      `${JSON.stringify({
        event: 'oiva.question',
        family: membership.familyId,
        member: membership.memberId,
        ...usage,
        recorded,
      })}\n`,
    );
  }
  if (!outcome.ok) {
    return outcome;
  }
  return {
    ok: true,
    question,
    answer: outcome.answer.text,
    documents: outcome.answer.documentIds.map((id) => ({ id, title: titles.get(id) ?? '' })),
  };
}
