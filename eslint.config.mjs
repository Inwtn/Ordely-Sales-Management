import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/.next/**', '**/generated/**', 'apps/web/**'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
  {
    // packages/domain é puro: nenhuma dependência externa nem de outros pacotes do monorepo.
    files: ['packages/domain/src/**/*.ts'],
    ignores: ['**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ regex: '^[^./]', message: 'domain não pode depender de pacotes externos.' }],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/**/*.ts'],
    rules: {
      // Injeção de dependência do Nest lê o tipo do construtor em runtime: `import type` a quebra.
      '@typescript-eslint/consistent-type-imports': 'off',
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: '@ordely/web', message: 'api não importa de web.' }] },
      ],
    },
  },
  {
    // Fora de identity e platform, só o cliente com escopo de organização (ARCHITECTURE.md §5).
    files: ['apps/api/src/modules/**/*.ts'],
    ignores: ['apps/api/src/modules/identity/**', 'apps/api/src/modules/platform/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(prisma\\.service|generated/prisma/client)(\\.js)?$',
              message: 'Use TENANT_PRISMA: o cliente sem escopo é restrito a identity e platform.',
            },
          ],
        },
      ],
    },
  },
);
