"use client";

import { useCallback, useState } from "react";
import { useLive, PageHeader, Card, Badge, EmptyState } from "@/components/ui";
import { formatDateTime } from "@/lib/utils";

type AuditLog = { id: number; userName: string; action: string; entity: string | null; details: string | null; ip: string | null; createdAt: string };

const actionTone: Record<string, "success" | "danger" | "info" | "warning" | "neutral"> = {
  login: "success",
  logout: "neutral",
  login_failed: "danger",
  create: "info",
  update: "warning",
  delete: "danger",
  export: "info",
  switch_mode: "warning",
};

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/security").then((r) => r.json());
    if (Array.isArray(res.audit)) {
      setLogs(res.audit);
      setLoaded(true);
    }
  }, []);

  useLive(load, 6000);

  const visible = logs.filter((l) => (filter ? l.action === filter || (l.entity ?? "").toLowerCase() === filter : true));
  const actions = Array.from(new Set(logs.map((l) => l.action)));

  return (
    <div className="animate-fade-up">
      <PageHeader title="Auditoría 📜" subtitle="Trazabilidad completa de accesos y operaciones." />

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          onClick={() => setFilter("")}
          className={`btn-float rounded-full px-3 py-1.5 text-xs font-semibold ${filter === "" ? "bg-brand-gradient text-white" : "bg-white/10 text-slate-300"}`}
        >
          Todos
        </button>
        {actions.map((a) => (
          <button
            key={a}
            onClick={() => setFilter(a)}
            className={`btn-float rounded-full px-3 py-1.5 text-xs font-semibold ${filter === a ? "bg-brand-gradient text-white" : "bg-white/10 text-slate-300"}`}
          >
            {a}
          </button>
        ))}
      </div>

      <Card className="p-0">
        {loaded && visible.length === 0 ? (
          <div className="p-6">
            <EmptyState icon="📜" title="Sin registros de auditoría" description="Las operaciones quedarán registradas aquí automáticamente." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3 font-medium">Fecha</th>
                  <th className="px-4 py-3 font-medium">Usuario</th>
                  <th className="px-4 py-3 font-medium">Acción</th>
                  <th className="px-4 py-3 font-medium">Entidad</th>
                  <th className="px-4 py-3 font-medium">Detalle</th>
                  <th className="px-4 py-3 font-medium">IP</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((l) => (
                  <tr key={l.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-400">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-3 text-slate-200">{l.userName}</td>
                    <td className="px-4 py-3">
                      <Badge tone={actionTone[l.action] ?? "neutral"}>{l.action}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{l.entity ?? "—"}</td>
                    <td className="px-4 py-3 text-slate-300">{l.details ?? "—"}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{l.ip ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
