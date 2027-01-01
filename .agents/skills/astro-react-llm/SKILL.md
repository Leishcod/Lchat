---
name: astro-react-llm
description: Guía para construir rutas Astro 7, islas React 19 y endpoints de modelos/agentes de IA (/api/chat) de forma segura, limpia y extensible en Lchat.
---

# Astro 7 + React 19 + Integración de LLMs (Lchat)

## Cuándo activar
- Al agregar páginas o endpoints API en Astro (`src/pages/api/*.ts`).
- Al conectar nuevos proveedores de IA (Gemini, Ollama, OpenAI, Anthropic, Groq, OpenRouter).
- Al implementar streaming (SSE), system prompts, memoria de conversación o tool calling.

## Principios de arquitectura

### 1. Islas ligeras y SSR selectivo
- Mantén las páginas `.astro` estáticas por defecto y usa `export const prerender = false;` únicamente en endpoints API o rutas dinámicas que requieran servidor (`@astrojs/node`).
- Hidrata solo los componentes interactivos necesarios (`client:load` para la app principal del chat).

### 2. Seguridad de credenciales (regla estricta)
- Las claves (`GEMINI_API_KEY`, `OPENAI_API_KEY`, etc.) **nunca** van en código cliente ni con prefijo `PUBLIC_`.
- Todas las llamadas a proveedores en la nube pasan por `src/pages/api/chat.ts` usando `import.meta.env.*`.

### 3. Contexto y memoria de conversación
- El *System Prompt* vive centralizado en `src/lib/systemPrompt.ts` (o por sesión si se habilita edición).
- Envía siempre el historial `messages` normalizado (`role: 'user' | 'assistant'`, `content: string`) para mantener contexto multi-turno.

### 4. Evolución gradual hacia agentes
- Mantén la interfaz principal minimalista; cualquier control avanzado (System Prompt editable, temperatura, herramientas / tool calling, trazas de razonamiento) debe vivir oculto bajo demanda (modal o drawer cerrado por defecto).
- Al agregar nuevas dependencias de Astro, verifica siempre que `@astrojs/*` coincida con la versión mayor de `astro` (`7.x`).
