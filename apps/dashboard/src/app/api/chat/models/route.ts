import { CHAT_MODELS } from '@chatbot-pro/ai';
import { DEFAULT_CHAT_MODEL } from '@chatbot-pro/shared/constants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** List selectable chat models and which providers have live credentials. */
export function GET(): Response {
  const anthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  const openai = Boolean(process.env.OPENAI_API_KEY);

  const models = CHAT_MODELS.map((model) => ({
    ...model,
    available:
      model.provider === 'anthropic' ? anthropic : model.provider === 'openai' ? openai : true,
  }));

  return Response.json(
    {
      models,
      defaultModel: DEFAULT_CHAT_MODEL,
      providers: { anthropic, openai },
      /** When neither provider key is set, answers come from the offline grounded fallback. */
      offline: !anthropic && !openai,
    },
    // Near-static list; safe to cache and revalidate in the background.
    {
      headers: {
        'cache-control': 'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400',
      },
    },
  );
}
