/**
 * AI Agents client types + design tokens. This is UI scaffolding (types, the
 * accent palette, and the blank-agent template) — the actual agents come from
 * the `/api/agents` endpoints, never from a hard-coded list.
 */

export type AgentStatus = 'active' | 'draft' | 'paused';
export type WidgetPosition = 'right' | 'left';
export type AgentAccent = 'violet' | 'blue' | 'emerald' | 'amber' | 'rose' | 'slate';

export interface AgentWidgetTheme {
  /** Accent color as a hex string so it applies to inline previews. */
  accent: string;
  position: WidgetPosition;
  launcherLabel: string;
  showBranding: boolean;
}

export interface AiAgent {
  id: string;
  name: string;
  description: string;
  status: AgentStatus;
  /** Display name of the active model (kept in sync with `modelId`). */
  model: string;
  modelId: string;
  temperature: number;
  systemPrompt: string;
  greeting: string;
  suggestedQuestions: string[];
  knowledgeSourceIds: string[];
  widget: AgentWidgetTheme;
  conversations: number;
  resolutionRate: number;
  initials: string;
  accent: AgentAccent;
  updatedAt: string;
}

export interface AccentOption {
  id: AgentAccent;
  label: string;
  /** Hex used for widget previews. */
  hex: string;
  /** Tailwind classes for the avatar chip. */
  swatch: string;
  avatar: string;
}

export const agentAccents: AccentOption[] = [
  {
    id: 'violet',
    label: 'Violet',
    hex: '#7c5cff',
    swatch: 'bg-violet-500',
    avatar: 'bg-violet-500/12 text-violet-600 dark:text-violet-300',
  },
  {
    id: 'blue',
    label: 'Blue',
    hex: '#2f7bf6',
    swatch: 'bg-blue-500',
    avatar: 'bg-blue-500/12 text-blue-600 dark:text-blue-300',
  },
  {
    id: 'emerald',
    label: 'Emerald',
    hex: '#12a670',
    swatch: 'bg-emerald-500',
    avatar: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-300',
  },
  {
    id: 'amber',
    label: 'Amber',
    hex: '#e0952a',
    swatch: 'bg-amber-500',
    avatar: 'bg-amber-500/15 text-amber-600 dark:text-amber-300',
  },
  {
    id: 'rose',
    label: 'Rose',
    hex: '#e5487d',
    swatch: 'bg-rose-500',
    avatar: 'bg-rose-500/12 text-rose-600 dark:text-rose-300',
  },
  {
    id: 'slate',
    label: 'Slate',
    hex: '#5b6472',
    swatch: 'bg-slate-500',
    avatar: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  },
];

export function getAccent(id: AgentAccent): AccentOption {
  return agentAccents.find((accent) => accent.id === id) ?? agentAccents[0]!;
}

/** The default blank agent shown in the create flow. */
export const draftAgentTemplate: Omit<
  AiAgent,
  'id' | 'conversations' | 'resolutionRate' | 'updatedAt'
> = {
  name: '',
  description: '',
  status: 'draft',
  model: 'Llama 3.3 70B (Groq)',
  modelId: 'llama-3.3-70b-versatile',
  temperature: 0.4,
  systemPrompt:
    'You are a helpful, friendly assistant for our store. Answer customer questions accurately using only the connected knowledge base. Keep replies concise and on-brand. If you don’t know the answer, say so and offer to connect the customer with a human.',
  greeting: 'Hi! How can I help you today?',
  suggestedQuestions: ['What are your hours?', 'How do I get started?', 'Talk to a human'],
  knowledgeSourceIds: [],
  widget: {
    accent: '#7c5cff',
    position: 'right',
    launcherLabel: 'Chat with us',
    showBranding: true,
  },
  initials: 'NA',
  accent: 'violet',
};
