import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { externalDependencies } from '../src/dependency-policy.ts';
import { renderReport, type CoverageSummary, type PackageQuality } from '../src/report.ts';
import { listWorkspacePackages } from '../src/workspace.ts';
import { loadAiUsage } from './load-ai-usage.ts';
import { runAudit } from './run-audit.ts';

interface IstanbulTotal {
  readonly total: Record<keyof CoverageSummary, { readonly pct: number }>;
}

const root = process.cwd();
const output = join(root, 'reports');

spawnSync('pnpm', ['-r', '--no-bail', 'run', 'test:coverage'], { stdio: 'inherit' });

rmSync(output, { recursive: true, force: true });
mkdirSync(output, { recursive: true });

const packages = listWorkspacePackages(root).map(({ directory, manifest }): PackageQuality => {
  const coverageDirectory = join(root, directory, 'coverage');
  const summaryFile = join(coverageDirectory, 'coverage-summary.json');
  const slug = directory.replaceAll('/', '-');
  if (!existsSync(summaryFile)) {
    return {
      name: manifest.name,
      directory,
      externalDependencies: externalDependencies(manifest),
      coverage: undefined,
      coverageLink: undefined,
    };
  }
  const { total } = JSON.parse(readFileSync(summaryFile, 'utf8')) as IstanbulTotal;
  cpSync(coverageDirectory, join(output, 'coverage', slug), { recursive: true });
  return {
    name: manifest.name,
    directory,
    externalDependencies: externalDependencies(manifest),
    coverage: {
      lines: total.lines.pct,
      statements: total.statements.pct,
      functions: total.functions.pct,
      branches: total.branches.pct,
    },
    coverageLink: `coverage/${slug}/index.html`,
  };
});

const installed = spawnSync('pnpm', ['ls', '-r', '--depth', 'Infinity', '--parseable'], {
  encoding: 'utf8',
});

const html = renderReport({
  generatedAt: new Date().toISOString(),
  installedPackages: new Set(installed.stdout.split('\n').filter(Boolean)).size,
  packages,
  audit: runAudit(),
  ai: await loadAiUsage(),
});

writeFileSync(join(output, 'index.html'), html);
process.stdout.write(`report: ${join(output, 'index.html')}\n`);
