import { config } from '@chatbot-pro/eslint-config/base';

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...config,
  {
    ignores: ['src/generated/**', 'prisma/migrations/**'],
  },
];
