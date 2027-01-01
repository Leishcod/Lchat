# Lchat

**Lchat** es un **proyecto independiente de práctica** creado con el objetivo de aprender sobre **modelos de lenguaje (LLMs)** y **agentes de IA**, construyendo paso a paso una interfaz de chat propia.

> **Estado actual:** 100% frontend (sin conexión a APIs ni backend todavía). Los modelos listados en el selector sirven como base visual y estructural para las futuras integraciones.

## Stack tecnológico

- **Astro 5** — estructura base y build estático
- **React 19** — interactividad de la interfaz de chat
- **Tailwind CSS v4** — sistema de diseño cálido/editorial
- **Lucide React** — iconografía
- **TypeScript** — tipado estricto

## Estructura del proyecto

```text
src/
├── components/
│   └── LchatApp.tsx     # Interfaz principal de chat, sesiones y selector de modelos
├── layouts/
│   └── Layout.astro     # Layout base y fuentes tipográficas
├── lib/
│   ├── models.ts        # Catálogo de modelos y creación de sesiones
│   └── types.ts         # Tipos de datos del chat
├── pages/
│   └── index.astro      # Punto de entrada
└── styles/
    └── global.css       # Tokens visuales y estilos táctiles
```

## Cómo ejecutarlo localmente

```bash
npm install
npm run dev
```

Luego abre `http://localhost:4321` en tu navegador.

### Comandos útiles

| Comando | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor de desarrollo |
| `npm run build` | Genera la compilación de producción en `dist/` |
| `npm run preview` | Previsualiza la compilación de producción |
