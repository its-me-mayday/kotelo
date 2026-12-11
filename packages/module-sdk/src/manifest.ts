export const sdkVersion = 1;

export const coreCapabilities = [
  'core.identity',
  'core.documents',
  'core.deadlines',
  'core.knowledge',
  'core.ai',
] as const;

export type CoreCapability = (typeof coreCapabilities)[number];

export interface AiToolSpec {
  readonly name: string;
  readonly description: string;
}

export interface ModuleProvides {
  readonly capabilities: readonly string[];
  readonly documentKinds: readonly string[];
  readonly tables: readonly string[];
  readonly aiTools: readonly AiToolSpec[];
  readonly events: readonly string[];
}

export interface ModuleManifest {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly sdk: number;
  readonly requires: readonly CoreCapability[];
  readonly uses: readonly string[];
  readonly provides: ModuleProvides;
}

export interface ModuleDeclaration {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly requires?: readonly CoreCapability[];
  readonly uses?: readonly string[];
  readonly provides?: Partial<ModuleProvides>;
}

export const defineModule = (declaration: ModuleDeclaration): ModuleManifest => ({
  id: declaration.id,
  name: declaration.name,
  version: declaration.version,
  sdk: sdkVersion,
  requires: declaration.requires ?? [],
  uses: declaration.uses ?? [],
  provides: {
    capabilities: declaration.provides?.capabilities ?? [],
    documentKinds: declaration.provides?.documentKinds ?? [],
    tables: declaration.provides?.tables ?? [],
    aiTools: declaration.provides?.aiTools ?? [],
    events: declaration.provides?.events ?? [],
  },
});
