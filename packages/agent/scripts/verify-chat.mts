/**
 * Offline demonstration of grounded answer generation — no DB, no API keys.
 * Builds a prompt from synthetic retrieval context, streams a grounded answer
 * from the offline provider, and shows the no-context path. Run ad-hoc:
 *
 *   pnpm --filter @chatbot-pro/agent verify:chat
 */
import { estimateCostUsd, GroundedFallbackChatProvider } from '@chatbot-pro/ai';

import { defaultAgentConfig } from '../src/config';
import { buildPrompt } from '../src/prompt-builder';

import type { TokenUsage } from '@chatbot-pro/ai';

const agent = defaultAgentConfig();

const context = [
  '[1] Financing (https://harrisluxuryrealty.com/financing)\nWe partner with premier lenders to offer competitive mortgage rates and fast pre-approval. Pre-approval typically takes 48 hours and strengthens your offer.',
  '[2] Buying Guide (https://harrisluxuryrealty.com/buying)\nA financing checklist covers budget, lender options, and closing costs.',
].join('\n\n');

const prompt = buildPrompt({ agent, context, hasContext: true });
console.warn(`=== SYSTEM PROMPT (${prompt.version} / ${prompt.hash}) ===`);
console.warn(prompt.system);

const provider = new GroundedFallbackChatProvider();
const question = 'What financing options are available?';

let usage: TokenUsage = { inputTokens: 0, outputTokens: 0 };
let deltas = 0;
let answer = '';
for await (const event of provider.stream({
  model: agent.model,
  system: prompt.system,
  messages: [{ role: 'user', content: question }],
})) {
  if (event.type === 'delta') {
    deltas += 1;
    answer += event.text;
  } else {
    usage = event.usage;
  }
}

console.warn(`\n=== STREAMED ANSWER (${deltas} chunks, offline grounded) ===`);
console.warn(`Q: ${question}`);
console.warn(`A: ${answer}`);

const cost = estimateCostUsd(agent.model, usage);
console.warn(
  `\ntokens in/out: ${usage.inputTokens}/${usage.outputTokens} · est cost $${cost.totalCostUsd.toFixed(6)}`,
);

const noContext = buildPrompt({ agent, context: '', hasContext: false });
const refusal = await provider.complete({
  model: agent.model,
  system: noContext.system,
  messages: [{ role: 'user', content: 'What is the airspeed velocity of an unladen swallow?' }],
});
console.warn('\n=== NO-CONTEXT PATH (grounded refusal) ===');
console.warn(refusal.content);
