import Anthropic from '@anthropic-ai/sdk';
import type { FamilyMember } from '../../features/documents/detail';
import {
  parseProposal,
  proposalSchema,
  readableKind,
  readingInstructions,
  readingRequest,
  type Proposal,
  type ReadingRefusal,
} from '../../features/reading/proposal';
import type { Locale } from '../../i18n/i18n';

export type ReadingFailure = ReadingRefusal | 'unavailable' | 'declined' | 'failed';

export type ReadingOutcome =
  | { readonly ok: true; readonly proposal: Proposal }
  | { readonly ok: false; readonly reason: ReadingFailure };

export interface ReadingInput {
  readonly bytes: Uint8Array;
  readonly type: string;
  readonly members: readonly FamilyMember[];
  readonly locale: Locale;
  readonly today: string;
}

type MessagesClient = Pick<Anthropic['beta']['messages'], 'create'>;

export const oivaModel = (): string => process.env.OIVA_MODEL ?? 'claude-opus-5-5';

const defaultClient = (): MessagesClient => new Anthropic().beta.messages;

const toBase64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64');

export const readDocument = async (
  input: ReadingInput,
  client: () => MessagesClient = defaultClient,
): Promise<ReadingOutcome> => {
  const readable = readableKind(input.type, input.bytes.byteLength);
  if (!readable.ok) {
    return readable;
  }
  const data = toBase64(input.bytes);
  const source: Anthropic.Beta.BetaContentBlockParam =
    readable.kind === 'pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
      : {
          type: 'image',
          source: {
            type: 'base64',
            media_type: input.type as 'image/jpeg' | 'image/png' | 'image/webp',
            data,
          },
        };

  try {
    const response = await client().create({
      model: oivaModel(),
      max_tokens: 4000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: readingInstructions(input.locale),
      output_config: {
        effort: 'low',
        format: { type: 'json_schema', schema: proposalSchema(input.members) },
      },
      messages: [
        {
          role: 'user',
          content: [source, { type: 'text', text: readingRequest(input.members, input.today) }],
        },
      ],
    });
    if (response.stop_reason === 'refusal') {
      return { ok: false, reason: 'declined' };
    }
    const answer = response.content.find((block) => block.type === 'text');
    if (response.stop_reason !== 'end_turn' || answer === undefined) {
      return { ok: false, reason: 'failed' };
    }
    const proposal = parseProposal(JSON.parse(answer.text) as unknown, input.members);
    return proposal === null ? { ok: false, reason: 'failed' } : { ok: true, proposal };
  } catch (error) {
    if (
      error instanceof Anthropic.AuthenticationError ||
      error instanceof Anthropic.PermissionDeniedError ||
      (error instanceof Anthropic.AnthropicError && !(error instanceof Anthropic.APIError))
    ) {
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: false, reason: 'failed' };
  }
};
