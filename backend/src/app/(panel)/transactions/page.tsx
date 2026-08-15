"use client";

import { useCallback, useState } from "react";
import { useLive, useToast, PageHeader, Card, Badge, Button, Field, Input, Select, Modal, EmptyState } from "@/components/ui";
import { money, formatDateTime, num } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Tx = { id: number; type: string; description: string; category: string | null; amount: number; createdAt: string };

const emptyForm = { id: 0, type: "income", description: "", category: "", amount: "" };

export default function TransactionsPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Tx[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<"all" | "income" | "expense">("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/transactions").then((r) => r.json());
    if (Array.isArray(res.data)) {
      setRows(res.data);
      setLoaded(true);
    }
  }, []);

  useLive(load, 5000);

  const income = rows.filter((r) => r.type === "income").reduce((s, r) => s + r.amount, 0);
  const expense = rows.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);

  function openNew() {
    setForm(emptyForm);
    setOpen(true);
  }
  function openEdit(t: Tx) {
    setForm({ id: t.id, type: t.type, description: t.description, category: t.category ?? "", amount: String(t.amount) });
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = form.id > 0;
      const res = await fetch(isEdit ? `/api/transactions?id=${form.id}` : "/api/transactions", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: form.type,
          description: form.description,
          category: form.category,
          amount: num(form.amount),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast(isEdit ? "Transacción actualizada" : "Transacción registrada");
        setOpen(false);
        await load();
      } else {
        toast(data.error ?? "Error", "error");
        if (data.hint) toast(data.hint, "info");
      }
    } finally {
      setSaving(false);
    }
  }

  async function remove(t: Tx) {
    if (!confirm(`¿Eliminar la transacción "${t.description}"?`)) return;
    await fetch(`/api/transactions?id=${t.id}`, { method: "DELETE" });
    toast("Transacción eliminada", "info");
    await load();
  }

  const visible = rows.filter((r) => (filter === "all" ? true : r.type === filter));

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Transacciones 💸"
        subtitle="Ingresos y gastos actualizados en tiempo real."
        actions={
          <Button onClick={openNew}>＋ Nueva transacción</Button>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-3 sm:max-w-md">
        {(
          [
            ["all", "Todos"],
            ["income", "Ingresos"],
            ["expense", "Gastos"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={cn(
              "btn-float rounded-xl border px-3 py-2 text-sm font-semibold",
              filter === key ? "border-fuchsia-400/60 bg-fuchsia-500/10 text-white" : "border-white/10 bg-white/5 text-slate-400",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3 sm:max-w-md">
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Ingresos</p>
          <p className="text-lg font-bold text-emerald-300">{money(income)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Gastos</p>
          <p className="text-lg font-bold text-rose-300">{money(expense)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Neto</p>
          <p className="text-lg font-bold text-white">{money(income - expense)}</p>
        </Card>
      </div>

      <Card className="p-0">
        {loaded && visible.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon="💸"
              title="Sin transacciones"
              description="Registra tu primer ingreso o gasto para empezar a ver el flujo en vivo."
              action={<Button onClick={openNew}>＋ Nueva transacción</Button>}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3 font-medium">Descripción</th>
                  <th className="px-4 py-3 font-medium">Categoría</th>
                  <th className="px-4 py-3 font-medium">Tipo</th>
                  <th className="px-4 py-3 text-right font-medium">Monto</th>
                  <th className="px-4 py-3 text-right font-medium">Fecha</th>
                  <th className="px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => (
                  <tr key={t.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
                    <td className="px-4 py-3 text-slate-200">{t.description}</td>
                    <td className="px-4 py-3 text-slate-400">{t.category ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Badge tone={t.type === "income" ? "success" : "danger"}>{t.type === "income" ? "Ingreso" : "Gasto"}</Badge>
                    </td>
                    <td className={cn("px-4 py-3 text-right font-semibold", t.type === "income" ? "text-emerald-300" : "text-rose-300")}>
                      {t.type === "income" ? "+" : "−"}{money(t.amount)}
                    </td>
                    <td className="px-4 py-3 text-right text-slate-400">{formatDateTime(t.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => openEdit(t)} className="btn-float mr-1 rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-white/20">
                        ✏️
                      </button>
                      <button onClick={() => remove(t)} className="btn-float rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-rose-500/20">
                        🗑️
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={form.id ? "Editar transacción" : "Nueva transacción"}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Tipo">
            <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option value="income">Ingreso</option>
              <option value="expense">Gasto</option>
            </Select>
          </Field>
          <Field label="Descripción">
            <Input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ej. Venta de Pack Bienestar"
            />
          </Field>
          <Field label="Categoría (opcional)">
            <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Ventas, Nómina…" />
          </Field>
          <Field label="Monto" hint="Zendaya: usa un valor positivo, por ejemplo 150.00">
            <Input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              placeholder="0.00"
            />
          </Field>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" className="flex-1" disabled={saving}>
              {saving ? "Guardando…" : form.id ? "Guardar cambios" : "Registrar"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
