import { describe, expect, it } from 'vitest';
import {
  currentFacts,
  factsOf,
  factsOfKind,
  nextVersion,
  trustOf,
  validOn,
  valueOf,
  type Fact,
  type FactInput,
} from './facts';

const fact = (over: Partial<Fact> & { id: string }): Fact => ({
  subjectId: null,
  documentId: null,
  module: 'home',
  kind: 'contract.monthly_cost',
  text: null,
  number: 87.35,
  unit: 'EUR',
  validFrom: null,
  validTo: null,
  status: 'documented',
  version: 1,
  supersedes: null,
  extractedAt: '2026-12-12T09:00:00Z',
  ...over,
});

describe('currentFacts', () => {
  it('drops the versions that were corrected', () => {
    const first = fact({ id: 'a' });
    const second = fact({ id: 'b', version: 2, supersedes: 'a', number: 91.1 });
    expect(currentFacts([first, second]).map((item) => item.id)).toEqual(['b']);
  });

  it('keeps unrelated facts', () => {
    const facts = [fact({ id: 'a' }), fact({ id: 'b', kind: 'other' })];
    expect(currentFacts(facts)).toHaveLength(2);
  });
});

describe('selectors', () => {
  const facts = [
    fact({ id: 'a', subjectId: 'luca' }),
    fact({
      id: 'b',
      subjectId: 'nicole',
      kind: 'work.employer',
      text: 'Acme',
      number: null,
      unit: null,
    }),
  ];

  it('picks facts about a person', () => {
    expect(factsOf(facts, 'luca').map((item) => item.id)).toEqual(['a']);
  });

  it('picks facts of a kind', () => {
    expect(factsOfKind(facts, 'work.employer').map((item) => item.id)).toEqual(['b']);
  });
});

describe('valueOf', () => {
  it('writes numbers with their unit and text as it is', () => {
    expect(valueOf(fact({ id: 'a' }))).toBe('87.35 EUR');
    expect(valueOf(fact({ id: 'a', unit: null }))).toBe('87.35');
    expect(valueOf(fact({ id: 'a', number: null, text: 'Acme' }))).toBe('Acme');
    expect(valueOf(fact({ id: 'a', number: null, text: null }))).toBe('');
  });
});

describe('validOn', () => {
  it('honours the validity window', () => {
    const past = fact({ id: 'a', kind: 'k1', validTo: '2026-06-30' });
    const open = fact({ id: 'b', kind: 'k2', validFrom: '2026-07-01' });
    const future = fact({ id: 'c', kind: 'k3', validFrom: '2027-01-01' });
    const always = fact({ id: 'd', kind: 'k4' });
    expect(validOn([past, open, future, always], '2026-12-12').map((item) => item.id)).toEqual([
      'b',
      'd',
    ]);
  });
});

describe('trustOf', () => {
  it('separates what was read or stated from what was guessed', () => {
    expect(trustOf(fact({ id: 'a', status: 'documented' }))).toBe('verified');
    expect(trustOf(fact({ id: 'a', status: 'declared' }))).toBe('verified');
    expect(trustOf(fact({ id: 'a', status: 'inferred' }))).toBe('unverified');
    expect(trustOf(fact({ id: 'a', status: 'unverified' }))).toBe('unverified');
  });
});

describe('nextVersion', () => {
  it('continues the fact it replaces', () => {
    const input: FactInput = {
      subjectId: null,
      documentId: null,
      module: 'home',
      kind: 'contract.monthly_cost',
      text: null,
      number: 95,
      unit: 'EUR',
      validFrom: null,
      validTo: null,
      status: 'declared',
    };
    const next = nextVersion(fact({ id: 'a', version: 3 }), input);
    expect(next.version).toBe(4);
    expect(next.supersedes).toBe('a');
    expect(next.number).toBe(95);
  });
});
