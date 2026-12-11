import { posix } from 'node:path';
import ts from 'typescript';

export interface SourceFile {
  readonly path: string;
  readonly imports: readonly string[];
}

export interface SourcePackage {
  readonly name: string;
  readonly directory: string;
  readonly workspaceDependencies: readonly string[];
  readonly files: readonly SourceFile[];
}

export interface BoundaryViolation {
  readonly packageName: string;
  readonly rule:
    'allowed-dependencies' | 'declared-dependencies' | 'package-encapsulation' | 'no-cycles';
  readonly detail: string;
}

const scope = '@kotelo/';
const toolingPackages = new Set(['@kotelo/config', '@kotelo/tools']);

const fixedRules = new Map<string, readonly string[]>([
  ['@kotelo/domain', []],
  ['@kotelo/ports', ['@kotelo/domain']],
  ['@kotelo/use-cases', ['@kotelo/domain', '@kotelo/ports']],
  ['@kotelo/module-sdk', ['@kotelo/domain', '@kotelo/ports']],
]);

const moduleDependencies = ['@kotelo/module-sdk', '@kotelo/ui'];

export const extractImports = (content: string): string[] =>
  ts.preProcessFile(content, true, true).importedFiles.map((file) => file.fileName);

const packageNameOf = (specifier: string): string => {
  const [first = '', second = ''] = specifier.split('/');
  return first.startsWith('@') ? `${first}/${second}` : first;
};

const isAllowed = (source: SourcePackage, dependency: string): boolean => {
  if (toolingPackages.has(dependency)) {
    return true;
  }
  if (dependency.startsWith(`${scope}adapters-`) && !source.directory.startsWith('apps/')) {
    return false;
  }
  if (source.directory.startsWith('modules/')) {
    return moduleDependencies.includes(dependency);
  }
  const allowed = fixedRules.get(source.name);
  return allowed === undefined || allowed.includes(dependency);
};

const dependencyViolations = (source: SourcePackage): BoundaryViolation[] =>
  source.workspaceDependencies
    .filter((dependency) => !isAllowed(source, dependency))
    .map((dependency) => ({
      packageName: source.name,
      rule: 'allowed-dependencies',
      detail: `${source.name} must not depend on ${dependency}`,
    }));

const importViolations = (source: SourcePackage): BoundaryViolation[] =>
  source.files.flatMap((file) =>
    file.imports.flatMap((specifier): BoundaryViolation[] => {
      if (specifier.startsWith('.')) {
        const target = posix.normalize(posix.join(posix.dirname(file.path), specifier));
        return target.startsWith(`${source.directory}/`)
          ? []
          : [
              {
                packageName: source.name,
                rule: 'package-encapsulation',
                detail: `${file.path} reaches outside its package with ${specifier}`,
              },
            ];
      }
      const dependency = packageNameOf(specifier);
      const isUndeclared =
        dependency.startsWith(scope) &&
        dependency !== source.name &&
        !source.workspaceDependencies.includes(dependency);
      return isUndeclared
        ? [
            {
              packageName: source.name,
              rule: 'declared-dependencies',
              detail: `${file.path} imports undeclared ${dependency}`,
            },
          ]
        : [];
    }),
  );

const cycleViolations = (packages: readonly SourcePackage[]): BoundaryViolation[] => {
  const graph = new Map(packages.map((source) => [source.name, source.workspaceDependencies]));
  const reported = new Set<string>();
  const violations: BoundaryViolation[] = [];
  const walk = (start: string, current: string, path: readonly string[]): void => {
    for (const next of graph.get(current) ?? []) {
      if (next === start) {
        const cycle = [...path, next];
        const key = [...new Set(cycle)].sort().join(',');
        if (!reported.has(key)) {
          reported.add(key);
          violations.push({ packageName: start, rule: 'no-cycles', detail: cycle.join(' -> ') });
        }
      } else if (!path.includes(next)) {
        walk(start, next, [...path, next]);
      }
    }
  };
  packages.forEach((source) => {
    walk(source.name, source.name, [source.name]);
  });
  return violations;
};

export const checkBoundaries = (packages: readonly SourcePackage[]): BoundaryViolation[] => [
  ...packages.flatMap(dependencyViolations),
  ...packages.flatMap(importViolations),
  ...cycleViolations(packages),
];
