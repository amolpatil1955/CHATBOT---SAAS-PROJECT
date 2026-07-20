import {
  draftAgentTemplate,
  type AgentAccent,
  type AgentStatus,
  type AgentWidgetTheme,
  type AiAgent,
} from '@/lib/agents';

/** The editable slice of an agent — everything the editor form can change. */
export interface AgentDraft {
  name: string;
  description: string;
  status: AgentStatus;
  modelId: string;
  temperature: number;
  systemPrompt: string;
  greeting: string;
  suggestedQuestions: string[];
  knowledgeSourceIds: string[];
  accent: AgentAccent;
  widget: AgentWidgetTheme;
}

/** Build an editable draft from an existing agent (edit mode). */
export function toDraft(agent: AiAgent): AgentDraft {
  return {
    name: agent.name,
    description: agent.description,
    status: agent.status,
    modelId: agent.modelId,
    temperature: agent.temperature,
    systemPrompt: agent.systemPrompt,
    greeting: agent.greeting,
    suggestedQuestions: [...agent.suggestedQuestions],
    knowledgeSourceIds: [...agent.knowledgeSourceIds],
    accent: agent.accent,
    widget: { ...agent.widget },
  };
}

/** Fresh draft for the create flow. */
export function createDraft(): AgentDraft {
  return {
    name: draftAgentTemplate.name,
    description: draftAgentTemplate.description,
    status: draftAgentTemplate.status,
    modelId: draftAgentTemplate.modelId,
    temperature: draftAgentTemplate.temperature,
    systemPrompt: draftAgentTemplate.systemPrompt,
    greeting: draftAgentTemplate.greeting,
    suggestedQuestions: [...draftAgentTemplate.suggestedQuestions],
    knowledgeSourceIds: [...draftAgentTemplate.knowledgeSourceIds],
    accent: draftAgentTemplate.accent,
    widget: { ...draftAgentTemplate.widget },
  };
}

/** Derive display initials from the agent name (max 2 chars). */
export function deriveInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'AI';
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
  return (words[0]![0]! + words[1]![0]!).toUpperCase();
}
