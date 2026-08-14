"use client";

import { useCallback, useState } from "react";
import { useLive, useToast, PageHeader, Card, Badge, Button, Field, Input, Select, Modal, EmptyState } from "@/components/ui";
import { money, formatDate, formatNumber, num } from "@/lib/utils";

type Item = { id?: number; productId: number | null; description: string; qty: number; price: number };
type Invoice = { id: number; number: string; client: string; email: string | null; status: string; subtotal: number; tax: number; total: number; dueDate: string | null; createdAt: string; items: Item[] };
type Product = { id: number; name: string; price: number };

const statusMeta: Record<string, { label: string; tone: "success" | "warning" | "danger" }> = {
  paid: { label: "Pagada", tone: "success" },
  pending: { label: "Pendiente", tone: "warning" },
  overdue: { label: "Vencida", tone: "danger" },
};

export default function InvoicesPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Invoice[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<Invoice | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ client: "", email: "", number: "", items: [{ productId: 0, description: "", qty: "1", price: "" }] as { productId: number; description: string; qty: string; price: string }[] });

  const load = useCallback(async () => {
    const [invRes, prodRes] = await Promise.all([
      fetch("/api/invoices").then((r) => r.json()),
      fetch("/api/products").then((r) => r.json()),
    ]);
    if (Array.isArray(invRes.data)) {
      setRows(invRes.data);
      setLoaded(true);
    }
    if (Array.isArray(prodRes.data)) setProducts(prodRes.data);
  }, []);

  useLive(load, 5000);

  const pending = rows.filter((r) => r.status === "pending").length;
  const overdue = rows.filter((r) => r.status === "overdue").length;
  const pendingAmount = rows.filter((r) => r.status !== "paid").reduce((s, r) => s + r.total, 0);

  function openNew() {
    setForm({ client: "", email: "", number: "", items: [{ productId: 0, description: "", qty: "1", price: "" }] });
    setOpen(true);
  }

  function updateLine(i: number, patch: Partial<typeof form.items[number]>) {
    setForm((f) => ({ ...f, items: f.items.map((it, idx) => (idx === i ? { ...it, ...patch } : it)) }));
  }

  function addLine() {
    setForm((f) => ({ ...f, items: [...f.items, { productId: 0, description: "", qty: "1", price: "" }] }));
  }
  function removeLine(i: number) {
    setForm((f) => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  }

  function pickProduct(i: number, productId: number) {
    const p = products.find((x) => x.id === productId);
    if (p) updateLine(i, { productId, description: p.name, price: String(p.price) });
    else updateLine(i, { productId });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: form.client,
          email: form.email,
          number: form.number,
          items: form.items.map((it) => ({
            productId: it.productId || null,
            description: it.description,
            qty: num(it.qty),
            price: num(it.price),
          })),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast("Factura creada 🧾");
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

  async function changeStatus(inv: Invoice, status: string) {
    await fetch(`/api/invoices?id=${inv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    toast("Estado actualizado");
    await load();
  }

  async function remove(inv: Invoice) {
    if (!confirm(`¿Eliminar la factura ${inv.number}?`)) return;
    await fetch(`/api/invoices?id=${inv.id}`, { method: "DELETE" });
    toast("Factura eliminada", "info");
    await load();
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="Facturación 🧾" subtitle="Facturas e ítems sincronizados con el inventario." actions={<Button onClick={openNew}>＋ Nueva factura</Button>} />

      <div className="mb-4 grid grid-cols-3 gap-3 sm:max-w-md">
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Pendientes</p>
          <p className="text-lg font-bold text-amber-300">{formatNumber(pending)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Vencidas</p>
          <p className="text-lg font-bold text-rose-300">{formatNumber(overdue)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Por cobrar</p>
          <p className="text-lg font-bold text-white">{money(pendingAmount)}</p>
        </Card>
      </div>

      <Card className="p-0">
        {loaded && rows.length === 0 ? (
          <div className="p-6">
            <EmptyState icon="🧾" title="Sin facturas" description="Crea tu primera factura; el inventario se descontará automáticamente." action={<Button onClick={openNew}>＋ Nueva factura</Button>} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3 font-medium">Número</th>
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 font-medium">Vencimiento</th>
                  <th className="px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((inv) => {
                  const meta = statusMeta[inv.status] ?? statusMeta.pending;
                  return (
                    <tr key={inv.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
                      <td className="px-4 py-3 font-mono text-xs text-fuchsia-300">{inv.number}</td>
                      <td className="px-4 py-3">
                        <button onClick={() => setDetail(inv)} className="text-left font-medium text-white hover:text-fuchsia-300">
                          {inv.client}
                        </button>
                        <p className="text-xs text-slate-500">{inv.items.length} ítem(s)</p>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-white">{money(inv.total)}</td>
                      <td className="px-4 py-3">
                        <Select
                          value={inv.status}
                          onChange={(e) => changeStatus(inv, e.target.value)}
                          className="w-32 py-1 text-xs"
                        >
                          <option value="pending">Pendiente</option>
                          <option value="paid">Pagada</option>
                          <option value="overdue">Vencida</option>
                        </Select>
                      </td>
                      <td className="px-4 py-3 text-slate-400">{formatDate(inv.dueDate)}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setDetail(inv)} className="btn-float mr-1 rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-white/20">👁️</button>
                        <button onClick={() => remove(inv)} className="btn-float rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-rose-500/20">🗑️</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Crear factura */}
      <Modal open={open} onClose={() => setOpen(false)} title="Nueva factura" wide>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cliente">
              <Input required value={form.client} onChange={(e) => setForm({ ...form, client: e.target.value })} placeholder="Nombre del cliente" />
            </Field>
            <Field label="Correo (opcional)">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="cliente@correo.com" />
            </Field>
          </div>
          <Field label="Número (opcional, se autogenera)">
            <Input value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} placeholder="FAC-1001" />
          </Field>

          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
            <p className="mb-2 text-sm font-semibold text-white">Ítems</p>
            <div className="space-y-2">
              {form.items.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-2">
                  <Select value={it.productId || 0} onChange={(e) => pickProduct(i, Number(e.target.value))}>
                    <option value={0}>Manual / otro</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </Select>
                  <Input className="w-32" required value={it.description} onChange={(e) => updateLine(i, { description: e.target.value })} placeholder="Descripción" />
                  <Input className="w-16" type="number" min="1" value={it.qty} onChange={(e) => updateLine(i, { qty: e.target.value })} placeholder="Cant." />
                  <Input className="w-24" type="number" min="0" step="0.01" value={it.price} onChange={(e) => updateLine(i, { price: e.target.value })} placeholder="Precio" />
                  {form.items.length > 1 && (
                    <button type="button" onClick={() => removeLine(i)} className="btn-float rounded-lg bg-white/10 px-2 py-1 text-xs text-rose-300">✕</button>
                  )}
                </div>
              ))}
            </div>
            <button type="button" onClick={addLine} className="btn-float mt-3 text-sm font-medium text-fuchsia-300 hover:text-fuchsia-200">＋ Agregar línea</button>
          </div>

          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Creando…" : "Crear factura"}</Button>
          </div>
        </form>
      </Modal>

      {/* Detalle */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Factura ${detail.number}` : ""} wide>
        {detail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-xs text-slate-400">Cliente</p>
                <p className="font-semibold text-white">{detail.client}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Estado</p>
                <Badge tone={statusMeta[detail.status]?.tone ?? "warning"}>{statusMeta[detail.status]?.label}</Badge>
              </div>
            </div>
            <div className="overflow-hidden rounded-xl border border-white/10">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-xs text-slate-400">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Descripción</th>
                    <th className="px-3 py-2 text-right font-medium">Cant.</th>
                    <th className="px-3 py-2 text-right font-medium">Precio</th>
                    <th className="px-3 py-2 text-right font-medium">Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.items.map((it, i) => (
                    <tr key={i} className="border-t border-white/5">
                      <td className="px-3 py-2 text-slate-200">{it.description}</td>
                      <td className="px-3 py-2 text-right text-slate-300">{it.qty}</td>
                      <td className="px-3 py-2 text-right text-slate-300">{money(it.price)}</td>
                      <td className="px-3 py-2 text-right text-slate-200">{money(it.qty * it.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-1 rounded-xl bg-white/[0.03] p-3 text-sm">
              <div className="flex justify-between text-slate-300"><span>Subtotal</span><span>{money(detail.subtotal)}</span></div>
              <div className="flex justify-between text-slate-300"><span>Impuestos (16%)</span><span>{money(detail.tax)}</span></div>
              <div className="flex justify-between font-bold text-white"><span>Total</span><span className="gradient-text">{money(detail.total)}</span></div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
