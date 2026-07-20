import { envSchema, validateEnv } from '@chatbot-pro/shared/env';

/**
 * Validated, typed environment for the dashboard.
 *
 * Import this instead of touching `process.env` directly so a misconfigured
 * deploy fails at boot with a clear message. Server-only: do not import from
 * Client Components — only `NEXT_PUBLIC_*` values are safe in the browser.
 */
export const env = validateEnv(envSchema);


# ============================================================================
# ChatBot Pro AI — Environment
# ----------------------------------------------------------------------------
# Copy to `.env` and fill in real values:  cp .env.example .env
# Validated at boot against the Zod schema in packages/shared/src/env/schema.ts.
# Defaults below match the local Docker Compose stack.
# ============================================================================

# ── Runtime ─────────────────────────────────────────────────────────────────
NODE_ENV="development"
LOG_LEVEL="info"

# ── Datastores (match docker-compose.yml) ───────────────────────────────────
DATABASE_URL="postgresql://chatbot:chatbot@localhost:5433/chatbot_pro?schema=public"

# Non-pooled URL used by Prisma migrations (same as DATABASE_URL in local dev).
DIRECT_URL="postgresql://chatbot:chatbot@localhost:5433/chatbot_pro?schema=public"
REDIS_URL="redis://localhost:6379"

# ── Object storage (MinIO in dev, S3 in prod) ───────────────────────────────
S3_ENDPOINT="http://localhost:9000"
S3_REGION="us-east-1"
S3_ACCESS_KEY_ID="minioadmin"
S3_SECRET_ACCESS_KEY="minioadmin"
S3_BUCKET="chatbot-pro"
S3_FORCE_PATH_STYLE="true"

# ── Auth / security ─────────────────────────────────────────────────────────
# 32+ char random string, e.g. `openssl rand -base64 32`
AUTH_SECRET="583b7ce570f83e847c99cc3691281b48ebf1d2d2afa5e3cd3d40169b1e8f71d9"
# 32-byte key as 64 hex chars, e.g. `openssl rand -hex 32`
ENCRYPTION_KEY="384891811bf1c40a1d640a576efdaac7115a07872ee10abb1455317d654920d8"

# ── AI providers ────────────────────────────────────────────────────────────
ANTHROPIC_API_KEY="sk-ant-..."
OPENAI_API_KEY=""
GROQ_API_KEY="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"


# ── Shopify ─────────────────────────────────────────────────────────────────
SHOPIFY_API_KEY="dummy"
SHOPIFY_API_SECRET="dummy"
SHOPIFY_APP_URL="https://localhost:3001"
SHOPIFY_SCOPES="read_products,read_content,write_content"
SHOPIFY_WEBHOOK_SECRET="dummy"

# ── Public (browser-exposed) ────────────────────────────────────────────────

NEXT_PUBLIC_APP_URL="http://localhost:3000"
NEXT_PUBLIC_API_URL="http://localhost:3000/api"
NEXT_PUBLIC_WIDGET_URL="http://localhost:5173"

POSTGRES_PORT=5433
EMBEDDING_PROVIDER=deterministic

# Firecrawl — website ingestion engine. When unset, an offline fixture is used.

FIRECRAWL_API_KEY="fc-a1787a882cad4c31988d9cf975b6e960"
