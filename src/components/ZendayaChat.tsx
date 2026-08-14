"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "¿Cómo va mi inventario?",
  "¿Cuánto he vendido?",
  "¿Hay facturas vencidas?",
  "Revisa la seguridad",
  "Me llamo Ana",
];

function ChatBubble({ role, content }: Msg) {
  const lines = content.split("\n");
  return (
    <div className={cn("flex gap-2.5", role === "user" ? "justify-end" : "justify-start")}>
      {role === "assistant" && (
        <img src="/zendaya.png" alt="Zendaya" className="h-8 w-8 shrink-0 rounded-full object-cover ring-2 ring-fuchsia-400/50" />
      )}
      <div
        className={cn(
          "max-w-[80%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed",
          role === "user"
            ? "bg-brand-gradient text-white"
            : "bg-white/10 text-slate-100",
        )}
      >
        {lines.map((l, i) => (
          <p key={i} className={l.startsWith("•") ? "pl-1" : ""}>
            {l || "\u00A0"}
          </p>
        ))}
      </div>
    </div>
  );
}

export function ZendayaChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, typing, open]);

  async function init() {
    if (initialized) return;
    setInitialized(true);
    try {
      const res = await fetch("/api/zendaya");
      const data = await res.json();
      if (data.greeting) {
        setMessages([{ role: "assistant", content: data.greeting }]);
      }
    } catch {
      setMessages([
        { role: "assistant", content: "¡Hola! Soy Zendaya 💜 Tu asistente de Matrix Tower. ¿En qué te ayudo?" },
      ]);
    }
  }

  async function send(text?: string) {
    const message = (text ?? input).trim();
    if (!message || typing) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", content: message }]);
    setTyping(true);
    try {
      const res = await fetch("/api/zendaya", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = await res.json();
      if (data.reply) {
        setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: "Ups, no pude procesar eso 😅. Intenta de nuevo." }]);
      }
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "Se perdió la conexión. Verifica la red e inténtalo de nuevo." }]);
    } finally {
      setTyping(false);
    }
  }

  return (
    <>
      {/* Botón flotante */}
      <button
        onClick={() => {
          setOpen((o) => !o);
          if (!open) init();
        }}
        className="btn-float animate-pulse-ring fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-full bg-brand-gradient py-2 pl-2 pr-4 text-white shadow-xl"
        aria-label="Abrir asistente Zendaya"
      >
        <img src="/zendaya.png" alt="Zendaya" className="h-10 w-10 rounded-full object-cover ring-2 ring-white/60" />
        <span className="text-sm font-bold">Zendaya</span>
        {!open && (
          <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
          </span>
        )}
      </button>

      {/* Panel de chat */}
      {open && (
        <div className="glass-strong animate-fade-up fixed bottom-24 right-4 z-50 flex h-[min(34rem,72vh)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl shadow-2xl">
          {/* Encabezado */}
          <div className="bg-brand-gradient-soft flex items-center gap-3 border-b border-white/10 px-4 py-3">
            <div className="relative">
              <img src="/zendaya.png" alt="Zendaya" className="h-11 w-11 rounded-full object-cover ring-2 ring-fuchsia-400/60" />
              <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0a0e1c] bg-emerald-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="gradient-text text-base font-extrabold leading-tight">Zendaya</p>
              <p className="text-[11px] text-slate-400">IA de Matrix Tower · aprende de ti</p>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="btn-float flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
              aria-label="Cerrar chat"
            >
              ✕
            </button>
          </div>

          {/* Mensajes */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((m, i) => (
              <ChatBubble key={i} role={m.role} content={m.content} />
            ))}
            {typing && (
              <div className="flex items-center gap-2.5">
                <img src="/zendaya.png" alt="Zendaya" className="h-8 w-8 rounded-full object-cover ring-2 ring-fuchsia-400/50" />
                <div className="flex items-center gap-1 rounded-2xl bg-white/10 px-4 py-3">
                  <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-400" />
                  <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-400" style={{ animationDelay: "0.15s" }} />
                  <span className="typing-dot h-2 w-2 rounded-full bg-fuchsia-400" style={{ animationDelay: "0.3s" }} />
                </div>
              </div>
            )}
            {messages.length === 0 && !typing && (
              <div className="space-y-2">
                <p className="text-sm text-slate-400">Pregúntame cualquier cosa de tus módulos 👇</p>
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => send(s)}
                    className="btn-float block w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left text-sm text-slate-200 hover:border-fuchsia-400/40 hover:bg-fuchsia-500/10"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Entrada */}
          <div className="border-t border-white/10 p-3">
            <div className="flex items-center gap-2">
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && send()}
                placeholder="Escribe tu mensaje…"
                className="w-full rounded-full border border-white/15 bg-slate-900/70 px-4 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-fuchsia-400/60 focus:ring-2 focus:ring-fuchsia-500/30"
              />
              <button
                onClick={() => send()}
                disabled={!input.trim() || typing}
                className="btn-float flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-gradient text-white disabled:opacity-40"
                aria-label="Enviar"
              >
                ➤
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
