import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Menu,
  MessageSquare,
  Pencil,
  Settings,
  SquarePen,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  MODELS,
  clearStoredHistory,
  createSession,
  loadStoredSessions,
  loadStoredSettings,
  saveStoredSessions,
  saveStoredSettings,
} from '../lib/models';
import { sendChatCompletion } from '../lib/chatClient';
import type { ChatMessage, ChatSession, ChatSettings, ToolTraceEntry } from '../lib/types';
import { SettingsModal } from './SettingsModal';

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function renderInlineTokens(text: string) {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded-md bg-recess/80 px-1.5 py-0.5 font-mono text-[12.5px] text-signal"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{token}</span>;
  });
}

function renderFormattedText(text: string) {
  return text.split('\n').map((line, lineIdx) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return <div key={lineIdx} className="h-2.5" />;
    }

    const bulletMatch = trimmed.match(/^[*-]\s+(.*)$/);
    if (bulletMatch) {
      return (
        <div key={lineIdx} className="flex items-start gap-2.5 pl-1">
          <span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-signal/80" />
          <p className="text-[15px] leading-7 text-ink/90">
            {renderInlineTokens(bulletMatch[1])}
          </p>
        </div>
      );
    }

    return (
      <p key={lineIdx} className="text-[15px] leading-7 text-ink/90">
        {renderInlineTokens(line)}
      </p>
    );
  });
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function CollapsibleToolTrace({ entries }: { entries: ToolTraceEntry[] }) {
  const [open, setOpen] = useState(false);
  const label =
    entries.length === 1
      ? 'Usó 1 herramienta'
      : `Usó ${entries.length} herramientas`;

  return (
    <div className="mb-1.5 pl-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full bg-paper/90 px-2.5 py-1 text-[11px] font-medium text-ink-muted ring-1 ring-hairline/90 transition-colors hover:bg-recess/70 hover:text-ink"
      >
        <Wrench className="h-3 w-3 text-signal" />
        <span>{label}</span>
        {open ? (
          <ChevronDown className="h-3 w-3 opacity-70" />
        ) : (
          <ChevronRight className="h-3 w-3 opacity-70" />
        )}
      </button>

      {open && (
        <div className="mt-2 space-y-2 rounded-2xl bg-paper/80 p-3 ring-1 ring-hairline/80">
          {entries.map((entry, idx) => (
            <div
              key={`${entry.name}-${idx}`}
              className="space-y-1.5 border-b border-hairline/60 pb-2 last:border-b-0 last:pb-0"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono font-semibold text-ink">
                  {entry.name}
                </span>
                <span className="font-mono text-[10px] text-ink-subtle">
                  {formatDuration(entry.durationMs)}
                </span>
              </div>
              <pre className="overflow-x-auto rounded-xl bg-white/80 p-2 font-mono text-[11px] leading-relaxed text-ink-muted ring-1 ring-hairline/60">
                {JSON.stringify(
                  { entrada: entry.args, salida: entry.result },
                  null,
                  2
                )}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function LchatApp() {
  const [sessions, setSessions] = useState<ChatSession[]>(() => [createSession()]);
  const [activeId, setActiveId] = useState<string>(() => sessions[0]?.id ?? '');
  const [settings, setSettings] = useState<ChatSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [draft, setDraft] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [leftOpen, setLeftOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);

  // Inline session rename state
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  // Clear localStorage confirmation state
  const [confirmClear, setConfirmClear] = useState(false);

  // Copy feedback state
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  // Hydrate from localStorage on client mount
  useEffect(() => {
    const stored = loadStoredSessions();
    if (stored) {
      setSessions(stored.sessions);
      setActiveId(stored.activeId);
    }
    setSettings(loadStoredSettings());
    setHydrated(true);
  }, []);

  // Persist to localStorage whenever sessions or activeId change after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveStoredSessions(sessions, activeId);
  }, [sessions, activeId, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveStoredSettings(settings);
  }, [settings, hydrated]);

  const activeSession = sessions.find((s) => s.id === activeId) ?? sessions[0];
  const activeModel = MODELS.find((m) => m.id === activeSession.modelId) ?? MODELS[0];
  const isEmptyChat = activeSession.messages.length === 0;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession.messages.length, isTyping]);

  useEffect(() => {
    if (editingSessionId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editingSessionId]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (modelMenuRef.current && !modelMenuRef.current.contains(e.target as Node)) {
        setModelMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  function patchActiveSession(updater: (prev: ChatSession) => ChatSession) {
    setSessions((prev) =>
      prev.map((s) => (s.id === activeSession.id ? updater(s) : s))
    );
  }

  function handleCreateSession() {
    const fresh = createSession(activeSession.modelId);
    fresh.updatedAt = formatTimeNow();
    setSessions((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setEditingSessionId(null);
    setConfirmClear(false);
    setLeftOpen(false);
  }

  function handleDeleteSession(id: string) {
    if (sessions.length <= 1) return;
    const filtered = sessions.filter((s) => s.id !== id);
    setSessions(filtered);
    if (activeId === id) {
      setActiveId(filtered[0].id);
    }
    if (editingSessionId === id) {
      setEditingSessionId(null);
    }
  }

  function startRenaming(session: ChatSession) {
    setEditingSessionId(session.id);
    setEditingTitle(session.title);
  }

  function commitRename() {
    if (!editingSessionId) return;
    const cleaned = editingTitle.trim();
    if (cleaned) {
      setSessions((prev) =>
        prev.map((s) => (s.id === editingSessionId ? { ...s, title: cleaned } : s))
      );
    }
    setEditingSessionId(null);
    setEditingTitle('');
  }

  function cancelRename() {
    setEditingSessionId(null);
    setEditingTitle('');
  }

  function handleClearHistory() {
    clearStoredHistory();
    const fresh = createSession(activeModel.id);
    setSessions([fresh]);
    setActiveId(fresh.id);
    setEditingSessionId(null);
    setConfirmClear(false);
    setDraft('');
  }

  function handleCopyMessage(msg: ChatMessage) {
    navigator.clipboard?.writeText(msg.content);
    setCopiedId(msg.id);
    setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1600);
  }

  async function handleSend() {
    const text = draft.trim();
    if (!text || isTyping) return;

    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: formatTimeNow(),
    };

    const currentModel = activeModel;
    const nextMessages = [...activeSession.messages, userMessage];
    setDraft('');

    patchActiveSession((s) => ({
      ...s,
      updatedAt: formatTimeNow(),
      title:
        s.messages.length === 0 && s.title === 'Nuevo chat'
          ? text.slice(0, 36) + (text.length > 36 ? '…' : '')
          : s.title,
      messages: nextMessages,
    }));

    setIsTyping(true);
    try {
      const { reply, toolTrace, usage } = await sendChatCompletion({
        modelId: currentModel.id,
        provider: currentModel.provider,
        systemPrompt: settings.systemPrompt,
        temperature: settings.temperature,
        enabledTools: settings.enabledTools,
        messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
      });

      const replyMessage: ChatMessage = {
        id: `ast-${Date.now()}`,
        role: 'assistant',
        timestamp: formatTimeNow(),
        modelId: currentModel.id,
        content: reply,
        toolTrace,
        usage,
      };

      patchActiveSession((s) => ({
        ...s,
        updatedAt: formatTimeNow(),
        messages: [...s.messages, replyMessage],
      }));
    } catch (error) {
      const errorText =
        error instanceof Error ? error.message : 'No se pudo conectar con /api/chat.';
      const errorMessage: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        timestamp: formatTimeNow(),
        modelId: currentModel.id,
        content: `**Error al consultar ${currentModel.name}:** ${errorText}`,
      };
      patchActiveSession((s) => ({
        ...s,
        updatedAt: formatTimeNow(),
        messages: [...s.messages, errorMessage],
      }));
    } finally {
      setIsTyping(false);
    }
  }

  const composerElement = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        handleSend();
      }}
      className="floating-composer flex items-end gap-2.5 rounded-2xl p-2.5 pl-4"
    >
      <textarea
        rows={isEmptyChat ? 2 : 1}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
          }
        }}
        placeholder={`Escribe un mensaje para ${activeModel.name}...`}
        className="max-h-40 min-h-[42px] flex-1 resize-none bg-transparent py-2 text-[15px] leading-relaxed text-ink placeholder:text-ink-subtle focus:outline-none"
      />

      <button
        type="submit"
        disabled={!draft.trim() || isTyping}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal text-white transition-all hover:bg-signal/90 active:scale-95 disabled:cursor-not-allowed disabled:bg-recess disabled:text-ink-subtle"
        aria-label="Enviar mensaje"
      >
        <ArrowUp className="h-4 w-4 stroke-[2.5]" />
      </button>
    </form>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-paper text-ink lg:p-3 lg:gap-3">
      {/* Mobile Sidebar Backdrop */}
      {leftOpen && (
        <div
          className="fixed inset-0 z-30 bg-ink/25 backdrop-blur-[2px] lg:hidden"
          onClick={() => setLeftOpen(false)}
        />
      )}

      {/* LEFT SIDEBAR — Clean Translucent Warm Rail */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex h-full min-h-0 w-[272px] shrink-0 flex-col bg-paper px-3 py-3 transition-transform duration-200 lg:static lg:translate-x-0 lg:px-1 lg:py-1 ${
          leftOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Brand Row */}
        <div className="flex items-center justify-between px-2.5 py-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-signal text-white shadow-xs">
              <span className="font-serif text-base italic leading-none">L</span>
            </span>
            <h1 className="font-serif text-[26px] leading-none tracking-tight text-ink">
              Lchat
            </h1>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleCreateSession}
              className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-recess hover:text-ink"
              title="Nuevo chat"
              aria-label="Nuevo chat"
            >
              <SquarePen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setLeftOpen(false)}
              className="rounded-lg p-2 text-ink-muted transition-colors hover:bg-recess hover:text-ink lg:hidden"
              aria-label="Cerrar menú"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Primary New Chat Pill */}
        <div className="mt-2 px-1">
          <button
            type="button"
            onClick={handleCreateSession}
            className="flex w-full items-center gap-2.5 rounded-xl bg-card px-3.5 py-2.5 text-[13px] font-medium text-ink shadow-[0_1px_2px_rgba(22,21,19,0.05)] ring-1 ring-hairline/80 transition-all hover:bg-white hover:ring-ink/20"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-signal-soft text-signal">
              <SquarePen className="h-3.5 w-3.5" />
            </span>
            Nuevo chat
          </button>
        </div>

        {/* Sessions History */}
        <div className="chat-scroll mt-5 flex-1 overflow-y-auto px-1">
          <div className="mb-2 flex items-center justify-between px-2.5">
            <span className="text-[11px] font-medium tracking-wide text-ink-subtle">
              Sesiones
            </span>
            <span className="font-mono text-[10px] text-ink-subtle">
              {sessions.length}
            </span>
          </div>

          <div className="space-y-1">
            {sessions.map((s) => {
              const isActive = s.id === activeSession.id;
              const isEditing = editingSessionId === s.id;

              return (
                <div
                  key={s.id}
                  className={`group flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 transition-colors ${
                    isActive
                      ? 'bg-recess/85 text-ink'
                      : 'text-ink-muted hover:bg-recess/45 hover:text-ink'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-1">
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={editingTitle}
                        onChange={(e) => setEditingTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitRename();
                          } else if (e.key === 'Escape') {
                            cancelRename();
                          }
                        }}
                        onBlur={commitRename}
                        className="min-w-0 flex-1 rounded-lg bg-white px-2 py-1 text-xs font-medium text-ink ring-1 ring-signal/50 focus:outline-none"
                      />
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={commitRename}
                        className="rounded-md p-1 text-signal hover:bg-signal-soft"
                        aria-label="Guardar nombre"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={cancelRename}
                        className="rounded-md p-1 text-ink-subtle hover:bg-recess"
                        aria-label="Cancelar"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveId(s.id);
                          setLeftOpen(false);
                        }}
                        onDoubleClick={() => startRenaming(s)}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        title="Doble clic para renombrar"
                      >
                        <MessageSquare
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-signal' : 'text-ink-subtle'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13px] font-medium leading-snug">
                            {s.title}
                          </div>
                          <div className="font-mono text-[10px] text-ink-subtle">
                            {s.updatedAt}
                          </div>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          onClick={() => startRenaming(s)}
                          className="rounded-md p-1 text-ink-subtle transition-colors hover:bg-card hover:text-ink"
                          title="Renombrar sesión"
                          aria-label="Renombrar sesión"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {sessions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteSession(s.id)}
                            className="rounded-md p-1 text-ink-subtle transition-colors hover:bg-signal-soft hover:text-signal"
                            title="Eliminar sesión"
                            aria-label="Eliminar sesión"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Storage Clear Control */}
        <div className="mt-2 shrink-0 border-t border-hairline/80 px-1 pt-2.5 pb-1">
          {confirmClear ? (
            <div className="rounded-xl bg-card p-2.5 ring-1 ring-hairline">
              <p className="text-[11px] font-medium text-ink">
                ¿Limpiar todo el historial local?
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleClearHistory}
                  className="flex-1 rounded-lg bg-signal px-2.5 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                >
                  Sí, limpiar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="flex-1 rounded-lg bg-recess px-2.5 py-1.5 text-[11px] font-medium text-ink-muted transition-colors hover:text-ink"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-ink-muted transition-colors hover:bg-signal-soft hover:text-signal"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpiar historial
            </button>
          )}
        </div>
      </aside>

      {/* FLOATING MAIN CHAT SHEET */}
      <main className="warm-canvas sheet-shadow relative flex min-w-0 flex-1 flex-col overflow-hidden lg:rounded-3xl lg:border lg:border-hairline/75">
        {/* Minimal Floating Header */}
        <header className="z-20 flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLeftOpen(true)}
              className="rounded-xl p-2 text-ink-muted transition-colors hover:bg-recess/70 hover:text-ink lg:hidden"
              aria-label="Abrir sesiones"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Sleek Model Selector Pill */}
            <div ref={modelMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setModelMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full bg-paper/85 px-3.5 py-1.5 text-left ring-1 ring-hairline/90 transition-all hover:bg-recess/70 hover:ring-ink/20"
              >
                <span className="h-2 w-2 rounded-full bg-signal" />
                <span className="text-[13px] font-medium text-ink">
                  {activeModel.name}
                </span>
                <span className="hidden font-mono text-[10px] text-ink-subtle sm:inline">
                  {activeModel.contextWindow}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-ink-muted transition-transform ${
                    modelMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {modelMenuOpen && (
                <div className="absolute left-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-2xl bg-white p-1.5 shadow-[0_18px_48px_-12px_rgba(22,21,19,0.2)] ring-1 ring-ink/10">
                  <div className="flex items-center justify-between px-3 py-2 text-[11px] font-medium text-ink-subtle">
                    <span>Modelos disponibles</span>
                    <span className="font-mono text-[10px]">{MODELS.length}</span>
                  </div>
                  <div className="chat-scroll max-h-80 overflow-y-auto space-y-0.5">
                    {MODELS.map((m) => {
                      const selected = m.id === activeModel.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            patchActiveSession((s) => ({ ...s, modelId: m.id }));
                            setModelMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                            selected
                              ? 'bg-paper text-ink ring-1 ring-signal/25'
                              : 'text-ink hover:bg-paper/65'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {selected && (
                                <span className="h-1.5 w-1.5 rounded-full bg-signal" />
                              )}
                              <span className="truncate text-[13px] font-medium">
                                {m.name}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-ink-subtle">
                              {m.providerLabel} · {m.contextWindow}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-medium ${
                              selected
                                ? 'bg-signal text-white'
                                : 'bg-recess/80 text-ink-muted'
                            }`}
                          >
                            {m.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Active Session Title (clickable to rename) */}
            {!isEmptyChat && (
              <button
                type="button"
                onClick={() => startRenaming(activeSession)}
                className="hidden max-w-[240px] items-center gap-1.5 truncate rounded-full px-3 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-recess/60 hover:text-ink sm:flex"
                title="Clic para renombrar sesión"
              >
                <span className="truncate">{activeSession.title}</span>
                <Pencil className="h-3 w-3 shrink-0 opacity-60" />
              </button>
            )}

            {/* Discrete Settings Button (closed by default) */}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="relative flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-recess/70 hover:text-ink"
              title="Ajustes del asistente"
              aria-label="Abrir ajustes"
            >
              <Settings className="h-4 w-4" />
              {settings.enabledTools.length > 0 && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-signal" />
              )}
            </button>
          </div>
        </header>

        {/* BODY: Centered Hero Empty State OR Flowing Conversation */}
        {isEmptyChat ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4 pb-12 sm:px-6">
            <div className="animate-fade-up w-full max-w-2xl text-center">
              <div className="mx-auto mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-signal-soft text-signal">
                <span className="font-serif text-2xl italic leading-none">L</span>
              </div>
              <h2 className="font-serif text-4xl tracking-tight text-ink sm:text-5xl">
                Bienvenido a Lchat
              </h2>
              <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-ink-muted">
                Tu espacio de práctica para explorar modelos y agentes de IA. Elige un
                modelo arriba y comienza a escribir.
              </p>

              <div className="mt-8 text-left">{composerElement}</div>
            </div>
          </div>
        ) : (
          <>
            <div className="chat-scroll flex-1 overflow-y-auto px-4 py-4 sm:px-8">
              <div className="mx-auto max-w-2xl space-y-7 pb-6">
                {activeSession.messages.map((msg) => {
                  const isUser = msg.role === 'user';

                  if (isUser) {
                    return (
                      <div key={msg.id} className="animate-fade-up flex justify-end">
                        <div className="max-w-[82%] rounded-2xl rounded-br-md bg-recess/90 px-4 py-3 text-[15px] leading-relaxed text-ink sm:max-w-[75%]">
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      </div>
                    );
                  }

                  const msgModel =
                    MODELS.find((m) => m.id === msg.modelId)?.name ?? activeModel.name;

                  return (
                    <article
                      key={msg.id}
                      className="animate-fade-up group flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full bg-signal" />
                          <span className="text-xs font-semibold text-ink">
                            {msgModel}
                          </span>
                          <span className="font-mono text-[10px] text-ink-subtle">
                            {msg.timestamp}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleCopyMessage(msg)}
                          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-ink-subtle opacity-0 transition-all hover:bg-recess/70 hover:text-ink group-hover:opacity-100"
                          title="Copiar respuesta"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-signal" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copiar
                            </>
                          )}
                        </button>
                      </div>

                      {msg.toolTrace && msg.toolTrace.length > 0 && (
                        <CollapsibleToolTrace entries={msg.toolTrace} />
                      )}

                      <div className="space-y-1.5 pl-4">
                        {renderFormattedText(msg.content)}
                      </div>

                      {msg.usage && (
                        <div
                          className="pl-4 font-mono text-[10.5px] text-ink-subtle"
                          title={`Entrada: ${msg.usage.promptTokens} tokens · Salida: ${msg.usage.outputTokens} tokens`}
                        >
                          {msg.usage.totalTokens} tokens · {formatDuration(msg.usage.durationMs)}
                        </div>
                      )}
                    </article>
                  );
                })}

                {isTyping && (
                  <div className="animate-fade-up flex items-center gap-2.5 pl-4 text-xs text-ink-muted">
                    <span className="h-2 w-2 rounded-full bg-signal dot-pulse" />
                    <span>Escribiendo…</span>
                  </div>
                )}

                <div ref={endRef} />
              </div>
            </div>

            {/* Bottom Floating Composer */}
            <div className="bg-gradient-to-t from-card via-card/95 to-transparent px-4 pb-4 pt-2 sm:px-8 sm:pb-6">
              <div className="mx-auto max-w-2xl">{composerElement}</div>
            </div>
          </>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onChange={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
