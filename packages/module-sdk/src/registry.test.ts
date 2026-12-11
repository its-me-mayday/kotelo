import { describe, expect, it } from 'vitest';
import { defineModule } from './manifest.js';
import { createRegistry, parseEnabled } from './registry.js';

const home = defineModule({
  id: 'home',
  name: 'Home',
  version: '1.0.0',
  requires: ['core.documents', 'core.deadlines'],
  provides: {
    capabilities: ['home.contracts'],
    documentKinds: ['contract'],
    aiTools: [{ name: 'home.list', description: 'Lists contracts' }],
  },
});

const work = defineModule({
  id: 'work',
  name: 'Work',
  version: '0.1.0',
  uses: ['home.contracts', 'work.payslips'],
  provides: { capabilities: ['work.payslips'], documentKinds: ['payslip'] },
});

const build = (enabled: readonly string[], modules = [home, work], core?: readonly string[]) =>
  createRegistry({ modules, enabled, ...(core === undefined ? {} : { core }) });

describe('defineModule', () => {
  it('fills what a module leaves out', () => {
    const bare = defineModule({ id: 'x', name: 'X', version: '1.0.0' });
    expect(bare.requires).toEqual([]);
    expect(bare.uses).toEqual([]);
    expect(bare.provides).toEqual({
      capabilities: [],
      documentKinds: [],
      tables: [],
      aiTools: [],
      events: [],
    });
    expect(bare.sdk).toBe(1);
  });
});

describe('createRegistry', () => {
  it('enables the chosen modules and answers about them', () => {
    const result = build(['home']);
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const registry = result.value;
    expect(registry.enabled.map((manifest) => manifest.id)).toEqual(['home']);
    expect(registry.isEnabled('home')).toBe(true);
    expect(registry.isEnabled('work')).toBe(false);
    expect(registry.has('home.contracts')).toBe(true);
    expect(registry.has('work.payslips')).toBe(false);
    expect(registry.has('core.documents')).toBe(true);
    expect(registry.providers('home.contracts')).toHaveLength(1);
    expect(registry.documentKinds()).toEqual(['contract']);
    expect(registry.aiTools()).toEqual([
      { name: 'home.list', description: 'Lists contracts', module: 'home' },
    ]);
  });

  it('works with no module at all', () => {
    const result = build([]);
    expect(result.ok && result.value.enabled).toEqual([]);
    expect(result.ok && result.value.documentKinds()).toEqual([]);
  });

  it('reports what an enabled module would miss without being broken by it', () => {
    const result = build(['work']);
    expect(result.ok && result.value.missing('work')).toEqual(['home.contracts']);
    expect(result.ok && result.value.missing('ghost')).toEqual([]);
  });

  it('ignores repeated ids', () => {
    const result = build(['home', 'home']);
    expect(result.ok && result.value.enabled).toHaveLength(1);
  });

  it('rejects unknown modules', () => {
    const result = build(['ghost']);
    expect(result).toEqual({ ok: false, error: [{ kind: 'unknown', id: 'ghost' }] });
  });

  it('rejects duplicate manifests', () => {
    const result = build(['home'], [home, home]);
    expect(!result.ok && result.error).toContainEqual({ kind: 'duplicate', id: 'home' });
  });

  it('rejects another SDK generation', () => {
    const future = { ...home, sdk: 2 };
    const result = build(['home'], [future]);
    expect(result).toEqual({
      ok: false,
      error: [{ kind: 'incompatible', id: 'home', sdk: 2 }],
    });
  });

  it('rejects versions that are not semver', () => {
    const odd = { ...home, version: 'next' };
    const result = build(['home'], [odd]);
    expect(result).toEqual({
      ok: false,
      error: [{ kind: 'invalid-version', id: 'home', version: 'next' }],
    });
  });

  it('rejects a module that needs a core capability that is not there', () => {
    const result = build(['home'], [home], ['core.documents']);
    expect(result).toEqual({
      ok: false,
      error: [{ kind: 'missing-core', id: 'home', capability: 'core.deadlines' }],
    });
  });

  it('rejects two modules claiming the same capability', () => {
    const rival = defineModule({
      id: 'rival',
      name: 'Rival',
      version: '1.0.0',
      provides: { capabilities: ['home.contracts'] },
    });
    const result = build(['home', 'rival'], [home, rival]);
    expect(result).toEqual({
      ok: false,
      error: [{ kind: 'capability-clash', capability: 'home.contracts', ids: ['home', 'rival'] }],
    });
  });
});

describe('parseEnabled', () => {
  it('enables everything when nothing is configured', () => {
    expect(parseEnabled(undefined, [home, work])).toEqual(['home', 'work']);
  });

  it('reads a comma separated list', () => {
    expect(parseEnabled(' home, ,work ', [home, work])).toEqual(['home', 'work']);
    expect(parseEnabled('', [home, work])).toEqual([]);
  });
});
