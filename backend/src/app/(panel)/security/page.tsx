"use client";

import { useCallback, useState } from "react";
import { useLive, PageHeader, Card, Badge, LiveDot } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Event = { id: number; type: string; severity: string; description: string; ip: string | null; createdAt: string };
type DbInfo = { engine: string; host: string; port: string; database: string; encrypted: boolean; masterProtected: boolean };
type Side = { side: string; icon: string; status: string; detail: string };
type Data = {
  events: Event[];
  audit: { id: number; userName: string; action: string; details: string | null; createdAt: string }[];
  stats: { activeSessions: number; totalUsers: number; failedLogins: number; totalEvents: number };
  db: DbInfo;
  sixSides: Side[];
};

const severityMeta: Record<string, { label: string; tone: "success" | "warning" | "danger" | "info" }> = {
  low: { label: "Baja", tone: "info" },
  medium: { label: "Media", tone: "warning" },
  high: { label: "Alta", tone: "danger" },
  critical: { label: "Crítica", tone: "danger" },
};

export default function SecurityPage() {
  const [data, setData] = useState<Data | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/security").then((r) => r.json());
    if (res.sixSides) setData(res);
  }, []);

  useLive(load, 6000);

  if (!data) {
    return (
      <div className="animate-fade-up">
        <PageHeader title="Seguridad 🛡️" subtitle="Cargando el Guardián…" />
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Guardián de Seguridad 🛡️"
        subtitle="Blindaje total de 6 lados, auditoría y protección de base de datos."
        actions={<Badge tone="success"><LiveDot /> Blindaje activo</Badge>}
      />

      {/* Estado de la base de datos */}
      <Card className="mb-4 p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-gradient-soft text-2xl">🗄️</div>
            <div>
              <p className="font-bold text-white">Base de datos protegida</p>
              <p className="text-sm text-slate-400">
                {data.db.engine} · {data.db.host}:{data.db.port} · {data.db.database}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="success">🔒 Cifrado activo</Badge>
            <Badge tone="success">🔑 Acceso maestro *240712</Badge>
            <Badge tone="success">🚪 Puerto {data.db.port}</Badge>
          </div>
        </div>
      </Card>

      {/* Blindaje de 6 lados */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {data.sixSides.map((s) => (
          <Card key={s.side} className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-2xl">{s.icon}</span>
              <Badge tone="success">{s.status}</Badge>
            </div>
            <p className="mt-2 font-bold text-white">{s.side}</p>
            <p className="mt-0.5 text-xs text-slate-400">{s.detail}</p>
          </Card>
        ))}
      </div>

      {/* Métricas */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-white">{data.stats.activeSessions}</p>
          <p className="text-xs text-slate-400">Sesiones activas</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-white">{data.stats.totalUsers}</p>
          <p className="text-xs text-slate-400">Usuarios</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-amber-300">{data.stats.failedLogins}</p>
          <p className="text-xs text-slate-400">Logins fallidos</p>
        </Card>
        <Card className="p-4 text-center">
          <p className="text-2xl font-bold text-fuchsia-300">{data.stats.totalEvents}</p>
          <p className="text-xs text-slate-400">Eventos registrados</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Eventos de seguridad */}
        <Card className="p-0">
          <div className="border-b border-white/10 px-4 py-3 text-sm font-bold text-white">Eventos de seguridad</div>
          <div className="max-h-96 divide-y divide-white/5 overflow-y-auto">
            {data.events.map((e) => {
              const meta = severityMeta[e.severity] ?? severityMeta.low;
              return (
                <div key={e.id} className="flex items-start gap-3 px-4 py-3">
                  <Badge tone={meta.tone} className="mt-0.5 shrink-0">{meta.label}</Badge>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-slate-200">{e.description}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatDateTime(e.createdAt)} · {e.ip ?? "—"} · {e.type}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Últimos accesos */}
        <Card className="p-0">
          <div className="border-b border-white/10 px-4 py-3 text-sm font-bold text-white">Últimos accesos (auditoría)</div>
          <div className="max-h-96 divide-y divide-white/5 overflow-y-auto">
            {data.audit.slice(0, 20).map((a) => (
              <div key={a.id} className="flex items-start gap-3 px-4 py-3">
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", a.action === "login_failed" ? "bg-rose-400" : "bg-emerald-400")} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-slate-200">
                    <span className="font-semibold text-white">{a.userName}</span> · {a.action}
                  </p>
                  <p className="text-xs text-slate-500">{a.details ?? "—"} · {formatDateTime(a.createdAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
