import tseslint from 'typescript-eslint'

// Gate G2: lint sem erro nem warning em api/.
// - `any` explícito é erro (nunca use `any` para "destravar" o TypeScript).
// - variável/import não usado é erro.
// Supressões (`eslint-disable`, `@ts-ignore`, etc.) são proibidas em api/src
// e web/src — o gate as detecta e falha (ver scripts/gates.mjs).
export default tseslint.config(
  { ignores: ['node_modules', 'dist'] },
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.ts', 'prisma/**/*.ts', 'test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
)
