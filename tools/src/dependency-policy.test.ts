import { describe, expect, it } from 'vitest';
import { checkDependencyPolicy, externalDependencies } from './dependency-policy.ts';

const manifest = {
  name: '@kotelo/domain',
  dependencies: { zod: '^4.0.0', '@kotelo/ports': 'workspace:*' },
  devDependencies: { vitest: '^5.1.2' },
};

describe('externalDependencies', () => {
  it('lists non-workspace dependencies of every kind, sorted', () => {
    expect(externalDependencies(manifest)).toEqual(['vitest', 'zod']);
  });

  it('handles a manifest without dependencies', () => {
    expect(externalDependencies({ name: '@kotelo/empty' })).toEqual([]);
  });
});

describe('checkDependencyPolicy', () => {
  it('accepts dependencies present in the allowlist', () => {
    const allowlist = [
      { name: 'zod', reason: 'schema validation' },
      { name: 'vitest', reason: 'test runner' },
    ];

    expect(checkDependencyPolicy([manifest], allowlist)).toEqual({ violations: [], unused: [] });
  });

  it('reports dependencies missing from the allowlist', () => {
    const allowlist = [{ name: 'vitest', reason: 'test runner' }];

    expect(checkDependencyPolicy([manifest], allowlist).violations).toEqual([
      '@kotelo/domain uses zod, which is not in the dependency allowlist',
    ]);
  });

  it('reports allowlist entries no package uses', () => {
    const allowlist = [
      { name: 'zod', reason: 'schema validation' },
      { name: 'vitest', reason: 'test runner' },
      { name: 'lodash', reason: 'legacy' },
    ];

    expect(checkDependencyPolicy([manifest], allowlist).unused).toEqual(['lodash']);
  });
});
