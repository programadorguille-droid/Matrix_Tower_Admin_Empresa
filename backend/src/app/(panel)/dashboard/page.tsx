"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useLive, PageHeader, Card, StatCard, Badge, LiveDot, Spinner } from "@/components/ui";
import { money, formatNumber, formatDateTime } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Insight = { severity: string; title: string; description: string; action: string };
type Data = {
  mode: string;
  stats: Record<string, number>;
  recent: { id: number; type: string; description: string; amount: number; createdAt: string }[];
  dailyIncome: { label: string; total: number }[];
  insights: Insight[];
};

const severityTone: Record<string, string> = {
  info: "bg-sky-500/10 border-sky-400/30",
  warning: "bg-amber-500/10 border-amber-400/30",
  danger: "bg-rose-500/10 border-rose-400/30",
};

export default function DashboardPage() {
  const [data, setData] = useState<Data | null>(null);
  const [me, setMe] = useState<{ name: string } | null>(null);

  const load = useCallback(async () => {
    const [dashRes, meRes] = await Promise.all([
      fetch("/api/dashboard").then((r) => r.json()),
      fetch("/api/auth").then((r) => r.json()),
    ]);
    if (dashRes.stats) setData(dashRes);
    if (meRes.user?.name) setMe(meRes.user);
  }, []);

  useLive(load, 7000);

  if (!data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const s = data.stats;
  const maxDay = Math.max(1, ...data.dailyIncome.map((d) => d.total));

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={
          <span>
            Hola, <span className="gradient-text">{me?.name ?? "bienvenido"}</span> 👋
          </span>
        }
        subtitle="Resumen en tiempo real de toda tu operación."
        actions={
          <>
            <Badge tone={data.mode === "demo" ? "warning" : "success"}>
              {data.mode === "demo" ? "🧪 MODO EJEMPLO" : "🚀 MODO REAL"}
            </Badge>
            <Badge tone="info">
              <LiveDot /> En vivo
            </Badge>
          </>
        }
      />

      {/* Métricas principales */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Ingresos" value={money(s.income)} icon="💚" accent="green" sub={`${s.pendingInvoices} facturas pendientes`} />
        <StatCard label="Gastos" value={money(s.expense)} icon="🔻" accent="red" sub="salidas registradas" />
        <StatCard label="Neto" value={money(s.net)} icon="💠" accent={s.net >= 0 ? "cyan" : "red"} sub="ingresos − gastos" />
        <StatCard label="Por cobrar" value={money(s.pendingAmount)} icon="🧾" accent="blue" sub={`${s.overdueInvoices} vencidas`} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Stock total" value={formatNumber(s.totalStock)} icon="📦" accent="fuchsia" sub={`${s.productCount} productos`} />
        <StatCard label="Stock bajo" value={formatNumber(s.lowStockCount)} icon="⚠️" accent="amber" sub="por debajo del mínimo" />
        <StatCard label="Empleados activos" value={formatNumber(s.activeEmployees)} icon="👥" accent="blue" sub={`${s.employeeCount} en total`} />
        <StatCard label="Cuentas" value={formatNumber(s.accountCount)} icon="🧮" accent="cyan" sub={`Patrimonio ${money(s.equity)}`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {/* Gráfica de ingresos */}
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-bold text-white">Ingresos últimos 7 días</h3>
            <Badge tone="brand">⚡ tiempo real</Badge>
          </div>
          <div className="flex h-40 items-end gap-2 sm:gap-3">
            {data.dailyIncome.map((d, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[10px] text-slate-400">{d.total > 0 ? `$${Math.round(d.total)}` : ""}</span>
                <div
                  className="w-full rounded-t-lg bg-brand-gradient transition-all duration-700"
                  style={{ height: `${Math.max(4, (d.total / maxDay) * 100)}%` }}
                  title={money(d.total)}
                />
                <span className="text-[10px] capitalize text-slate-500">{d.label}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Insights de Zendaya */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <img src="/zendaya.png" alt="Zendaya" className="h-9 w-9 rounded-full object-cover ring-2 ring-fuchsia-400/50" />
            <div>
              <h3 className="font-bold leading-tight text-white">Zendaya te recomienda</h3>
              <p className="text-xs text-slate-400">Detección automática de errores</p>
            </div>
          </div>
          <div className="space-y-3">
            {data.insights.map((ins, i) => (
              <div key={i} className={cn("rounded-xl border p-3", severityTone[ins.severity])}>
                <p className="text-sm font-semibold text-white">{ins.title}</p>
                <p className="mt-0.5 text-xs text-slate-300">{ins.description}</p>
                <p className="mt-1.5 text-xs font-medium text-fuchsia-300">→ {ins.action}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Movimientos recientes */}
      <Card className="mt-6 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-bold text-white">Movimientos recientes</h3>
          <Link href="/transactions" className="text-sm font-medium text-fuchsia-300 hover:text-fuchsia-200">
            Ver todo →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                <th className="pb-2 pr-4 font-medium">Descripción</th>
                <th className="pb-2 pr-4 font-medium">Tipo</th>
                <th className="pb-2 pr-4 text-right font-medium">Monto</th>
                <th className="pb-2 text-right font-medium">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {data.recent.map((t) => (
                <tr key={t.id} className="border-b border-white/5 last:border-0">
                  <td className="py-3 pr-4 text-slate-200">{t.description}</td>
                  <td className="py-3 pr-4">
                    <Badge tone={t.type === "income" ? "success" : "danger"}>
                      {t.type === "income" ? "Ingreso" : "Gasto"}
                    </Badge>
                  </td>
                  <td className={cn("py-3 pr-4 text-right font-semibold", t.type === "income" ? "text-emerald-300" : "text-rose-300")}>
                    {t.type === "income" ? "+" : "−"}{money(t.amount)}
                  </td>
                  <td className="py-3 text-right text-slate-400">{formatDateTime(t.createdAt)}</td>
                </tr>
              ))}
              {data.recent.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    Sin movimientos todavía.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
