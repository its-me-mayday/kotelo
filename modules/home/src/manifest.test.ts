import { createRegistry } from '@kotelo/module-sdk';
import { describe, expect, it } from 'vitest';
import { homeModule } from './manifest.js';

describe('homeModule', () => {
  it('registers against the core on its own', () => {
    const result = createRegistry({ modules: [homeModule], enabled: ['home'] });
    expect(result.ok && result.value.has('home.contracts')).toBe(true);
    expect(result.ok && result.value.documentKinds()).toEqual(['contract']);
  });

  it('leaves no trace when it is switched off', () => {
    const result = createRegistry({ modules: [homeModule], enabled: [] });
    expect(result.ok && result.value.has('home.contracts')).toBe(false);
    expect(result.ok && result.value.isEnabled('home')).toBe(false);
  });
});
