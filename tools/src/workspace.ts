import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import type { PackageManifest } from './dependency-policy.ts';

export const workspaceRoots = ['apps', 'packages', 'modules'] as const;

export interface WorkspacePackage {
  readonly directory: string;
  readonly manifest: PackageManifest;
}

const ignoredDirectories = new Set([
  'node_modules',
  'dist',
  'coverage',
  '.turbo',
  '.next',
  'reports',
]);
const sourceExtensions = new Set(['.ts', '.tsx', '.js', '.mjs', '.cjs', '.jsx']);

export const readManifest = (path: string): PackageManifest =>
  JSON.parse(readFileSync(path, 'utf8')) as PackageManifest;

export const listWorkspacePackages = (root: string): WorkspacePackage[] => {
  const nested = workspaceRoots.flatMap((workspaceRoot) => {
    const base = join(root, workspaceRoot);
    return existsSync(base)
      ? readdirSync(base, { withFileTypes: true })
          .filter((entry) => entry.isDirectory())
          .map((entry) => join(workspaceRoot, entry.name))
      : [];
  });
  return [...nested, 'tools']
    .filter((directory) => existsSync(join(root, directory, 'package.json')))
    .map((directory) => ({
      directory,
      manifest: readManifest(join(root, directory, 'package.json')),
    }));
};

export const listSourceFiles = (root: string, directory: string): string[] => {
  const absolute = join(root, directory);
  if (!existsSync(absolute)) {
    return [];
  }
  return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      return ignoredDirectories.has(entry.name) ? [] : listSourceFiles(root, path);
    }
    const isSource = sourceExtensions.has(extname(entry.name)) && !entry.name.endsWith('.d.ts');
    return isSource ? [path] : [];
  });
};
