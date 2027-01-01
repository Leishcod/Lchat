export type ProviderId =
  | 'google'
  | 'anthropic'
  | 'openai'
  | 'deepseek'
  | 'ollama'
  | 'mistral';

export interface ModelConfig {
  id: string;
  name: string;
  provider: ProviderId;
  providerLabel: string;
  contextWindow: string;
  badge: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  modelId?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  modelId: string;
  messages: ChatMessage[];
}
