import { readFileSync } from 'node:fs';
import { findComments } from '../src/comments.ts';
import { listSourceFiles, workspaceRoots } from '../src/workspace.ts';

const root = process.cwd();
const findings = [...workspaceRoots, 'tools']
  .flatMap((directory) => listSourceFiles(root, directory))
  .flatMap((file) => findComments(file, readFileSync(file, 'utf8')));

findings.forEach(({ file, line, text }) => {
  process.stderr.write(`${file}:${String(line)} ${text}\n`);
});

if (findings.length > 0) {
  process.stderr.write(
    `${String(findings.length)} comment(s) found: source code must not contain comments\n`,
  );
  process.exit(1);
}

process.stdout.write('comments: none found\n');
