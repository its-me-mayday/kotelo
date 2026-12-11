export type OivaMood = 'idle' | 'email' | 'shy' | 'peek' | 'busy' | 'sad';

export type LoginField = 'email' | 'password' | null;

export interface LoginSituation {
  readonly focus: LoginField;
  readonly revealed: boolean;
  readonly pending: boolean;
  readonly failed: boolean;
}

export const oivaMood = ({ focus, revealed, pending, failed }: LoginSituation): OivaMood => {
  if (pending) {
    return 'busy';
  }
  if (failed) {
    return 'sad';
  }
  if (focus === 'password') {
    return revealed ? 'peek' : 'shy';
  }
  return focus === 'email' ? 'email' : 'idle';
};
