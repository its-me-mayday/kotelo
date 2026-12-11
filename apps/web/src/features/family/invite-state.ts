import type { InviteProblem } from './invite-draft';

export type InviteFailure = 'forbidden' | 'duplicate' | 'database';

export interface InviteState {
  readonly errors: Partial<Record<InviteProblem, true>>;
  readonly failure: InviteFailure | null;
  readonly link: string | null;
  readonly sent: number;
}

export const initialInviteState: InviteState = { errors: {}, failure: null, link: null, sent: 0 };
