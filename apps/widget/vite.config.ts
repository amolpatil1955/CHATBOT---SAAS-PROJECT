import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vite';

const root = dirname(fileURLToPath(import.meta.url));

/**
 * Builds the single self-contained IIFE embed bundle merchants drop onto their
 * storefront with one <script> tag. The widget core (`@chatbot-pro/widget-sdk`)
 * is bundled in — zero runtime dependencies. Output is written straight into the
 * dashboard's public dir so it's served from the same origin as the widget API.
 *
 *   `pnpm dev`   → local harness (index.html) for development
 *   `pnpm build` → dist bundle at apps/dashboard/public/widget/chatbot-pro-widget.js
 */
export default defineConfig({
  build: {
    outDir: resolve(root, '../dashboard/public/widget'),
    emptyOutDir: false,
    cssCodeSplit: false,
    lib: {
      entry: resolve(root, 'src/embed.ts'),
      name: 'ChatBotProWidgetBundle',
      formats: ['iife'],
      fileName: () => 'chatbot-pro-widget.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
        assetFileNames: 'chatbot-pro-widget.[ext]',
      },
    },
  },
});
