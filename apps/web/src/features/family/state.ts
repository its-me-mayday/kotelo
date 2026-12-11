import type { FamilyFailure } from './labels';
import type { PersonProblem } from './person-draft';

export interface FamilyState {
  readonly errors: { readonly name?: PersonProblem; readonly birthDate?: PersonProblem };
  readonly failure: FamilyFailure | null;
  readonly saved: number;
}

export const initialFamilyState: FamilyState = { errors: {}, failure: null, saved: 0 };
