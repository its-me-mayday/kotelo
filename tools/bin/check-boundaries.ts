import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkBoundaries, extractImports, type SourcePackage } from '../src/boundaries.ts';
import { listSourceFiles, listWorkspacePackages } from '../src/workspace.ts';

const root = process.cwd();

const sourcePackages = listWorkspacePackages(root).map(
  ({ directory, manifest }): SourcePackage => ({
    name: manifest.name,
    directory,
    workspaceDependencies: Object.entries({
      ...manifest.dependencies,
      ...manifest.devDependencies,
      ...manifest.peerDependencies,
    })
      .filter(([, version]) => version.startsWith('workspace:'))
      .map(([name]) => name),
    files: listSourceFiles(root, join(directory, 'src')).map((path) => ({
      path,
      imports: extractImports(readFileSync(path, 'utf8')),
    })),
  }),
);

const violations = checkBoundaries(sourcePackages);

violations.forEach(({ rule, detail }) => {
  process.stderr.write(`${rule}: ${detail}\n`);
});

if (violations.length > 0) {
  process.stderr.write(`${String(violations.length)} boundary violation(s)\n`);
  process.exit(1);
}

process.stdout.write(
  `boundaries: ${String(sourcePackages.length)} packages respect the architecture\n`,
);
