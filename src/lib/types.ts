export type ProviderId =
  | 'google'
  | 'anthropic'
  | 'openai'
  | 'deepseek'
  | 'ollama'
  | 'mistral';

export type ToolId = 'fecha_hora' | 'calculadora';

export interface ToolDefinition {
  id: ToolId;
  name: string;
  description: string;
}

export interface ToolTraceEntry {
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  durationMs: number;
}

export interface MessageUsage {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  durationMs: number;
}

export interface ChatSettings {
  systemPrompt: string;
  temperature: number;
  enabledTools: ToolId[];
}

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
  toolTrace?: ToolTraceEntry[];
  usage?: MessageUsage;
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  modelId: string;
  messages: ChatMessage[];
}
