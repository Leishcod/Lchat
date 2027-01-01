import type {
  ChatMessage,
  MessageUsage,
  ProviderId,
  ToolId,
  ToolTraceEntry,
} from './types';

export interface ChatCompletionRequest {
  modelId: string;
  provider: ProviderId;
  systemPrompt: string;
  temperature: number;
  enabledTools: ToolId[];
  messages: Pick<ChatMessage, 'role' | 'content'>[];
}

export interface ChatCompletionResponse {
  reply: string;
  mode: 'live' | 'mock';
  toolTrace?: ToolTraceEntry[];
  usage?: MessageUsage;
}

export async function sendChatCompletion(
  payload: ChatCompletionRequest
): Promise<ChatCompletionResponse> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || `HTTP ${response.status}`);
  }

  return (await response.json()) as ChatCompletionResponse;
}
