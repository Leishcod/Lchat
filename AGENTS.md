# Lchat — Reglas del Proyecto

## Propósito
**Lchat** es un proyecto independiente de práctica creado para aprender sobre **modelos de lenguaje (LLMs)** y **agentes de IA**, construyendo una interfaz propia de forma gradual y sin saturación visual.

## Stack y versiones
- **Astro 7** (`@astrojs/node` en modo `standalone` para endpoints `/api/*`)
- **React 19** (`@astrojs/react`)
- **Tailwind CSS v4** (`@tailwindcss/vite`, configuración CSS-first en `src/styles/global.css`)
- **TypeScript estricto** + **Lucide React**
- Al instalar o actualizar paquetes `@astrojs/*`, mantener siempre compatibilidad con la versión mayor de `astro` (`7.x`).

## Identidad visual y UX (no negociable)
- **Paleta cálida:** papel `#F3EFE6`, marfil `#FAF8F3`, arena `#EBE5D8`, tinta `#161513` y acento bermellón `#E64823`.
- **Estética:** superficies suaves y flotantes, sin bordes negros duros, sin sombras desplazadas rígidas y sin saturar la pantalla con paneles abiertos por defecto.
- **Interacción:** todo botón habilitado debe mostrar `cursor: pointer`; las microinteracciones deben ser rápidas, sutiles y limpias.
- **Idioma:** toda la interfaz y comunicación con el usuario en **español**.

## Seguridad y arquitectura
- Las API keys solo se leen en el servidor (`src/pages/api/*` vía `import.meta.env`) y nunca se exponen al cliente ni se suben a Git (`.env` está en `.gitignore`).
- Si no hay API key configurada en `.env`, `/api/chat` debe responder en modo prueba sin romper el chat.
- El historial de sesiones se persiste en `localStorage` desde `src/lib/models.ts`.

## Verificación antes de finalizar cambios
1. Ejecutar `npx tsc --noEmit` y confirmar 0 errores.
2. Ejecutar `npm run build` y confirmar compilación limpia.
