import type { APIRoute } from 'astro';
import { loadKnowledgeBase } from '../../lib/kb';
import { DEFAULT_SYSTEM_PROMPT } from '../../lib/systemPrompt';
import { executeServerTool, getGeminiFunctionDeclarations } from '../../lib/tools';
import type {
  MessageUsage,
  ProviderId,
  ToolId,
  ToolTraceEntry,
} from '../../lib/types';

export const prerender = false;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface RequestBody {
  modelId?: string;
  provider?: ProviderId;
  systemPrompt?: string;
  temperature?: number;
  enabledTools?: ToolId[];
  messages?: IncomingMessage[];
}

interface GeminiFunctionCall {
  name: string;
  args?: Record<string, unknown>;
}

interface GeminiPart {
  text?: string;
  thought?: boolean;
  functionCall?: GeminiFunctionCall;
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
  [key: string]: unknown;
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: GeminiPart[];
}

interface GeminiUsageMetadata {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      role?: string;
      parts?: GeminiPart[];
    };
  }>;
  usageMetadata?: GeminiUsageMetadata;
  error?: { message?: string };
}

const MAX_TOOL_ROUNDS = 4;

export const POST: APIRoute = async ({ request }) => {
  const startedAt = Date.now();

  try {
    const body = (await request.json()) as RequestBody;
    const modelId = body.modelId ?? 'gemini-3.5-flash-lite';
    const provider = body.provider ?? 'google';
    const temperature =
      typeof body.temperature === 'number' && Number.isFinite(body.temperature)
        ? Math.min(1.5, Math.max(0, body.temperature))
        : 0.7;
    const enabledTools = Array.isArray(body.enabledTools) ? body.enabledTools : [];
    const baseSystemPrompt = body.systemPrompt?.trim() || DEFAULT_SYSTEM_PROMPT;
    const kbContext = loadKnowledgeBase();
    const systemPrompt = kbContext
      ? `${baseSystemPrompt}\n\n---\nBase de conocimientos local (úsalas como fuente de verdad cuando aplique):\n${kbContext}`
      : baseSystemPrompt;
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const lastUserMessage = messages[messages.length - 1]?.content ?? '';

    // -------------------------------------------------------------------------
    // 1. GOOGLE GEMINI (con soporte real de Tool Calling y usageMetadata)
    // -------------------------------------------------------------------------
    if (provider === 'google') {
      const apiKey = import.meta.env.GEMINI_API_KEY;
      if (apiKey) {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          modelId
        )}:generateContent?key=${encodeURIComponent(apiKey)}`;

        const contents: GeminiContent[] = messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        }));

        const functionDeclarations = getGeminiFunctionDeclarations(enabledTools);
        const toolTrace: ToolTraceEntry[] = [];
        let promptTokens = 0;
        let outputTokens = 0;
        let totalTokens = 0;
        let lastParts: GeminiPart[] = [];

        for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
          const payload: Record<string, unknown> = {
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              maxOutputTokens: 4096,
              temperature,
            },
          };

          if (functionDeclarations.length > 0) {
            payload.tools = [{ functionDeclarations }];
          }

          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

          const data = (await res.json()) as GeminiResponse;
          if (!res.ok) {
            return jsonResponse(
              { error: data?.error?.message || 'Error al llamar a Gemini' },
              res.status
            );
          }

          if (data.usageMetadata) {
            promptTokens += data.usageMetadata.promptTokenCount ?? 0;
            outputTokens += data.usageMetadata.candidatesTokenCount ?? 0;
            totalTokens += data.usageMetadata.totalTokenCount ?? 0;
          }

          const parts = data.candidates?.[0]?.content?.parts ?? [];
          lastParts = parts;

          const functionCalls = parts.filter(
            (p): p is GeminiPart & { functionCall: GeminiFunctionCall } =>
              Boolean(p.functionCall?.name)
          );

          if (functionCalls.length === 0) {
            break;
          }

          // Preserva exactamente las partes del modelo (incluyendo thoughtSignature si existe)
          contents.push({ role: 'model', parts });

          const responseParts: GeminiPart[] = functionCalls.map((callPart) => {
            const callStart = Date.now();
            const fnName = callPart.functionCall.name;
            const fnArgs =
              callPart.functionCall.args && typeof callPart.functionCall.args === 'object'
                ? callPart.functionCall.args
                : {};
            const fnResult = executeServerTool(fnName, fnArgs);
            toolTrace.push({
              name: fnName,
              args: fnArgs,
              result: fnResult,
              durationMs: Math.max(1, Date.now() - callStart),
            });
            return {
              functionResponse: {
                name: fnName,
                response: fnResult,
              },
            };
          });

          contents.push({ role: 'user', parts: responseParts });
        }

        const visibleParts = lastParts
          .filter((p) => typeof p.text === 'string' && !p.thought)
          .map((p) => p.text as string);
        const allParts = lastParts
          .filter((p) => typeof p.text === 'string')
          .map((p) => p.text as string);
        const reply =
          (visibleParts.length > 0 ? visibleParts : allParts).join('').trim() ||
          'El modelo no devolvió texto.';

        const usage: MessageUsage = {
          promptTokens,
          outputTokens,
          totalTokens: totalTokens || promptTokens + outputTokens,
          durationMs: Date.now() - startedAt,
        };

        return jsonResponse({
          reply,
          mode: 'live',
          toolTrace: toolTrace.length > 0 ? toolTrace : undefined,
          usage,
        });
      }
    }

    // -------------------------------------------------------------------------
    // 2. OLLAMA LOCAL (100% gratis y offline en tu PC)
    // -------------------------------------------------------------------------
    if (provider === 'ollama') {
      const ollamaUrl = import.meta.env.OLLAMA_BASE_URL;
      if (ollamaUrl) {
        const ollamaModel = import.meta.env.OLLAMA_MODEL || 'llama3.2';
        const res = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            options: { temperature },
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages.map((m) => ({ role: m.role, content: m.content })),
            ],
          }),
        });

        const data = (await res.json()) as {
          message?: { content?: string };
          prompt_eval_count?: number;
          eval_count?: number;
          error?: string;
        };
        if (!res.ok) {
          return jsonResponse(
            { error: data?.error || 'Error al conectar con Ollama local' },
            res.status
          );
        }

        const promptTokens = data.prompt_eval_count ?? 0;
        const outputTokens = data.eval_count ?? 0;
        const usage: MessageUsage | undefined =
          promptTokens || outputTokens
            ? {
                promptTokens,
                outputTokens,
                totalTokens: promptTokens + outputTokens,
                durationMs: Date.now() - startedAt,
              }
            : undefined;

        return jsonResponse({
          reply: data?.message?.content ?? 'Ollama no devolvió texto.',
          mode: 'live',
          usage,
        });
      }
    }

    // -------------------------------------------------------------------------
    // 3. OPENAI / APIs COMPATIBLES (OpenAI, Groq, OpenRouter, DeepSeek)
    // -------------------------------------------------------------------------
    if (provider === 'openai' || provider === 'deepseek' || provider === 'mistral') {
      const apiKey = import.meta.env.OPENAI_API_KEY;
      const baseUrl =
        import.meta.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';

      if (apiKey) {
        const res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelId,
            temperature,
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages.map((m) => ({ role: m.role, content: m.content })),
            ],
          }),
        });

        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: {
            prompt_tokens?: number;
            completion_tokens?: number;
            total_tokens?: number;
          };
          error?: { message?: string };
        };
        if (!res.ok) {
          return jsonResponse(
            { error: data?.error?.message || 'Error en la API OpenAI-compatible' },
            res.status
          );
        }

        const promptTokens = data.usage?.prompt_tokens ?? 0;
        const outputTokens = data.usage?.completion_tokens ?? 0;
        const totalTokens = data.usage?.total_tokens ?? promptTokens + outputTokens;
        const usage: MessageUsage | undefined = totalTokens
          ? {
              promptTokens,
              outputTokens,
              totalTokens,
              durationMs: Date.now() - startedAt,
            }
          : undefined;

        return jsonResponse({
          reply:
            data?.choices?.[0]?.message?.content ?? 'El modelo no devolvió texto.',
          mode: 'live',
          usage,
        });
      }
    }

    // -------------------------------------------------------------------------
    // FALLBACK (cuando aún no agregas ninguna API key en .env)
    // -------------------------------------------------------------------------
    return jsonResponse({
      mode: 'mock',
      reply: `Modo esqueleto activo para **${modelId}** (sin API key en \`.env\`).\n\nMensaje recibido: "${lastUserMessage}"\n\nPara activar respuestas reales, copia \`.env.example\` a \`.env\` y agrega tu clave (por ejemplo \`GEMINI_API_KEY\` u \`OLLAMA_BASE_URL\`).`,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Error interno en /api/chat';
    return jsonResponse({ error: message }, 500);
  }
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}
