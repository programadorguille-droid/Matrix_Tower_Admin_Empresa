import { NextRequest } from "next/server";
import { db } from "@/db";
import { empresas, registroEmpleados } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { logAudit, getClientIp } from "@/lib/audit";
import { num } from "@/lib/utils";

export const dynamic = "force-dynamic";

const VALID_STATUS = ["activo", "permiso", "inactivo"];

// Serializa un empleado de `registro_empleados` (misma tabla que usa Python)
const serialize = (e: Record<string, unknown>) => ({
  id: e.id,
  empresaId: e.empresaId ?? null,
  nombre: e.nombre,
  cargo: e.cargo ?? null,
  cedula: e.cedula ?? null,
  fechaIngreso: e.fechaIngreso ?? null,
  email: e.email ?? null,
  telefono: e.telefono ?? null,
  departamento: e.departamento ?? null,
  salario: num(e.salario),
  estado: e.estado,
});

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });

  const [empRows, empresaRows] = await Promise.all([
    db
      .select()
      .from(registroEmpleados)
      .where(eq(registroEmpleados.mode, session.mode))
      .orderBy(desc(registroEmpleados.createdAt))
      .limit(500),
    db.select().from(empresas),
  ]);

  const empresaName = new Map(empresaRows.map((e) => [e.id, e.nombre]));
  const data = empRows.map((e) => ({
    ...serialize(e as unknown as Record<string, unknown>),
    empresa: e.empresaId ? empresaName.get(e.empresaId) ?? "—" : "—",
  }));

  return Response.json({
    data,
    empresas: empresaRows.map((e) => ({ id: e.id, nombre: e.nombre, nit: e.nit })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const nombre = String(body?.nombre ?? "").trim();

  if (!nombre)
    return Response.json(
      { error: "El nombre es obligatorio", hint: "Zendaya: indica el nombre completo del colaborador." },
      { status: 400 },
    );

  const empresaId = Number(body?.empresaId) > 0 ? Number(body?.empresaId) : null;
  if (empresaId) {
    const emp = await db.select({ id: empresas.id }).from(empresas).where(eq(empresas.id, empresaId)).limit(1);
    if (!emp[0])
      return Response.json(
        { error: "La empresa seleccionada no existe", hint: "Zendaya: crea primero la empresa o selecciona una existente." },
        { status: 400 },
      );
  }

  const [row] = await db
    .insert(registroEmpleados)
    .values({
      mode: session.mode,
      empresaId,
      nombre,
      cargo: String(body?.cargo ?? "").trim() || null,
      cedula: String(body?.cedula ?? "").trim() || null,
      email: String(body?.email ?? "").trim() || null,
      telefono: String(body?.telefono ?? "").trim() || null,
      departamento: String(body?.departamento ?? "").trim() || null,
      salario: String(num(body?.salario).toFixed(2)),
      estado: VALID_STATUS.includes(String(body?.estado)) ? String(body?.estado) : "activo",
    })
    .returning();

  await logAudit({ userId: session.id, action: "create", entity: "registro_empleados", details: `${nombre} (cédula ${body?.cedula ?? "—"})`, ip });
  return Response.json({ data: serialize(row as unknown as Record<string, unknown>) });
}

export async function PATCH(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!id) return Response.json({ error: "ID requerido" }, { status: 400 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;

  const existing = await db
    .select()
    .from(registroEmpleados)
    .where(and(eq(registroEmpleados.id, id), eq(registroEmpleados.mode, session.mode)))
    .limit(1);
  if (!existing[0]) return Response.json({ error: "No encontrado" }, { status: 404 });

  const empresaId = Number(body?.empresaId) > 0 ? Number(body?.empresaId) : null;

  const [row] = await db
    .update(registroEmpleados)
    .set({
      empresaId,
      nombre: String(body?.nombre ?? existing[0].nombre),
      cargo: String(body?.cargo ?? existing[0].cargo ?? "").trim() || null,
      cedula: String(body?.cedula ?? existing[0].cedula ?? "").trim() || null,
      email: String(body?.email ?? existing[0].email ?? "").trim() || null,
      telefono: String(body?.telefono ?? existing[0].telefono ?? "").trim() || null,
      departamento: String(body?.departamento ?? existing[0].departamento ?? "").trim() || null,
      salario: String(num(body?.salario ?? existing[0].salario).toFixed(2)),
      estado: VALID_STATUS.includes(String(body?.estado)) ? String(body?.estado) : existing[0].estado,
    })
    .where(and(eq(registroEmpleados.id, id), eq(registroEmpleados.mode, session.mode)))
    .returning();

  await logAudit({ userId: session.id, action: "update", entity: "registro_empleados", details: `#${id}`, ip });
  return Response.json({ data: serialize(row as unknown as Record<string, unknown>) });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!id) return Response.json({ error: "ID requerido" }, { status: 400 });

  await db.delete(registroEmpleados).where(and(eq(registroEmpleados.id, id), eq(registroEmpleados.mode, session.mode)));
  await logAudit({ userId: session.id, action: "delete", entity: "registro_empleados", details: `#${id}`, ip });
  return Response.json({ ok: true });
}
