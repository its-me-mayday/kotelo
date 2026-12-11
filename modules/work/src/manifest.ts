import { defineModule } from '@kotelo/module-sdk';

export const workModule = defineModule({
  id: 'work',
  name: 'Work',
  version: '0.1.0',
  requires: ['core.identity', 'core.documents', 'core.knowledge', 'core.ai'],
  provides: {
    capabilities: ['work.profile'],
    documentKinds: ['payslip', 'employment_contract'],
    aiTools: [{ name: 'work.profile', description: 'Employment facts read from work documents' }],
  },
});
