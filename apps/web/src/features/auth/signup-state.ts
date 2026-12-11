import type { SignUpProblem } from './signup-draft';

export interface SignUpState {
  readonly status: 'idle' | 'invalid' | 'failed' | 'sent';
  readonly problem: SignUpProblem | null;
  readonly email: string;
}

export const initialSignUpState: SignUpState = { status: 'idle', problem: null, email: '' };
