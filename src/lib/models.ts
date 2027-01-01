import { DEFAULT_SYSTEM_PROMPT } from './systemPrompt';
import type { ChatSession, ChatSettings, ModelConfig, ToolId } from './types';

export const STORAGE_KEY = 'lchat.sessions.v1';
export const ACTIVE_SESSION_KEY = 'lchat.active_session.v1';
export const SETTINGS_STORAGE_KEY = 'lchat.settings.v1';

export const DEFAULT_SETTINGS: ChatSettings = {
  systemPrompt: DEFAULT_SYSTEM_PROMPT,
  temperature: 0.7,
  enabledTools: ['fecha_hora', 'calculadora'],
};

export const MODELS: ModelConfig[] = [
  {
    id: 'gemini-3.5-flash-lite',
    name: 'Gemini 3.5 Flash-Lite',
    provider: 'google',
    providerLabel: 'Google AI · 500/día gratis',
    contextWindow: '1M ctx',
    badge: 'FREE',
  },
  {
    id: 'gemini-helium',
    name: 'Gemini Helium',
    provider: 'google',
    providerLabel: 'Google AI · 20/día gratis',
    contextWindow: '1M ctx',
    badge: 'FREE',
  },
  {
    id: 'gemini-3.6-flash',
    name: 'Gemini 3.6 Flash',
    provider: 'google',
    providerLabel: 'Google AI',
    contextWindow: '1M ctx',
    badge: 'FLASH',
  },
  {
    id: 'gemini-3.1-pro',
    name: 'Gemini 3.1 Pro',
    provider: 'google',
    providerLabel: 'Google AI',
    contextWindow: '1M ctx',
    badge: 'PRO',
  },
  {
    id: 'claude-sonnet-5-6',
    name: 'Claude Sonnet 5.6',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    contextWindow: '1M ctx',
    badge: 'BALANCED',
  },
  {
    id: 'claude-opus-5-6',
    name: 'Claude Opus 5.6',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    contextWindow: '1M ctx',
    badge: 'FLAGSHIP',
  },
  {
    id: 'claude-haiku-5-5',
    name: 'Claude Haiku 5.5',
    provider: 'anthropic',
    providerLabel: 'Anthropic',
    contextWindow: '1M ctx',
    badge: 'LIGHT',
  },
  {
    id: 'gpt-6.2-sol',
    name: 'GPT-6.2 Sol',
    provider: 'openai',
    providerLabel: 'OpenAI',
    contextWindow: '256K ctx',
    badge: 'DEFAULT',
  },
  {
    id: 'gpt-6.3-astra',
    name: 'GPT-6.3 Astra',
    provider: 'openai',
    providerLabel: 'OpenAI',
    contextWindow: '256K ctx',
    badge: 'REASONING',
  },
  {
    id: 'gpt-6-luna',
    name: 'GPT-6 Luna',
    provider: 'openai',
    providerLabel: 'OpenAI',
    contextWindow: '128K ctx',
    badge: 'FAST',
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
    id: 'llama3.2',
    name: 'Llama 3.2 (Ollama)',
    provider: 'ollama',
    providerLabel: 'Local · Ollama',
    contextWindow: '128K ctx',
    badge: 'LOCAL',
  },
  {
    id: 'qwen2.5:7b',
    name: 'Qwen 2.5 (Ollama)',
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

    const validIds = new Set(MODELS.map((m) => m.id));
    const migrated = parsed.map((s) => ({
      ...s,
      modelId: validIds.has(s.modelId) ? s.modelId : MODELS[0].id,
    }));

    const storedActive = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    const activeId =
      storedActive && migrated.some((s) => s.id === storedActive)
        ? storedActive
        : migrated[0].id;
    return { sessions: migrated, activeId };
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

export function loadStoredSettings(): ChatSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ChatSettings>;
    const validTools: ToolId[] = ['fecha_hora', 'calculadora'];
    const enabledTools = Array.isArray(parsed.enabledTools)
      ? parsed.enabledTools.filter((t): t is ToolId => validTools.includes(t as ToolId))
      : DEFAULT_SETTINGS.enabledTools;

    return {
      systemPrompt:
        typeof parsed.systemPrompt === 'string' && parsed.systemPrompt.trim()
          ? parsed.systemPrompt
          : DEFAULT_SYSTEM_PROMPT,
      temperature:
        typeof parsed.temperature === 'number' && Number.isFinite(parsed.temperature)
          ? Math.min(1.5, Math.max(0, parsed.temperature))
          : DEFAULT_SETTINGS.temperature,
      enabledTools,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveStoredSettings(settings: ChatSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
