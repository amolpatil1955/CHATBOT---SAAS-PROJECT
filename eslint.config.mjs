import { config } from '@chatbot-pro/eslint-config/base';

/**
 * Root ESLint config — lints repo-level scripts and config files.
 * Each app/package ships its own `eslint.config.js` extending the shared presets.
 *
 * @type {import("eslint").Linter.Config[]}
 */
export default [
  ...config,
  {
    ignores: ['apps/**', 'packages/**', 'tooling/**'],
  },
];
