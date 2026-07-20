import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Nav hrefs come from data-driven config; branded typed routes add friction
  // without benefit here, so keep Link href as plain strings.
  typedRoutes: false,
  // Self-contained server output for lean container/Node deploys. Opt-in via
  // BUILD_STANDALONE=true (Docker/prod); off by default so local Windows builds
  // don't hit the standalone file-tracing symlink step (EPERM without admin).
  ...(process.env.BUILD_STANDALONE === 'true' ? { output: 'standalone' as const } : {}),
  // Tree-shake large barrel imports (icons, fonts) so only used symbols ship.
  experimental: {
    optimizePackageImports: ['lucide-react', 'geist', '@chatbot-pro/ui'],
  },
  compiler: {
    // Strip debug logging from production client bundles (keep warn/error).
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  images: {
    // Prefer modern formats; merchant/product images arrive over HTTPS.
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
  },
  // Transpile the workspace packages that ship raw TypeScript/TSX.
  transpilePackages: [
    '@chatbot-pro/ui',
    '@chatbot-pro/shared',
    '@chatbot-pro/core',
    '@chatbot-pro/database',
    '@chatbot-pro/firecrawl',
    '@chatbot-pro/ai',
    '@chatbot-pro/rag',
    '@chatbot-pro/search',
    '@chatbot-pro/jobs',
    '@chatbot-pro/events',
    '@chatbot-pro/agent',
    '@chatbot-pro/conversation',
    '@chatbot-pro/shopify',
    '@chatbot-pro/mcp',
  ],
  // Prisma's client ships a native query engine + generated code that must not
  // be bundled — Next requires it from node_modules at runtime instead. The
  // Anthropic SDK is a Node library best left external to the server bundle.
  serverExternalPackages: ['@prisma/client', '.prisma/client', '@anthropic-ai/sdk'],
  // Response headers for paths the edge middleware deliberately skips (static
  // assets + the cross-origin widget embed bundle, which middleware excludes).
  async headers() {
    return [
      {
        // The embeddable widget script is loaded cross-origin by merchant sites.
        source: '/widget/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Access-Control-Allow-Origin', value: '*' },
          // Hashed, immutable build artifact — cache hard at the edge/CDN.
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
