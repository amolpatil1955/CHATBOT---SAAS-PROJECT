import { vitePlugin as remix } from '@remix-run/dev';
import { defineConfig } from 'vite';

/**
 * Remix + Vite config for the embedded Shopify app. The Shopify CLI
 * (`shopify app dev`) wraps this with tunneling and app config.
 */
export default defineConfig({
  server: {
    port: 3001,
  },
  plugins: [
    remix({
      ignoredRouteFiles: ['**/.*'],
      future: {
        v3_fetcherPersist: true,
        v3_relativeSplatPath: true,
        v3_throwAbortReason: true,
        v3_singleFetch: true,
        v3_lazyRouteDiscovery: true,
      },
    }),
  ],
});
