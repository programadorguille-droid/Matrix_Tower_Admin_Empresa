import { NextRequest } from "next/server";
import { db } from "@/db";
import { transactions } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { logAudit, logSecurity, getClientIp } from "@/lib/audit";
import { num } from "@/lib/utils";

export const dynamic = "force-dynamic";

const serialize = (t: Record<string, unknown>) => ({ ...t, amount: num(t.amount) });

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const rows = await db
    .select()
    .from(transactions)
    .where(eq(transactions.mode, session.mode))
    .orderBy(desc(transactions.createdAt))
    .limit(500);
  return Response.json({ data: rows.map(serialize) });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const type = body?.type as string | undefined;
  const description = String(body?.description ?? "").trim();
  const amount = num(body?.amount);
  const category = String(body?.category ?? "").trim() || null;

  if (!["income", "expense"].includes(type ?? ""))
    return Response.json(
      { error: "Tipo inválido", hint: "Zendaya: elige Ingreso o Gasto para esta transacción." },
      { status: 400 },
    );
  if (!description)
    return Response.json(
      { error: "La descripción es obligatoria", hint: "Zendaya: escribe una breve descripción, por ejemplo 'Venta de Pack Bienestar'." },
      { status: 400 },
    );
  if (amount <= 0)
    return Response.json(
      { error: "El monto debe ser mayor a cero", hint: "Zendaya: ingresa un monto positivo, por ejemplo 150.00." },
      { status: 400 },
    );

  const txType = type as "income" | "expense";

  const [row] = await db
    .insert(transactions)
    .values({
      mode: session.mode,
      type: txType,
      description,
      category,
      amount: String(amount.toFixed(2)),
      status: "completed",
      createdBy: session.id,
    })
    .returning();

  await logAudit({ userId: session.id, action: "create", entity: "transaction", details: `${description} $${amount.toFixed(2)}`, ip });
  if (amount >= 10000) await logSecurity("transaction", "medium", `Transacción de alto valor registrada: $${amount.toFixed(2)}`, ip);

  return Response.json({ data: serialize(row) });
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
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.mode, session.mode)))
    .limit(1);
  if (!existing[0]) return Response.json({ error: "No encontrado" }, { status: 404 });

  const amount = num(body?.amount ?? existing[0].amount);
  if (amount <= 0)
    return Response.json({ error: "El monto debe ser mayor a cero", hint: "Zendaya: corrige el monto antes de guardar." }, { status: 400 });

  const [row] = await db
    .update(transactions)
    .set({
      type: (body?.type as string) ?? existing[0].type,
      description: String(body?.description ?? existing[0].description),
      category: String(body?.category ?? existing[0].category ?? "").trim() || null,
      amount: String(amount.toFixed(2)),
    })
    .where(and(eq(transactions.id, id), eq(transactions.mode, session.mode)))
    .returning();

  await logAudit({ userId: session.id, action: "update", entity: "transaction", details: `#${id}`, ip });
  return Response.json({ data: serialize(row) });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!id) return Response.json({ error: "ID requerido" }, { status: 400 });

  await db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.mode, session.mode)));
  await logAudit({ userId: session.id, action: "delete", entity: "transaction", details: `#${id}`, ip });
  return Response.json({ ok: true });
}
