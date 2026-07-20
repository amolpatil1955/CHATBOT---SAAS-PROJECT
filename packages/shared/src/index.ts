/**
 * @chatbot-pro/shared — cross-cutting primitives for the whole monorepo.
 *
 * Prefer importing from the granular subpaths (e.g. `@chatbot-pro/shared/env`)
 * so tree-shaking and boundaries stay clean; this barrel is a convenience.
 */
export * from './types';
export * from './constants';
export * from './utils';
export * from './errors';
export * from './env';
export * from './logger';
export * from './rbac';
export * from './observability';
