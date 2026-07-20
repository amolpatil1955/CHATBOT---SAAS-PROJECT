import { config as base } from '@chatbot-pro/eslint-config/base';
import globals from 'globals';

/** @type {import("eslint").Linter.Config[]} */
export default [
  ...base,
  {
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
  {
    ignores: ['dist/**', 'vite.config.ts'],
  },
];
