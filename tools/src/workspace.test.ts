import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { listSourceFiles, listWorkspacePackages } from './workspace.ts';

const write = (root: string, path: string, content: string): void => {
  const absolute = join(root, path);
  mkdirSync(join(absolute, '..'), { recursive: true });
  writeFileSync(absolute, content);
};

describe('workspace', () => {
  let root = '';

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'kotelo-workspace-'));
    write(root, 'packages/domain/package.json', '{"name":"@kotelo/domain"}');
    write(root, 'packages/domain/src/email.ts', 'export {};');
    write(root, 'packages/domain/src/email.d.ts', 'export {};');
    write(root, 'packages/domain/src/readme.md', '# readme');
    write(root, 'packages/domain/dist/email.js', 'export {};');
    write(root, 'packages/domain/.next/server/page.js', 'export {};');
    write(root, 'packages/notes/readme.md', '# not a package');
    write(root, 'tools/package.json', '{"name":"@kotelo/tools"}');
  });

  it('lists packages that have a manifest, including tools', () => {
    const packages = listWorkspacePackages(root);

    expect(packages).toEqual([
      { directory: 'packages/domain', manifest: { name: '@kotelo/domain' } },
      { directory: 'tools', manifest: { name: '@kotelo/tools' } },
    ]);
  });

  it('lists source files and skips build output, declarations and other files', () => {
    expect(listSourceFiles(root, 'packages/domain')).toEqual(['packages/domain/src/email.ts']);
  });

  it('returns no files for a missing directory', () => {
    expect(listSourceFiles(root, 'apps')).toEqual([]);
  });
});
