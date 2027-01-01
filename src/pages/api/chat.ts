import type { APIRoute } from 'astro';
import { loadKnowledgeBase } from '../../lib/kb';
import { DEFAULT_SYSTEM_PROMPT } from '../../lib/systemPrompt';
import type { ProviderId } from '../../lib/types';

export const prerender = false;

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface RequestBody {
  modelId?: string;
  provider?: ProviderId;
  systemPrompt?: string;
  messages?: IncomingMessage[];
}

/**
 * Esqueleto del endpoint de chat (/api/chat).
 *
 * Flujo:
 * 1. Recibe el historial de mensajes + systemPrompt + modelo elegido desde el frontend.
 * 2. Lee la API key desde .env en el servidor (nunca se expone al navegador).
 * 3. Llama al proveedor correspondiente (Gemini, Ollama local u OpenAI-compatible).
 * 4. Si aún no hay API key configurada, devuelve una respuesta de prueba limpia.
 */
export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as RequestBody;
    const modelId = body.modelId ?? 'gemini-3.5-flash-lite';
    const provider = body.provider ?? 'google';
    const baseSystemPrompt = body.systemPrompt?.trim() || DEFAULT_SYSTEM_PROMPT;
    const kbContext = loadKnowledgeBase();
    const systemPrompt = kbContext
      ? `${baseSystemPrompt}\n\n---\nBase de conocimientos local (úsalas como fuente de verdad cuando aplique):\n${kbContext}`
      : baseSystemPrompt;
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const lastUserMessage = messages[messages.length - 1]?.content ?? '';

    // -------------------------------------------------------------------------
    // 1. GOOGLE GEMINI (recomendado para empezar: tiene tier gratuito en AI Studio)
    // -------------------------------------------------------------------------
    if (provider === 'google') {
      const apiKey = import.meta.env.GEMINI_API_KEY;
      if (apiKey) {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            modelId
          )}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: messages.map((m) => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.content }],
              })),
              generationConfig: {
                maxOutputTokens: 4096,
              },
            }),
          }
        );

        const data = await res.json();
        if (!res.ok) {
          return jsonResponse(
            { error: data?.error?.message || 'Error al llamar a Gemini' },
            res.status
          );
        }

        const parts = (data?.candidates?.[0]?.content?.parts ?? []) as Array<{
          text?: string;
          thought?: boolean;
        }>;
        const visibleParts = parts
          .filter((p) => typeof p.text === 'string' && !p.thought)
          .map((p) => p.text as string);
        const allParts = parts
          .filter((p) => typeof p.text === 'string')
          .map((p) => p.text as string);
        const reply =
          (visibleParts.length > 0 ? visibleParts : allParts).join('').trim() ||
          'El modelo no devolvió texto.';
        return jsonResponse({ reply, mode: 'live' });
      }
    }

    // -------------------------------------------------------------------------
    // 2. OLLAMA LOCAL (100% gratis y offline en tu PC)
    // -------------------------------------------------------------------------
    if (provider === 'ollama') {
      const ollamaUrl = import.meta.env.OLLAMA_BASE_URL;
      if (ollamaUrl) {
        // Ajusta el nombre exacto del modelo que descargaste con `ollama pull`
        const ollamaModel = import.meta.env.OLLAMA_MODEL || 'llama3.2';
        const res = await fetch(`${ollamaUrl.replace(/\/$/, '')}/api/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: ollamaModel,
            stream: false,
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages.map((m) => ({ role: m.role, content: m.content })),
            ],
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return jsonResponse(
            { error: data?.error || 'Error al conectar con Ollama local' },
            res.status
          );
        }

        const reply = data?.message?.content ?? 'Ollama no devolvió texto.';
        return jsonResponse({ reply, mode: 'live' });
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
            messages: [
              { role: 'system', content: systemPrompt },
              ...messages.map((m) => ({ role: m.role, content: m.content })),
            ],
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          return jsonResponse(
            { error: data?.error?.message || 'Error en la API OpenAI-compatible' },
            res.status
          );
        }

        const reply =
          data?.choices?.[0]?.message?.content ?? 'El modelo no devolvió texto.';
        return jsonResponse({ reply, mode: 'live' });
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
