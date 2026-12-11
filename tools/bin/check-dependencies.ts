import { readFileSync } from 'node:fs';
import { checkDependencyPolicy, type AllowedDependency } from '../src/dependency-policy.ts';
import { listWorkspacePackages, readManifest } from '../src/workspace.ts';

const root = process.cwd();
const allowlist = JSON.parse(
  readFileSync('security/dependency-allowlist.json', 'utf8'),
) as AllowedDependency[];
const manifests = [
  readManifest('package.json'),
  ...listWorkspacePackages(root).map(({ manifest }) => manifest),
];

const { violations, unused } = checkDependencyPolicy(manifests, allowlist);

unused.forEach((name) => {
  process.stderr.write(`allowlist entry ${name} is not used: remove it\n`);
});
violations.forEach((violation) => {
  process.stderr.write(`${violation}\n`);
});

if (violations.length > 0 || unused.length > 0) {
  process.exit(1);
}

process.stdout.write(`dependencies: ${String(allowlist.length)} approved direct dependencies\n`);
