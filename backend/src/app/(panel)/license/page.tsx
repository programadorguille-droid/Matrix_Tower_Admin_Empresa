"use client";

import { useCallback, useEffect, useState } from "react";
import { useToast, PageHeader, Card, Badge, Button, Field, Input, Select, Modal } from "@/components/ui";
import { formatDate } from "@/lib/utils";
import { getMachineId } from "@/lib/machineId";
import { cn } from "@/lib/utils";

type LicenseInfo = { cliente: string; plan: string; mac: string | null; expiresAt: string | null; key: string; activatedAt: string | null };
type HistoryItem = { id: number; cliente: string; email: string | null; mac: string | null; plan: string; key: string; expiresAt: string | null; createdAt: string };
type Data = {
  role: string;
  status: "trial" | "active" | "expired";
  trialDaysLeft: number;
  trialDaysTotal: number;
  trialEndsAt: string | null;
  machineId: string | null;
  license: LicenseInfo | null;
  history: HistoryItem[];
};

const emptyGen = { cliente: "", email: "", plan: "empresarial", mac: "", days: "" };

export default function LicensePage() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [machineId, setMachineId] = useState("");
  const [key, setKey] = useState("");
  const [actBusy, setActBusy] = useState(false);
  const [genOpen, setGenOpen] = useState(false);
  const [gen, setGen] = useState(emptyGen);
  const [genBusy, setGenBusy] = useState(false);
  const [generated, setGenerated] = useState<{ key: string; cliente: string; plan: string } | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/license").then((r) => r.json());
    if (res.status) setData(res);
  }, []);

  useEffect(() => {
    load();
    setMachineId(getMachineId());
  }, [load]);

  async function activate(e: React.FormEvent) {
    e.preventDefault();
    setActBusy(true);
    try {
      const res = await fetch("/api/license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate", key, machineId }),
      });
      const d = await res.json();
      if (res.ok) {
        toast("¡Licencia activada! Programa liberado 🎉");
        setKey("");
        await load();
      } else {
        toast(d.error ?? "Error al activar", "error");
        if (d.hint) toast(d.hint, "info");
      }
    } finally {
      setActBusy(false);
    }
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    setGenBusy(true);
    try {
      const res = await fetch("/api/license", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          cliente: gen.cliente,
          email: gen.email,
          mac: gen.mac,
          plan: gen.plan,
          days: gen.days ? Number(gen.days) : null,
        }),
      });
      const d = await res.json();
      if (res.ok) {
        setGenerated({ key: d.key, cliente: d.cliente, plan: d.plan });
        toast("Licencia personalizada generada 🔑");
        await load();
      } else {
        toast(d.error ?? "Error al generar", "error");
      }
    } finally {
      setGenBusy(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast("Copiado al portapapeles 📋");
    } catch {
      toast("No se pudo copiar", "error");
    }
  }

  if (!data) return null;

  const pct = Math.max(0, Math.min(100, (data.trialDaysLeft / data.trialDaysTotal) * 100));

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Licencia 🔑"
        subtitle="Claves personalizadas, prueba de 30 días y activación por máquina (MAC)."
        actions={
          data.role === "admin" ? <Button onClick={() => { setGenerated(null); setGen(emptyGen); setGenOpen(true); }}>＋ Generar licencia</Button> : undefined
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Estado */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-slate-400">Estado del programa</p>
              {data.status === "active" ? (
                <p className="mt-1 text-2xl font-bold text-emerald-300">Licencia activa ✓</p>
              ) : data.status === "trial" ? (
                <p className="mt-1 text-2xl font-bold text-amber-300">Periodo de prueba</p>
              ) : (
                <p className="mt-1 text-2xl font-bold text-rose-300">Prueba vencida</p>
              )}
            </div>
            <Badge tone={data.status === "active" ? "success" : data.status === "trial" ? "warning" : "danger"}>
              {data.status === "active" ? "🔓 Liberado" : data.status === "trial" ? "⏳ En prueba" : "🔒 Bloqueado"}
            </Badge>
          </div>

          {data.status === "trial" && (
            <div className="mt-5">
              <div className="mb-1.5 flex justify-between text-xs text-slate-400">
                <span>Progreso de la prueba</span>
                <span>{data.trialDaysLeft} / {data.trialDaysTotal} días</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-brand-gradient transition-all duration-700" style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}

          {data.license ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-xs text-slate-400">Licenciado a</p>
                <p className="font-semibold text-white">{data.license.cliente}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-xs text-slate-400">Plan</p>
                <p className="font-semibold capitalize text-white">{data.license.plan}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-xs text-slate-400">Vencimiento</p>
                <p className="font-semibold text-white">{data.license.expiresAt ? formatDate(data.license.expiresAt) : "Perpetua"}</p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                <p className="text-xs text-slate-400">Máquina (MAC)</p>
                <p className="font-mono text-xs text-white">{data.license.mac ?? "Libre / no vinculada"}</p>
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
              {data.status === "trial"
                ? "Aún no hay una licencia activa. Actívala para liberar el programa de forma permanente (sin límite de 30 días)."
                : "El periodo de prueba terminó. Pega tu clave personalizada para desbloquear Matrix Tower."}
            </div>
          )}
        </Card>

        {/* Activación */}
        <Card className="p-5">
          <h3 className="font-bold text-white">Activar licencia</h3>
          <p className="mt-1 text-xs text-slate-400">Quita los 30 días y libera el programa.</p>

          <div className="mt-4">
            <p className="mb-1.5 text-xs text-slate-400">Tu ID de máquina</p>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={machineId}
                className="w-full rounded-xl border border-white/15 bg-slate-900/60 px-3 py-2 font-mono text-xs text-slate-300"
              />
              <Button size="sm" variant="secondary" onClick={() => copy(machineId)}>Copiar</Button>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-500">Envíalo junto con tu pedido para que tu licencia quede vinculada a esta máquina.</p>
          </div>

          <form onSubmit={activate} className="mt-4 space-y-3">
            <Field label="Clave de licencia">
              <Input
                required
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="MT-XXXXXX-XXXXXX-…"
                className="font-mono text-xs"
              />
            </Field>
            <Button type="submit" className="w-full" disabled={actBusy}>
              {actBusy ? "Activando…" : "🔓 Activar y liberar"}
            </Button>
          </form>
        </Card>
      </div>

      {/* Historial de licencias generadas */}
      <Card className="mt-6 p-5">
        <h3 className="font-bold text-white">Licencias generadas</h3>
        <p className="mb-4 text-xs text-slate-400">Cada clave es única y personal (no se repite aunque se genere dos veces para el mismo cliente).</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                <th className="pb-2 pr-4 font-medium">Cliente</th>
                <th className="pb-2 pr-4 font-medium">Plan</th>
                <th className="pb-2 pr-4 font-medium">MAC</th>
                <th className="pb-2 pr-4 font-medium">Vencimiento</th>
                <th className="pb-2 pr-4 font-medium">Clave</th>
                <th className="pb-2 text-right font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {data.history.map((h) => (
                <tr key={h.id} className="border-b border-white/5 last:border-0">
                  <td className="py-3 pr-4 text-slate-200">{h.cliente}</td>
                  <td className="py-3 pr-4 capitalize text-slate-300">{h.plan}</td>
                  <td className="py-3 pr-4 font-mono text-xs text-slate-500">{h.mac ?? "Libre"}</td>
                  <td className="py-3 pr-4 text-slate-400">{h.expiresAt ? formatDate(h.expiresAt) : "Perpetua"}</td>
                  <td className="py-3 pr-4">
                    <button onClick={() => copy(h.key)} className="btn-float max-w-[220px] truncate rounded-lg bg-white/5 px-2 py-1 font-mono text-[11px] text-fuchsia-300 hover:bg-white/10" title={h.key}>
                      {h.key}
                    </button>
                  </td>
                  <td className="py-3 text-right">
                    <button onClick={() => copy(h.key)} className="btn-float rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-white/20">📋</button>
                  </td>
                </tr>
              ))}
              {data.history.length === 0 && (
                <tr><td colSpan={6} className="py-6 text-center text-slate-500">Aún no se han generado licencias.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Modal generador */}
      <Modal open={genOpen} onClose={() => setGenOpen(false)} title="Generar licencia personalizada" wide>
        {generated ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4">
              <p className="text-sm font-semibold text-emerald-200">✅ Licencia generada para {generated.cliente} ({generated.plan})</p>
              <div className="mt-3 flex items-center gap-2">
                <code className="flex-1 break-all rounded-lg bg-slate-900/70 px-3 py-2 text-xs text-fuchsia-300">{generated.key}</code>
                <Button size="sm" variant="secondary" onClick={() => copy(generated.key)}>Copiar</Button>
              </div>
            </div>
            <Button variant="ghost" onClick={() => setGenerated(null)}>Generar otra</Button>
          </div>
        ) : (
          <form onSubmit={generate} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Cliente">
                <Input required value={gen.cliente} onChange={(e) => setGen({ ...gen, cliente: e.target.value })} placeholder="Nombre del cliente" />
              </Field>
              <Field label="Correo (opcional)">
                <Input type="email" value={gen.email} onChange={(e) => setGen({ ...gen, email: e.target.value })} placeholder="cliente@correo.com" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Plan">
                <Select value={gen.plan} onChange={(e) => setGen({ ...gen, plan: e.target.value })}>
                  <option value="empresarial">Empresarial</option>
                  <option value="premium">Premium</option>
                  <option value="distribuidor">Distribuidor</option>
                </Select>
              </Field>
              <Field label="Duración">
                <Select value={gen.days} onChange={(e) => setGen({ ...gen, days: e.target.value })}>
                  <option value="">Perpetua (sin vencimiento)</option>
                  <option value="30">30 días</option>
                  <option value="90">90 días</option>
                  <option value="365">1 año</option>
                </Select>
              </Field>
            </div>
            <Field label="MAC a vincular (opcional)" hint="Si la dejas vacía, la licencia funciona en cualquier máquina. Si la llenas, solo funcionará en esa máquina.">
              <Input value={gen.mac} onChange={(e) => setGen({ ...gen, mac: e.target.value })} placeholder="AA:BB:CC:DD:EE:FF" className="font-mono" />
            </Field>
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setGenOpen(false)}>Cancelar</Button>
              <Button type="submit" className="flex-1" disabled={genBusy}>{genBusy ? "Generando…" : "Generar clave"}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
