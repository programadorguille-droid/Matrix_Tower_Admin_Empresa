"use client";

import { useCallback, useState } from "react";
import { useLive, useToast, PageHeader, Card, Badge, Button, Field, Input, Modal, EmptyState } from "@/components/ui";
import { money, formatNumber, num } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Product = { id: number; sku: string; name: string; category: string | null; stock: number; minStock: number; price: number; cost: number };

const emptyForm = { id: 0, sku: "", name: "", category: "", stock: "0", minStock: "5", price: "", cost: "" };

export default function InventoryPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/products").then((r) => r.json());
    if (Array.isArray(res.data)) {
      setRows(res.data);
      setLoaded(true);
    }
  }, []);

  useLive(load, 5000);

  const totalStock = rows.reduce((s, r) => s + r.stock, 0);
  const lowStock = rows.filter((r) => r.stock <= r.minStock).length;

  function openNew() {
    setForm(emptyForm);
    setOpen(true);
  }
  function openEdit(p: Product) {
    setForm({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category ?? "",
      stock: String(p.stock),
      minStock: String(p.minStock),
      price: p.price ? String(p.price) : "",
      cost: p.cost ? String(p.cost) : "",
    });
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = form.id > 0;
      const res = await fetch(isEdit ? `/api/products?id=${form.id}` : "/api/products", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: form.sku,
          name: form.name,
          category: form.category,
          stock: num(form.stock),
          minStock: num(form.minStock),
          price: num(form.price),
          cost: num(form.cost),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast(isEdit ? "Producto actualizado" : "Producto creado");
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

  async function adjust(p: Product, delta: number) {
    const next = Math.max(0, p.stock + delta);
    await fetch(`/api/products?id=${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stock: next }),
    });
    await load();
  }

  async function remove(p: Product) {
    if (!confirm(`¿Eliminar "${p.name}"?`)) return;
    await fetch(`/api/products?id=${p.id}`, { method: "DELETE" });
    toast("Producto eliminado", "info");
    await load();
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Inventario 📦"
        subtitle="Control de stock en tiempo real con alertas de reabastecimiento."
        actions={<Button onClick={openNew}>＋ Nuevo producto</Button>}
      />

      <div className="mb-4 grid grid-cols-3 gap-3 sm:max-w-md">
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Productos</p>
          <p className="text-lg font-bold text-white">{formatNumber(rows.length)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Unidades</p>
          <p className="text-lg font-bold text-fuchsia-300">{formatNumber(totalStock)}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Stock bajo</p>
          <p className="text-lg font-bold text-amber-300">{formatNumber(lowStock)}</p>
        </Card>
      </div>

      <Card className="p-0">
        {loaded && rows.length === 0 ? (
          <div className="p-6">
            <EmptyState icon="📦" title="Inventario vacío" description="Agrega tu primer producto para controlar el stock." action={<Button onClick={openNew}>＋ Nuevo producto</Button>} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3 font-medium">Producto</th>
                  <th className="px-4 py-3 font-medium">SKU</th>
                  <th className="px-4 py-3 text-center font-medium">Stock</th>
                  <th className="px-4 py-3 text-right font-medium">Precio</th>
                  <th className="px-4 py-3 text-right font-medium">Costo</th>
                  <th className="px-4 py-3 text-center font-medium">Estado</th>
                  <th className="px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const low = p.stock <= p.minStock;
                  return (
                    <tr key={p.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{p.name}</p>
                        <p className="text-xs text-slate-500">{p.category ?? "Sin categoría"}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-400">{p.sku}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="inline-flex items-center gap-2">
                          <button onClick={() => adjust(p, -1)} className="btn-float h-6 w-6 rounded-md bg-white/10 text-slate-200 hover:bg-white/20">−</button>
                          <span className="w-10 font-semibold text-white">{p.stock}</span>
                          <button onClick={() => adjust(p, 1)} className="btn-float h-6 w-6 rounded-md bg-white/10 text-slate-200 hover:bg-white/20">＋</button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-emerald-300">{money(p.price)}</td>
                      <td className="px-4 py-3 text-right text-slate-400">{money(p.cost)}</td>
                      <td className="px-4 py-3 text-center">
                        <Badge tone={low ? "warning" : "success"}>{low ? "Stock bajo" : "Disponible"}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => openEdit(p)} className="btn-float mr-1 rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-white/20">✏️</button>
                        <button onClick={() => remove(p)} className="btn-float rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-rose-500/20">🗑️</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={form.id ? "Editar producto" : "Nuevo producto"}>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="SKU">
              <Input required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="SKU-1001" />
            </Field>
            <Field label="Categoría">
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Bienestar" />
            </Field>
          </div>
          <Field label="Nombre del producto">
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Colágeno Premium" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Stock" hint="Zendaya: mínimo 0">
              <Input required type="number" min="0" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </Field>
            <Field label="Stock mínimo">
              <Input type="number" min="0" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Precio de venta">
              <Input type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="0.00" />
            </Field>
            <Field label="Costo">
              <Input type="number" step="0.01" min="0" value={form.cost} onChange={(e) => setForm({ ...form, cost: e.target.value })} placeholder="0.00" />
            </Field>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Guardando…" : form.id ? "Guardar" : "Crear"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
