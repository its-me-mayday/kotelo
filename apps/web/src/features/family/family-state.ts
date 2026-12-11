import type { FamilyProblem } from './family-draft';

export interface WelcomeState {
  readonly errors: Partial<Record<FamilyProblem, true>>;
  readonly failed: boolean;
  readonly familyName: string;
  readonly yourName: string;
}

export const initialWelcomeState: WelcomeState = {
  errors: {},
  failed: false,
  familyName: '',
  yourName: '',
};
