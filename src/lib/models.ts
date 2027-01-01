import type { ChatSession, ModelConfig } from './types';

export const STORAGE_KEY = 'lchat.sessions.v1';
export const ACTIVE_SESSION_KEY = 'lchat.active_session.v1';

export const MODELS: ModelConfig[] = [
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'google',
    providerLabel: 'Google AI',
    contextWindow: '1M ctx',
    badge: 'FAST',
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'google',
    providerLabel: 'Google AI',
    contextWindow: '1M ctx',
    badge: 'PRO',
  },
  {
    id: 'claude-3.7-sonnet',
    name: 'Claude 3.7 Sonnet',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    contextWindow: '200K ctx',
    badge: 'REASONING',
  },
  {
    id: 'claude-3.5-haiku',
    name: 'Claude 3.5 Haiku',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    contextWindow: '200K ctx',
    badge: 'LIGHT',
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'openai',
    providerLabel: 'OpenAI',
    contextWindow: '128K ctx',
    badge: 'FLAGSHIP',
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o Mini',
    provider: 'openai',
    providerLabel: 'OpenAI',
    contextWindow: '128K ctx',
    badge: 'BALANCED',
  },
  {
    id: 'o3-mini',
    name: 'OpenAI o3-mini',
    provider: 'openai',
    providerLabel: 'OpenAI',
    contextWindow: '200K ctx',
    badge: 'THINKING',
  },
  {
    id: 'deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    contextWindow: '128K ctx',
    badge: 'OPEN',
  },
  {
    id: 'deepseek-v3',
    name: 'DeepSeek V3',
    provider: 'deepseek',
    providerLabel: 'DeepSeek',
    contextWindow: '128K ctx',
    badge: 'GENERAL',
  },
  {
    id: 'mistral-large-2',
    name: 'Mistral Large 2',
    provider: 'mistral',
    providerLabel: 'Mistral AI',
    contextWindow: '128K ctx',
    badge: 'EU',
  },
  {
    id: 'llama-3.3-70b',
    name: 'Llama 3.3 70B (Ollama)',
    provider: 'ollama',
    providerLabel: 'Local · Ollama',
    contextWindow: '128K ctx',
    badge: 'LOCAL',
  },
  {
    id: 'qwen-2.5-32b',
    name: 'Qwen 2.5 32B (Ollama)',
    provider: 'ollama',
    providerLabel: 'Local · Ollama',
    contextWindow: '128K ctx',
    badge: 'LOCAL',
  },
];

export function createSession(modelId = MODELS[0].id): ChatSession {
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: 'Nuevo chat',
    updatedAt: 'Ahora',
    modelId,
    messages: [],
  };
}

export function loadStoredSessions(): { sessions: ChatSession[]; activeId: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ChatSession[];
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const storedActive = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    const activeId =
      storedActive && parsed.some((s) => s.id === storedActive)
        ? storedActive
        : parsed[0].id;
    return { sessions: parsed, activeId };
  } catch {
    return null;
  }
}

export function saveStoredSessions(sessions: ChatSession[], activeId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
    window.localStorage.setItem(ACTIVE_SESSION_KEY, activeId);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
