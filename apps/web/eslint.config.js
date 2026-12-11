import { koteloEslint } from '@kotelo/config/eslint';

export default [
  { ignores: ['.next/**', 'next-env.d.ts', 'next.config.ts'] },
  ...koteloEslint(import.meta.dirname),
  {
    files: ['**/*.tsx'],
    rules: { '@typescript-eslint/explicit-module-boundary-types': 'off' },
  },
];
