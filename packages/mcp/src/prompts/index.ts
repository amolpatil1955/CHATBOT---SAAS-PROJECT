import { conversationRepository } from '@chatbot-pro/conversation';
import { search } from '@chatbot-pro/core/retrieval';

import type { McpPromptDef } from '../types';

const answerFromKnowledge: McpPromptDef = {
  name: 'answer_from_knowledge',
  description: 'Answer a question strictly from the store knowledge base, with citations.',
  arguments: [{ name: 'question', description: 'The question to answer', required: true }],
  async build(args, ctx) {
    const question = String(args.question ?? '').trim();
    const response = await search(question, { storeId: ctx.storeId, topK: 5 });
    return {
      description: 'Grounded answer from the knowledge base',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              'Answer the question using ONLY the context below. Cite sources with [n]. ' +
              "If the answer is not in the context, say you couldn't find it.\n\n" +
              `Context:\n${response.context || '(no relevant context found)'}\n\nQuestion: ${question}`,
          },
        },
      ],
    };
  },
};

const summarizeConversation: McpPromptDef = {
  name: 'summarize_conversation',
  description: 'Summarize a stored customer conversation into a few bullet points.',
  arguments: [{ name: 'conversationId', description: 'The conversation id', required: true }],
  async build(args, ctx) {
    const id = String(args.conversationId ?? '').trim();
    const conversation = await conversationRepository.get(id, ctx.storeId);
    if (!conversation) throw new Error('Conversation not found.');
    const messages = await conversationRepository.getMessages(id, { order: 'asc' });
    const transcript = messages.map((message) => `${message.role}: ${message.content}`).join('\n');
    return {
      description: 'Conversation summary',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Summarize this support conversation in 3–5 concise bullet points, noting any unresolved issues:\n\n${transcript}`,
          },
        },
      ],
    };
  },
};

export const MCP_PROMPTS: McpPromptDef[] = [answerFromKnowledge, summarizeConversation];

export function getPrompt(name: string): McpPromptDef | undefined {
  return MCP_PROMPTS.find((prompt) => prompt.name === name);
}
