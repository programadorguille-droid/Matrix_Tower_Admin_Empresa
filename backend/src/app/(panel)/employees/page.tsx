"use client";

import { useCallback, useState } from "react";
import { useLive, useToast, PageHeader, Card, Badge, Button, Field, Input, Select, Modal, EmptyState } from "@/components/ui";
import { money, formatDate, num } from "@/lib/utils";

type Employee = {
  id: number;
  empresaId: number | null;
  empresa: string;
  nombre: string;
  cargo: string | null;
  cedula: string | null;
  fechaIngreso: string | null;
  email: string | null;
  telefono: string | null;
  departamento: string | null;
  salario: number;
  estado: string;
};
type Empresa = { id: number; nombre: string; nit: string | null };

const estadoMeta: Record<string, { label: string; tone: "success" | "warning" | "neutral" }> = {
  activo: { label: "Activo", tone: "success" },
  permiso: { label: "En permiso", tone: "warning" },
  inactivo: { label: "Inactivo", tone: "neutral" },
};

const emptyForm = { id: 0, nombre: "", cedula: "", empresaId: 0, cargo: "", departamento: "", email: "", telefono: "", salario: "", estado: "activo" };

export default function EmployeesPage() {
  const toast = useToast();
  const [rows, setRows] = useState<Employee[]>([]);
  const [empresas, setEmpresas] = useState<Empresa[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/employees").then((r) => r.json());
    if (Array.isArray(res.data)) {
      setRows(res.data);
      setLoaded(true);
    }
    if (Array.isArray(res.empresas)) setEmpresas(res.empresas);
  }, []);

  useLive(load, 5000);

  const active = rows.filter((r) => r.estado === "activo").length;
  const payroll = rows.filter((r) => r.estado === "activo").reduce((s, r) => s + r.salario, 0);

  function openNew() {
    setForm(emptyForm);
    setOpen(true);
  }
  function openEdit(e: Employee) {
    setForm({
      id: e.id,
      nombre: e.nombre,
      cedula: e.cedula ?? "",
      empresaId: e.empresaId ?? 0,
      cargo: e.cargo ?? "",
      departamento: e.departamento ?? "",
      email: e.email ?? "",
      telefono: e.telefono ?? "",
      salario: e.salario ? String(e.salario) : "",
      estado: e.estado,
    });
    setOpen(true);
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    setSaving(true);
    try {
      const isEdit = form.id > 0;
      const res = await fetch(isEdit ? `/api/employees?id=${form.id}` : "/api/employees", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: form.nombre,
          cedula: form.cedula,
          empresaId: form.empresaId,
          cargo: form.cargo,
          departamento: form.departamento,
          email: form.email,
          telefono: form.telefono,
          salario: num(form.salario),
          estado: form.estado,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        toast(isEdit ? "Empleado actualizado" : "Empleado registrado");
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

  async function remove(e: Employee) {
    if (!confirm(`¿Eliminar a ${e.nombre}?`)) return;
    await fetch(`/api/employees?id=${e.id}`, { method: "DELETE" });
    toast("Empleado eliminado", "info");
    await load();
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Empleados 👥"
        subtitle="Módulo conectado a la tabla registro_empleados (backend Python)."
        actions={<Button onClick={openNew}>＋ Nuevo empleado</Button>}
      />

      <div className="mb-4 grid grid-cols-3 gap-3 sm:max-w-md">
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Equipo</p>
          <p className="text-lg font-bold text-white">{rows.length}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Activos</p>
          <p className="text-lg font-bold text-emerald-300">{active}</p>
        </Card>
        <Card className="p-3 text-center">
          <p className="text-[11px] uppercase text-slate-400">Nómina mensual</p>
          <p className="text-lg font-bold text-fuchsia-300">{money(payroll)}</p>
        </Card>
      </div>

      <Card className="p-0">
        {loaded && rows.length === 0 ? (
          <div className="p-6">
            <EmptyState icon="👥" title="Sin empleados" description="Registra a tu primer colaborador." action={<Button onClick={openNew}>＋ Nuevo empleado</Button>} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3 font-medium">Empleado</th>
                  <th className="px-4 py-3 font-medium">Empresa</th>
                  <th className="px-4 py-3 font-medium">Cargo</th>
                  <th className="px-4 py-3 font-medium">Departamento</th>
                  <th className="px-4 py-3 text-right font-medium">Salario</th>
                  <th className="px-4 py-3 font-medium">Estado</th>
                  <th className="px-4 py-3 font-medium">Ingreso</th>
                  <th className="px-4 py-3 text-right font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => {
                  const meta = estadoMeta[e.estado] ?? estadoMeta.activo;
                  return (
                    <tr key={e.id} className="border-b border-white/5 transition hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-white">{e.nombre}</p>
                        <p className="text-xs text-slate-500">{e.cedula ? `C.C. ${e.cedula}` : "Sin cédula"}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone="brand">{e.empresa}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{e.cargo ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-400">{e.departamento ?? "—"}</td>
                      <td className="px-4 py-3 text-right font-semibold text-white">{money(e.salario)}</td>
                      <td className="px-4 py-3"><Badge tone={meta.tone}>{meta.label}</Badge></td>
                      <td className="px-4 py-3 text-slate-400">{formatDate(e.fechaIngreso)}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => openEdit(e)} className="btn-float mr-1 rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-white/20">✏️</button>
                        <button onClick={() => remove(e)} className="btn-float rounded-lg bg-white/10 px-2 py-1 text-xs text-slate-200 hover:bg-rose-500/20">🗑️</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title={form.id ? "Editar empleado" : "Nuevo empleado"}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nombre completo">
            <Input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} placeholder="Ana Martínez" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cédula">
              <Input value={form.cedula} onChange={(e) => setForm({ ...form, cedula: e.target.value })} placeholder="1.024.500.001" />
            </Field>
            <Field label="Empresa">
              <Select value={form.empresaId} onChange={(e) => setForm({ ...form, empresaId: Number(e.target.value) })}>
                <option value={0}>Sin empresa</option>
                {empresas.map((em) => (
                  <option key={em.id} value={em.id}>{em.nombre}</option>
                ))}
              </Select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Cargo">
              <Input value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} placeholder="Líder de Red" />
            </Field>
            <Field label="Departamento">
              <Input value={form.departamento} onChange={(e) => setForm({ ...form, departamento: e.target.value })} placeholder="Ventas" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Correo">
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="correo@matrixtower.com" />
            </Field>
            <Field label="Teléfono">
              <Input value={form.telefono} onChange={(e) => setForm({ ...form, telefono: e.target.value })} placeholder="+57 300 000 0000" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Salario mensual">
              <Input type="number" step="0.01" min="0" value={form.salario} onChange={(e) => setForm({ ...form, salario: e.target.value })} placeholder="0.00" />
            </Field>
            <Field label="Estado">
              <Select value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })}>
                <option value="activo">Activo</option>
                <option value="permiso">En permiso</option>
                <option value="inactivo">Inactivo</option>
              </Select>
            </Field>
          </div>
          <div className="flex gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" className="flex-1" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
