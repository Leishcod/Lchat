---
name: buenas-practicas-typescript
description: Aplica tipado estricto con TypeScript en Lchat (Astro 7, React 19 y endpoints /api/*) para prevenir errores, centralizar contratos y manejar excepciones de forma segura.
---

# Buenas Prácticas de TypeScript para Lchat

## Cuándo activar
- Al crear o modificar componentes React (`.tsx`), layouts Astro (`.astro`), utilidades en `src/lib/` o endpoints en `src/pages/api/`.
- Al definir contratos de mensajes, sesiones, modelos o respuestas de proveedores de IA.
- Siempre que aparezca un `any` o un `fetch` sin manejo seguro de errores.

## Reglas clave

### 1. Cero `any`
- Evita `any`. Usa `interface` o `type` explícitos.
- Para payloads externos (respuestas JSON de APIs de IA o datos leídos de `localStorage`), usa `unknown` y valida antes de consumir.

### 2. Contratos centralizados
- Mantén las entidades compartidas (`ProviderId`, `ModelConfig`, `ChatMessage`, `ChatSession`) en `src/lib/types.ts`.
- No dupliques interfaces entre componentes; importa tipos con `import type { ... }`.

### 3. Props explícitas en Astro y React
- Todo componente `.astro` debe declarar `interface Props` en su frontmatter.
- Todo componente React debe tipar explícitamente sus props y eventos.

### 4. Manejo seguro de asincronía y `localStorage`
- Envuelve llamadas `fetch` y accesos a `localStorage` en `try/catch` con fallback claro.
- En endpoints `/api/*`, valida el cuerpo recibido y devuelve códigos HTTP y mensajes de error estructurados en JSON.

### 5. Verificación
- Antes de cerrar cambios en TypeScript, ejecuta `npx tsc --noEmit`.
