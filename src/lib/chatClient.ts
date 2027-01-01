import type { ChatMessage, ProviderId } from './types';

export interface ChatCompletionRequest {
  modelId: string;
  provider: ProviderId;
  systemPrompt: string;
  messages: Pick<ChatMessage, 'role' | 'content'>[];
}

export interface ChatCompletionResponse {
  reply: string;
  mode: 'live' | 'mock';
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
    const err = await response.json().catch(() => ({ error: 'Error desconocido' }));
    throw new Error(err.error || `HTTP ${response.status}`);
  }

  return (await response.json()) as ChatCompletionResponse;
}
