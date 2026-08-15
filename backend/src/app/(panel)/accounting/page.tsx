"use client";

import { useCallback, useState } from "react";
import { useLive, useToast, PageHeader, Card, Badge, Button, Field, Input, Select, Modal, EmptyState } from "@/components/ui";
import { money, formatDateTime, num } from "@/lib/utils";

type Account = { id: number; code: string; name: string; type: string; balance: number };
type Entry = { id: number; accountId: number; accountName: string; description: string; debit: number; credit: number; createdAt: string };

const typeLabels: Record<string, string> = {
  asset: "Activo",
  liability: "Pasivo",
  equity: "Patrimonio",
  income: "Ingreso",
  expense: "Gasto",
};

const emptyAccount = { id: 0, code: "", name: "", type: "asset", balance: "" };
const emptyEntry = { accountId: 0, description: "", debit: "", credit: "" };

export default function AccountingPage() {
  const toast = useToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [accOpen, setAccOpen] = useState(false);
  const [entOpen, setEntOpen] = useState(false);
  const [accForm, setAccForm] = useState(emptyAccount);
  const [entForm, setEntForm] = useState(emptyEntry);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const [aRes, jRes] = await Promise.all([fetch("/api/accounts").then((r) => r.json()), fetch("/api/journal").then((r) => r.json())]);
    if (Array.isArray(aRes.data)) setAccounts(aRes.data);
    if (Array.isArray(jRes.data)) {
      setEntries(jRes.data);
      setLoaded(true);
    }
  }, []);

  useLive(load, 5000);

  const assets = accounts.filter((a) => a.type === "asset").reduce((s, a) => s + a.balance, 0);
  const liabilities = accounts.filter((a) => a.type === "liability").reduce((s, a) => s + a.balance, 0);
  const equity = accounts.filter((a) => a.type === "equity").reduce((s, a) => s + a.balance, 0);
  const unbalanced = entries.filter((e) => e.debit !== e.credit).length;

  async function submitAccount(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = accForm.id > 0;
      const res = await fetch(isEdit ? `/api/accounts?id=${accForm.id}` : "/api/accounts", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: accForm.code, name: accForm.name, type: accForm.type, balance: num(accForm.balance) }),
      });
      const data = await res.json();
      if (res.ok) {
        toast(isEdit ? "Cuenta actualizada" : "Cuenta creada");
        setAccOpen(false);
        await load();
      } else {
        toast(data.error ?? "Error", "error");
        if (data.hint) toast(data.hint, "info");
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitEntry(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId: entForm.accountId, description: entForm.description, debit: num(entForm.debit), credit: num(entForm.credit) }),
      });
      const data = await res.json();
      if (res.ok) {
        toast("Asiento registrado");
        setEntOpen(false);
        setEntForm(emptyEntry);
        await load();
      } else {
        toast(data.error ?? "Error", "error");
        if (data.hint) toast(data.hint, "info");
      }
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(id: number) {
    if (!confirm("¿Eliminar este asiento?")) return;
    await fetch(`/api/journal?id=${id}`, { method: "DELETE" });
    toast("Asiento eliminado", "info");
    await load();
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Contabilidad 🧮"
        subtitle="Cuentas y libro diario con cuadre automático en tiempo real."
        actions={
          <>
            <Button variant="outline" onClick={() => { setAccForm(emptyAccount); setAccOpen(true); }}>＋ Cuenta</Button>
            <Button onClick={() => setEntOpen(true)}>＋ Asiento</Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-3 sm:max-w-md">
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Activos</p>
          <p className="text-lg font-bold text-emerald-300">{money(assets)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Pasivos</p>
          <p className="text-lg font-bold text-rose-300">{money(liabilities)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Patrimonio</p>
          <p className="text-lg font-bold text-white">{money(equity)}</p>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Cuentas */}
        <Card className="p-0">
          <div className="border-b border-white/10 px-4 py-3 text-sm font-bold text-white">Cuentas contables</div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[380px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2 font-medium">Código</th>
                  <th className="px-4 py-2 font-medium">Nombre</th>
                  <th className="px-4 py-2 font-medium">Tipo</th>
                  <th className="px-4 py-2 text-right font-medium">Saldo</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((a) => (
                  <tr key={a.id} className="border-b border-white/5">
                    <td className="px-4 py-2.5 font-mono text-xs text-slate-400">{a.code}</td>
                    <td className="px-4 py-2.5 text-slate-200">{a.name}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone="info">{typeLabels[a.type] ?? a.type}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-white">{money(a.balance)}</td>
                  </tr>
                ))}
                {accounts.length === 0 && (
                  <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">Sin cuentas.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Asientos */}
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <span className="text-sm font-bold text-white">Libro diario</span>
            {unbalanced > 0 && <Badge tone="danger">⚠️ {unbalanced} descuadrado(s)</Badge>}
          </div>
          <div className="max-h-[30rem] overflow-y-auto">
            {loaded && entries.length === 0 ? (
              <EmptyState icon="🧮" title="Sin asientos" description="Registra un asiento para empezar el libro diario." />
            ) : (
              <div className="divide-y divide-white/5">
                {entries.map((en) => {
                  const balanced = en.debit === en.credit;
                  return (
                    <div key={en.id} className="flex items-start gap-3 px-4 py-3">
                      <Badge tone={balanced ? "success" : "danger"} className="mt-0.5 shrink-0">{balanced ? "✓" : "✕"}</Badge>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-white">{en.description}</p>
                        <p className="text-xs text-slate-400">{en.accountName} · {formatDateTime(en.createdAt)}</p>
                      </div>
                      <div className="shrink-0 text-right text-xs">
                        <p className="text-emerald-300">D {money(en.debit)}</p>
                        <p className="text-sky-300">C {money(en.credit)}</p>
                      </div>
                      <button onClick={() => removeEntry(en.id)} className="btn-float shrink-0 rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-300 hover:bg-rose-500/20">🗑️</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Modal cuenta */}
      <Modal open={accOpen} onClose={() => setAccOpen(false)} title={accForm.id ? "Editar cuenta" : "Nueva cuenta"}>
        <form onSubmit={submitAccount} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Código">
              <Input required value={accForm.code} onChange={(e) => setAccForm({ ...accForm, code: e.target.value })} placeholder="1100" />
            </Field>
            <Field label="Tipo">
              <Select value={accForm.type} onChange={(e) => setAccForm({ ...accForm, type: e.target.value })}>
                <option value="asset">Activo</option>
                <option value="liability">Pasivo</option>
                <option value="equity">Patrimonio</option>
                <option value="income">Ingreso</option>
                <option value="expense">Gasto</option>
              </Select>
            </Field>
          </div>
          <Field label="Nombre">
            <Input required value={accForm.name} onChange={(e) => setAccForm({ ...accForm, name: e.target.value })} placeholder="Banco Principal" />
          </Field>
          <Field label="Saldo inicial">
            <Input type="number" step="0.01" value={accForm.balance} onChange={(e) => setAccForm({ ...accForm, balance: e.target.value })} placeholder="0.00" />
          </Field>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setAccOpen(false)}>Cancelar</Button>
            <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>
          </div>
        </form>
      </Modal>

      {/* Modal asiento */}
      <Modal open={entOpen} onClose={() => setEntOpen(false)} title="Nuevo asiento contable">
        <form onSubmit={submitEntry} className="space-y-4">
          <Field label="Cuenta" hint="Zendaya: el saldo de la cuenta se actualiza solo.">
            <Select required value={entForm.accountId || 0} onChange={(e) => setEntForm({ ...entForm, accountId: Number(e.target.value) })}>
              <option value={0} disabled>Selecciona una cuenta…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Descripción">
            <Input required value={entForm.description} onChange={(e) => setEntForm({ ...entForm, description: e.target.value })} placeholder="Venta de productos" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Débito">
              <Input type="number" step="0.01" min="0" value={entForm.debit} onChange={(e) => setEntForm({ ...entForm, debit: e.target.value })} placeholder="0.00" />
            </Field>
            <Field label="Crédito">
              <Input type="number" step="0.01" min="0" value={entForm.credit} onChange={(e) => setEntForm({ ...entForm, credit: e.target.value })} placeholder="0.00" />
            </Field>
          </div>
          <p className="text-xs text-slate-500">💜 Zendaya: para que el asiento quede cuadrado, débito y crédito deben ser iguales.</p>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEntOpen(false)}>Cancelar</Button>
            <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Guardando…" : "Registrar asiento"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
