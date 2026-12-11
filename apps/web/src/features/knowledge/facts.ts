export const factStatuses = ['documented', 'declared', 'inferred', 'unverified'] as const;

export type FactStatus = (typeof factStatuses)[number];

export interface Fact {
  readonly id: string;
  readonly subjectId: string | null;
  readonly documentId: string | null;
  readonly module: string;
  readonly kind: string;
  readonly text: string | null;
  readonly number: number | null;
  readonly unit: string | null;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly status: FactStatus;
  readonly version: number;
  readonly supersedes: string | null;
  readonly extractedAt: string;
}

export interface FactInput {
  readonly subjectId: string | null;
  readonly documentId: string | null;
  readonly module: string;
  readonly kind: string;
  readonly text: string | null;
  readonly number: number | null;
  readonly unit: string | null;
  readonly validFrom: string | null;
  readonly validTo: string | null;
  readonly status: FactStatus;
}

export const currentFacts = (facts: readonly Fact[]): Fact[] => {
  const replaced = new Set(
    facts.flatMap((fact) => (fact.supersedes === null ? [] : [fact.supersedes])),
  );
  return facts.filter((fact) => !replaced.has(fact.id));
};

export const factsOf = (facts: readonly Fact[], subjectId: string): Fact[] =>
  currentFacts(facts).filter((fact) => fact.subjectId === subjectId);

export const factsOfKind = (facts: readonly Fact[], kind: string): Fact[] =>
  currentFacts(facts).filter((fact) => fact.kind === kind);

export const valueOf = (fact: Fact): string =>
  fact.number === null
    ? (fact.text ?? '')
    : fact.unit === null
      ? String(fact.number)
      : `${String(fact.number)} ${fact.unit}`;

const isValid = (fact: Fact, day: string): boolean =>
  (fact.validFrom === null || fact.validFrom <= day) &&
  (fact.validTo === null || fact.validTo >= day);

export const validOn = (facts: readonly Fact[], day: string): Fact[] =>
  currentFacts(facts).filter((fact) => isValid(fact, day));

export const trustOf = (fact: Fact): 'verified' | 'unverified' =>
  fact.status === 'documented' || fact.status === 'declared' ? 'verified' : 'unverified';

export const nextVersion = (
  previous: Fact,
  input: FactInput,
): FactInput & {
  readonly version: number;
  readonly supersedes: string;
} => ({ ...input, version: previous.version + 1, supersedes: previous.id });
