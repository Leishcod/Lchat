import type { ToolDefinition, ToolId } from './types';

export const AVAILABLE_TOOLS: ToolDefinition[] = [
  {
    id: 'fecha_hora',
    name: 'Fecha y hora actual',
    description: 'Permite consultar la fecha, día y hora real del servidor.',
  },
  {
    id: 'calculadora',
    name: 'Calculadora exacta',
    description: 'Resuelve operaciones matemáticas sin aproximaciones.',
  },
];

interface GeminiFunctionDeclaration {
  name: ToolId;
  description: string;
  parameters: {
    type: 'OBJECT';
    properties: Record<string, { type: string; description: string }>;
    required?: string[];
  };
}

const GEMINI_DECLARATIONS: Record<ToolId, GeminiFunctionDeclaration> = {
  fecha_hora: {
    name: 'fecha_hora',
    description:
      'Obtiene la fecha, el día de la semana y la hora exacta actual. Úsala cuando el usuario pregunte qué hora es, qué fecha es hoy o cálculos de tiempo relativos al presente.',
    parameters: {
      type: 'OBJECT',
      properties: {
        zona_horaria: {
          type: 'STRING',
          description: 'Zona horaria IANA opcional, por ejemplo America/Lima.',
        },
      },
    },
  },
  calculadora: {
    name: 'calculadora',
    description:
      'Evalúa expresiones aritméticas exactas (+, -, *, /, ^, %, paréntesis). Úsala siempre que el usuario pida cálculos matemáticos numéricos.',
    parameters: {
      type: 'OBJECT',
      properties: {
        expresion: {
          type: 'STRING',
          description: 'Expresión matemática pura, por ejemplo "(1280 * 0.18) + 45".',
        },
      },
      required: ['expresion'],
    },
  },
};

export function getGeminiFunctionDeclarations(
  enabledTools: ToolId[]
): GeminiFunctionDeclaration[] {
  return enabledTools
    .filter((id): id is ToolId => id in GEMINI_DECLARATIONS)
    .map((id) => GEMINI_DECLARATIONS[id]);
}

function evaluateArithmetic(expression: string): number {
  const normalized = expression.replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**').trim();
  if (!normalized || !/^[\d\s+\-*/().%]+$/.test(normalized)) {
    throw new Error('Expresión matemática inválida.');
  }
  const value = Function(`"use strict"; return (${normalized});`)() as unknown;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error('El resultado no es un número finito.');
  }
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function executeServerTool(
  name: string,
  args: Record<string, unknown>
): Record<string, unknown> {
  if (name === 'fecha_hora') {
    const requestedTz =
      typeof args.zona_horaria === 'string' && args.zona_horaria.trim()
        ? args.zona_horaria.trim()
        : 'America/Lima';
    const now = new Date();
    try {
      return {
        iso: now.toISOString(),
        zona_horaria: requestedTz,
        local: now.toLocaleString('es-PE', {
          timeZone: requestedTz,
          dateStyle: 'full',
          timeStyle: 'medium',
        }),
      };
    } catch {
      return {
        iso: now.toISOString(),
        zona_horaria: 'UTC',
        local: now.toLocaleString('es-PE', {
          timeZone: 'UTC',
          dateStyle: 'full',
          timeStyle: 'medium',
        }),
      };
    }
  }

  if (name === 'calculadora') {
    const expr = typeof args.expresion === 'string' ? args.expresion : '';
    try {
      const resultado = evaluateArithmetic(expr);
      return { expresion: expr, resultado };
    } catch (error) {
      return {
        expresion: expr,
        error: error instanceof Error ? error.message : 'No se pudo evaluar.',
      };
    }
  }

  return { error: `Herramienta desconocida: ${name}` };
}
