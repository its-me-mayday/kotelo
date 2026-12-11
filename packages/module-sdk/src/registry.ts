import { err, ok, type Result } from '@kotelo/domain';
import { coreCapabilities, sdkVersion, type AiToolSpec, type ModuleManifest } from './manifest.js';

export type RegistryProblem =
  | { readonly kind: 'duplicate'; readonly id: string }
  | { readonly kind: 'unknown'; readonly id: string }
  | { readonly kind: 'incompatible'; readonly id: string; readonly sdk: number }
  | { readonly kind: 'invalid-version'; readonly id: string; readonly version: string }
  | { readonly kind: 'missing-core'; readonly id: string; readonly capability: string }
  | {
      readonly kind: 'capability-clash';
      readonly capability: string;
      readonly ids: readonly string[];
    };

export interface Registry {
  readonly enabled: readonly ModuleManifest[];
  isEnabled(id: string): boolean;
  has(capability: string): boolean;
  providers(capability: string): readonly ModuleManifest[];
  documentKinds(): readonly string[];
  aiTools(): readonly (AiToolSpec & { readonly module: string })[];
  missing(id: string): readonly string[];
}

const semver = /^\d+\.\d+\.\d+$/;

export const parseEnabled = (
  value: string | undefined,
  known: readonly ModuleManifest[],
): readonly string[] =>
  value === undefined
    ? known.map((manifest) => manifest.id)
    : value
        .split(',')
        .map((id) => id.trim())
        .filter((id) => id !== '');

export interface RegistryInput {
  readonly modules: readonly ModuleManifest[];
  readonly enabled: readonly string[];
  readonly core?: readonly string[];
}

const duplicatesOf = (values: readonly string[]): string[] =>
  values.filter((value, index) => values.indexOf(value) !== index);

export const createRegistry = (input: RegistryInput): Result<Registry, RegistryProblem[]> => {
  const known = new Map(input.modules.map((manifest) => [manifest.id, manifest]));
  const core = new Set(input.core ?? coreCapabilities);
  const problems: RegistryProblem[] = [
    ...duplicatesOf(input.modules.map((manifest) => manifest.id)).map((id): RegistryProblem => ({
      kind: 'duplicate',
      id,
    })),
  ];
  const chosen: ModuleManifest[] = [];
  [...new Set(input.enabled)].forEach((id) => {
    const manifest = known.get(id);
    if (manifest === undefined) {
      problems.push({ kind: 'unknown', id });
      return;
    }
    if (manifest.sdk !== sdkVersion) {
      problems.push({ kind: 'incompatible', id, sdk: manifest.sdk });
      return;
    }
    if (!semver.test(manifest.version)) {
      problems.push({ kind: 'invalid-version', id, version: manifest.version });
      return;
    }
    const absent = manifest.requires.filter((capability) => !core.has(capability));
    absent.forEach((capability) => problems.push({ kind: 'missing-core', id, capability }));
    if (absent.length === 0) {
      chosen.push(manifest);
    }
  });
  const provided = chosen.flatMap((manifest) =>
    manifest.provides.capabilities.map((capability) => ({ capability, id: manifest.id })),
  );
  [...new Set(duplicatesOf(provided.map((entry) => entry.capability)))].forEach((capability) => {
    problems.push({
      kind: 'capability-clash',
      capability,
      ids: provided.filter((entry) => entry.capability === capability).map((entry) => entry.id),
    });
  });
  if (problems.length > 0) {
    return err(problems);
  }
  const capabilities = new Set([...core, ...provided.map((entry) => entry.capability)]);
  const registry: Registry = {
    enabled: chosen,
    isEnabled: (id) => chosen.some((manifest) => manifest.id === id),
    has: (capability) => capabilities.has(capability),
    providers: (capability) =>
      chosen.filter((manifest) => manifest.provides.capabilities.includes(capability)),
    documentKinds: () => [
      ...new Set(chosen.flatMap((manifest) => manifest.provides.documentKinds)),
    ],
    aiTools: () =>
      chosen.flatMap((manifest) =>
        manifest.provides.aiTools.map((tool) => ({ ...tool, module: manifest.id })),
      ),
    missing: (id) =>
      (known.get(id)?.uses ?? []).filter((capability) => !capabilities.has(capability)),
  };
  return ok(registry);
};
