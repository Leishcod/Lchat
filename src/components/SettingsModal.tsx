import { useEffect } from 'react';
import { Calculator, Clock, RotateCcw, X } from 'lucide-react';
import { DEFAULT_SYSTEM_PROMPT } from '../lib/systemPrompt';
import { AVAILABLE_TOOLS } from '../lib/tools';
import type { ChatSettings, ToolId } from '../lib/types';

interface SettingsModalProps {
  open: boolean;
  settings: ChatSettings;
  onChange: (next: ChatSettings) => void;
  onClose: () => void;
}

const TOOL_ICONS: Record<ToolId, typeof Clock> = {
  fecha_hora: Clock,
  calculadora: Calculator,
};

export function SettingsModal({
  open,
  settings,
  onChange,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  function toggleTool(id: ToolId) {
    const exists = settings.enabledTools.includes(id);
    onChange({
      ...settings,
      enabledTools: exists
        ? settings.enabledTools.filter((t) => t !== id)
        : [...settings.enabledTools, id],
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/25 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="animate-fade-up w-full max-w-lg overflow-hidden rounded-3xl bg-card shadow-[0_24px_64px_-16px_rgba(22,21,19,0.22)] ring-1 ring-ink/10"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-hairline/80 px-6 py-4">
          <div>
            <h2
              id="settings-modal-title"
              className="font-serif text-2xl leading-none tracking-tight text-ink"
            >
              Ajustes del asistente
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Se guardan automáticamente en tu navegador.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-ink-muted transition-colors hover:bg-recess/80 hover:text-ink"
            aria-label="Cerrar ajustes"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="chat-scroll max-h-[75dvh] space-y-6 overflow-y-auto px-6 py-5">
          {/* System Prompt */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="lchat-system-prompt"
                className="text-xs font-semibold tracking-wide text-ink"
              >
                System Prompt
              </label>
              <button
                type="button"
                onClick={() =>
                  onChange({ ...settings, systemPrompt: DEFAULT_SYSTEM_PROMPT })
                }
                className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-recess/70 hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" />
                Restaurar
              </button>
            </div>
            <textarea
              id="lchat-system-prompt"
              rows={5}
              value={settings.systemPrompt}
              onChange={(e) =>
                onChange({ ...settings, systemPrompt: e.target.value })
              }
              className="w-full resize-y rounded-2xl bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-ink ring-1 ring-hairline transition-shadow placeholder:text-ink-subtle focus:outline-none focus:ring-2 focus:ring-signal/35"
              placeholder="Define el rol, idioma y reglas del asistente..."
            />
          </section>

          {/* Temperature */}
          <section>
            <div className="mb-2 flex items-center justify-between">
              <label
                htmlFor="lchat-temperature"
                className="text-xs font-semibold tracking-wide text-ink"
              >
                Temperature
              </label>
              <span className="rounded-full bg-recess/80 px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink">
                {settings.temperature.toFixed(1)}
              </span>
            </div>
            <input
              id="lchat-temperature"
              type="range"
              min={0}
              max={1.5}
              step={0.1}
              value={settings.temperature}
              onChange={(e) =>
                onChange({ ...settings, temperature: Number(e.target.value) })
              }
              className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-recess accent-signal"
            />
            <div className="mt-1.5 flex justify-between text-[11px] text-ink-subtle">
              <span>0.0 · Preciso</span>
              <span>0.7 · Equilibrado</span>
              <span>1.5 · Creativo</span>
            </div>
          </section>

          {/* Tool Calling Switches */}
          <section>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wide text-ink">
                Herramientas (Tool Calling)
              </span>
              <span className="font-mono text-[10px] text-ink-subtle">
                {settings.enabledTools.length}/{AVAILABLE_TOOLS.length} activas
              </span>
            </div>

            <div className="space-y-2">
              {AVAILABLE_TOOLS.map((tool) => {
                const enabled = settings.enabledTools.includes(tool.id);
                const Icon = TOOL_ICONS[tool.id];
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => toggleTool(tool.id)}
                    role="switch"
                    aria-checked={enabled}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-3 text-left transition-colors ${
                      enabled
                        ? 'bg-paper ring-1 ring-signal/25'
                        : 'bg-white ring-1 ring-hairline/80 hover:bg-paper/60'
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors ${
                          enabled
                            ? 'bg-signal-soft text-signal'
                            : 'bg-recess/70 text-ink-subtle'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium text-ink">
                          {tool.name}
                        </div>
                        <p className="mt-0.5 text-[11.5px] leading-snug text-ink-muted">
                          {tool.description}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
                        enabled ? 'bg-signal' : 'bg-recess'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ease-out ${
                          enabled ? 'translate-x-4.5' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-ink-subtle">
              Incluidas gratis en Gemini API. La traza solo aparece cuando el modelo invoca una herramienta.
            </p>
          </section>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-hairline/80 bg-paper/50 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-ink px-4 py-2 text-xs font-medium text-card transition-opacity hover:opacity-90"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}
