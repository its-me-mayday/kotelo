import { defineModule } from '@kotelo/module-sdk';

export const homeModule = defineModule({
  id: 'home',
  name: 'Home',
  version: '1.0.0',
  requires: ['core.identity', 'core.documents', 'core.deadlines', 'core.ai'],
  provides: {
    capabilities: ['home.contracts', 'home.homes'],
    documentKinds: ['contract'],
    tables: ['homes', 'contracts'],
    aiTools: [{ name: 'home.contracts', description: 'Contracts and homes of the family' }],
  },
});
