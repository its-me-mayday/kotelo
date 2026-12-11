import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export const koteloEslint = (tsconfigRootDir) =>
  tseslint.config(
    { ignores: ['dist/**', 'coverage/**', '*.config.js', '*.config.ts'] },
    js.configs.recommended,
    ...tseslint.configs.strictTypeChecked,
    ...tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
      rules: {
        '@typescript-eslint/consistent-type-imports': 'error',
        '@typescript-eslint/explicit-module-boundary-types': 'error',
        '@typescript-eslint/no-explicit-any': 'error',
        'no-console': 'error',
        eqeqeq: 'error',
      },
    },
  );
