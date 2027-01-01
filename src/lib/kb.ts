const kbModules = import.meta.glob('../kb/*.{md,txt}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/**
 * Carga todos los archivos .md y .txt de src/kb/ en un único bloque de contexto.
 * Usa import.meta.glob para que funcione igual en local y en Vercel (sin depender de fs).
 */
export function loadKnowledgeBase(): string {
  const entries = Object.entries(kbModules)
    .map(([filePath, content]) => {
      const fileName = filePath.split('/').pop() ?? filePath;
      const cleanContent = content.trim();
      if (!cleanContent) return null;
      return `### Archivo: ${fileName}\n${cleanContent}`;
    })
    .filter((item): item is string => item !== null);

  return entries.join('\n\n');
}
