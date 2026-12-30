import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** As dependências apontam sempre para dentro: apresentação e infraestrutura → aplicação → domínio. */
const forbid = (files, group, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ group, message }] }] },
});

export default tseslint.config(
  { ignores: ['**/dist', '**/data', '**/node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['**/*.tsx', 'apps/web/**/*.ts'], ...reactHooks.configs.flat['recommended-latest'] },
  forbid(
    ['apps/api/src/domain/**'],
    [
      '**/application/**',
      '**/infrastructure/**',
      '**/presentation/**',
      '**/main/**',
      'node:*',
      'fastify*',
      'zod',
      '@sanmoove/*',
    ],
    'O domínio não depende de nenhuma outra camada.',
  ),
  forbid(
    ['apps/api/src/application/**'],
    [
      '**/infrastructure/**',
      '**/presentation/**',
      '**/main/**',
      'node:*',
      'fastify*',
      'zod',
      '@sanmoove/*',
    ],
    'A aplicação só conhece o domínio e as próprias portas.',
  ),
  forbid(
    ['apps/api/src/infrastructure/**'],
    ['**/presentation/**', '**/main/**', 'fastify*'],
    'A infraestrutura só implementa portas da aplicação.',
  ),
  forbid(
    ['apps/api/src/presentation/**'],
    ['**/infrastructure/**', '**/main/**'],
    'A apresentação usa os serviços que recebe do main.',
  ),
  forbid(
    ['packages/ui-kit/src/**'],
    ['@sanmoove/*', 'react-router', '@tanstack/*'],
    'O UI Kit não conhece regras nem rotas da loja.',
  ),
);
