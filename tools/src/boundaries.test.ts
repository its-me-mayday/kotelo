import { describe, expect, it } from 'vitest';
import { checkBoundaries, extractImports, type SourcePackage } from './boundaries.ts';

const buildPackage = (overrides: Partial<SourcePackage>): SourcePackage => ({
  name: '@kotelo/domain',
  directory: 'packages/domain',
  workspaceDependencies: [],
  files: [],
  ...overrides,
});

describe('extractImports', () => {
  it('lists static, type-only, re-export and dynamic imports', () => {
    const content = [
      "import { a } from './a.js';",
      "import type { B } from '@kotelo/domain';",
      "export { c } from 'zod';",
      "const d = await import('node:fs');",
    ].join('\n');

    expect(extractImports(content)).toEqual(['./a.js', '@kotelo/domain', 'zod', 'node:fs']);
  });
});

describe('checkBoundaries', () => {
  it('accepts a domain package without workspace dependencies', () => {
    const domain = buildPackage({
      files: [{ path: 'packages/domain/src/email.ts', imports: ['./result.js'] }],
    });

    expect(checkBoundaries([domain])).toEqual([]);
  });

  it('rejects a domain package that depends on another workspace package', () => {
    const domain = buildPackage({ workspaceDependencies: ['@kotelo/ports'] });
    const ports = buildPackage({ name: '@kotelo/ports', directory: 'packages/ports' });

    expect(checkBoundaries([domain, ports])).toContainEqual({
      packageName: '@kotelo/domain',
      rule: 'allowed-dependencies',
      detail: '@kotelo/domain must not depend on @kotelo/ports',
    });
  });

  it('allows use cases to depend on ports and domain', () => {
    const useCases = buildPackage({
      name: '@kotelo/use-cases',
      directory: 'packages/use-cases',
      workspaceDependencies: ['@kotelo/ports', '@kotelo/domain'],
    });

    expect(checkBoundaries([useCases])).toEqual([]);
  });

  it('restricts modules to the module sdk and ui', () => {
    const module = buildPackage({
      name: '@kotelo/module-home',
      directory: 'modules/home',
      workspaceDependencies: ['@kotelo/module-sdk', '@kotelo/domain'],
    });

    expect(checkBoundaries([module])).toEqual([
      {
        packageName: '@kotelo/module-home',
        rule: 'allowed-dependencies',
        detail: '@kotelo/module-home must not depend on @kotelo/domain',
      },
    ]);
  });

  it('allows only applications to depend on adapters', () => {
    const app = buildPackage({
      name: '@kotelo/web',
      directory: 'apps/web',
      workspaceDependencies: ['@kotelo/adapters-supabase'],
    });
    const library = buildPackage({
      name: '@kotelo/ui',
      directory: 'packages/ui',
      workspaceDependencies: ['@kotelo/adapters-supabase'],
    });

    expect(checkBoundaries([app, library]).map((violation) => violation.packageName)).toEqual([
      '@kotelo/ui',
    ]);
  });

  it('ignores tooling packages', () => {
    const domain = buildPackage({ workspaceDependencies: ['@kotelo/config', '@kotelo/tools'] });

    expect(checkBoundaries([domain])).toEqual([]);
  });

  it('rejects importing a workspace package that is not declared', () => {
    const useCases = buildPackage({
      name: '@kotelo/use-cases',
      directory: 'packages/use-cases',
      files: [{ path: 'packages/use-cases/src/a.ts', imports: ['@kotelo/ports/fakes'] }],
    });

    expect(checkBoundaries([useCases])).toEqual([
      {
        packageName: '@kotelo/use-cases',
        rule: 'declared-dependencies',
        detail: 'packages/use-cases/src/a.ts imports undeclared @kotelo/ports',
      },
    ]);
  });

  it('rejects relative imports that leave the package', () => {
    const domain = buildPackage({
      files: [{ path: 'packages/domain/src/a.ts', imports: ['../../ports/src/b.js'] }],
    });

    expect(checkBoundaries([domain])).toEqual([
      {
        packageName: '@kotelo/domain',
        rule: 'package-encapsulation',
        detail: 'packages/domain/src/a.ts reaches outside its package with ../../ports/src/b.js',
      },
    ]);
  });

  it('rejects dependency cycles', () => {
    const first = buildPackage({
      name: '@kotelo/a',
      directory: 'packages/a',
      workspaceDependencies: ['@kotelo/b'],
    });
    const second = buildPackage({
      name: '@kotelo/b',
      directory: 'packages/b',
      workspaceDependencies: ['@kotelo/a'],
    });

    expect(checkBoundaries([first, second])).toContainEqual({
      packageName: '@kotelo/a',
      rule: 'no-cycles',
      detail: '@kotelo/a -> @kotelo/b -> @kotelo/a',
    });
  });
});
