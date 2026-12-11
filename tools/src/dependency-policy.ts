export interface PackageManifest {
  readonly name: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
  readonly peerDependencies?: Readonly<Record<string, string>>;
}

export interface AllowedDependency {
  readonly name: string;
  readonly reason: string;
}

export interface DependencyPolicyResult {
  readonly violations: readonly string[];
  readonly unused: readonly string[];
}

export const externalDependencies = (manifest: PackageManifest): string[] => {
  const all = {
    ...manifest.dependencies,
    ...manifest.devDependencies,
    ...manifest.peerDependencies,
  };
  return Object.entries(all)
    .filter(([, version]) => !version.startsWith('workspace:'))
    .map(([name]) => name)
    .sort();
};

export const checkDependencyPolicy = (
  manifests: readonly PackageManifest[],
  allowlist: readonly AllowedDependency[],
): DependencyPolicyResult => {
  const allowed = new Set(allowlist.map((entry) => entry.name));
  const used = new Set(manifests.flatMap(externalDependencies));
  return {
    violations: manifests.flatMap((manifest) =>
      externalDependencies(manifest)
        .filter((name) => !allowed.has(name))
        .map((name) => `${manifest.name} uses ${name}, which is not in the dependency allowlist`),
    ),
    unused: allowlist.map((entry) => entry.name).filter((name) => !used.has(name)),
  };
};
