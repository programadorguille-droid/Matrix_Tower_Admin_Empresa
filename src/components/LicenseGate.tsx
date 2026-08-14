"use client";

import { useEffect, useState } from "react";
import { getMachineId } from "@/lib/machineId";
import { Button, Input, Field } from "@/components/ui";
import { cn } from "@/lib/utils";

type Status = {
  status: "trial" | "active" | "expired";
  trialDaysLeft: number;
  trialDaysTotal: number;
  license: { cliente: string; plan: string } | null;
};

function ActivationForm({ compact }: { compact?: boolean }) {
  const [key, setKey] = useState("");
  const [machineId, setMachineId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMachineId(getMachineId());
  }, []);

  async function activate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate", key, machineId }),
      });
      const data = await res.json();
      if (res.ok) {
        window.location.reload();
      } else {
        setError(data.error + (data.hint ? " " + data.hint : ""));
      }
    } catch {
      setError("Error de conexión al activar.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={activate} className={cn("space-y-4", compact && "space-y-3")}>
      <Field label="Clave de licencia" hint="Pega la clave completa (empieza con MT-).">
        <Input
          required
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="MT-XXXXXX-XXXXXX-…"
          className="font-mono"
        />
      </Field>
      <Field label="ID de máquina (MAC)" hint="Se detecta automáticamente. Solo cámbialo si tu licencia está vinculada a un MAC específico.">
        <Input value={machineId} onChange={(e) => setMachineId(e.target.value)} className="font-mono" />
      </Field>
      {error && (
        <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          ⚠️ {error}
        </div>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? "Activando…" : "🔓 Activar y liberar programa"}
      </Button>
    </form>
  );
}

export function LicenseGate() {
  const [status, setStatus] = useState<Status | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    fetch("/api/license")
      .then((r) => r.json())
      .then((d) => d.status && setStatus(d))
      .catch(() => {});
  }, []);

  if (!status) return null;

  // Programa bloqueado: prueba vencida sin licencia activa
  if (status.status === "expired") {
    return (
      <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-sm">
        <div className="glass-strong animate-fade-up w-full max-w-md rounded-3xl p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <img src="/logo.png" alt="Matrix Tower" className="h-12 w-12 rounded-xl object-cover ring-2 ring-fuchsia-400/40" />
            <div>
              <h2 className="gradient-text text-xl font-extrabold">Periodo de prueba vencido</h2>
              <p className="text-xs text-slate-400">Activa tu licencia para seguir usando Matrix Tower.</p>
            </div>
          </div>
          <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-3">
            <span className="text-2xl">⏳</span>
            <p className="text-sm text-amber-200">
              Los 30 días de prueba terminaron. Pide tu <strong>clave personalizada</strong> y pégala aquí para liberar el programa.
            </p>
          </div>
          <ActivationForm />
        </div>
      </div>
    );
  }

  // Prueba activa: banner con contador + opción de activar
  if (status.status === "trial" && !dismissed) {
    return (
      <>
        <div className="animate-fade-up fixed bottom-5 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 sm:bottom-6">
          <div className="glass-strong flex items-center gap-3 rounded-2xl border border-fuchsia-400/30 px-4 py-3 shadow-2xl">
            <span className="text-2xl">🕒</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-white">
                Prueba: {status.trialDaysLeft} de {status.trialDaysTotal} días restantes
              </p>
              <p className="text-xs text-slate-400">Activa una licencia para liberar el programa de forma permanente.</p>
            </div>
            <Button size="sm" onClick={() => setShowModal(true)}>🔑 Activar</Button>
            <button
              onClick={() => setDismissed(true)}
              className="btn-float flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20"
              aria-label="Cerrar"
            >
              ✕
            </button>
          </div>
        </div>

        {showModal && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/70 p-4 backdrop-blur-sm" onClick={() => setShowModal(false)}>
            <div className="glass-strong animate-fade-up w-full max-w-md rounded-3xl p-6 sm:p-8" onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <img src="/zendaya.png" alt="Zendaya" className="h-11 w-11 rounded-full object-cover ring-2 ring-fuchsia-400/50" />
                  <div>
                    <h3 className="text-lg font-bold text-white">Activar licencia</h3>
                    <p className="text-xs text-slate-400">Libera el programa al instante.</p>
                  </div>
                </div>
                <button onClick={() => setShowModal(false)} className="btn-float flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20">✕</button>
              </div>
              <ActivationForm />
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
