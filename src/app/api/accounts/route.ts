import { NextRequest } from "next/server";
import { db } from "@/db";
import { accounts } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { logAudit, getClientIp } from "@/lib/audit";
import { num } from "@/lib/utils";

export const dynamic = "force-dynamic";

const serialize = (a: Record<string, unknown>) => ({ ...a, balance: num(a.balance) });

const VALID_TYPES = ["asset", "liability", "equity", "income", "expense"];

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const rows = await db
    .select()
    .from(accounts)
    .where(eq(accounts.mode, session.mode))
    .orderBy(desc(accounts.createdAt))
    .limit(500);
  return Response.json({ data: rows.map(serialize) });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const name = String(body?.name ?? "").trim();
  const code = String(body?.code ?? "").trim();
  const type = String(body?.type ?? "asset");

  if (!name || !code)
    return Response.json({ error: "Nombre y código son obligatorios", hint: "Zendaya: define el código y nombre de la cuenta." }, { status: 400 });
  if (!VALID_TYPES.includes(type))
    return Response.json({ error: "Tipo de cuenta inválido", hint: "Zendaya: elige activo, pasivo, patrimonio, ingreso o gasto." }, { status: 400 });

  const [row] = await db
    .insert(accounts)
    .values({ mode: session.mode, code, name, type, balance: String(num(body?.balance).toFixed(2)) })
    .returning();

  await logAudit({ userId: session.id, action: "create", entity: "account", details: `${name} (${code})`, ip });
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
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.mode, session.mode)))
    .limit(1);
  if (!existing[0]) return Response.json({ error: "No encontrado" }, { status: 404 });

  const [row] = await db
    .update(accounts)
    .set({
      code: String(body?.code ?? existing[0].code),
      name: String(body?.name ?? existing[0].name),
      type: String(body?.type ?? existing[0].type),
      balance: String(num(body?.balance ?? existing[0].balance).toFixed(2)),
    })
    .where(and(eq(accounts.id, id), eq(accounts.mode, session.mode)))
    .returning();

  await logAudit({ userId: session.id, action: "update", entity: "account", details: `#${id}`, ip });
  return Response.json({ data: serialize(row) });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!id) return Response.json({ error: "ID requerido" }, { status: 400 });

  await db.delete(accounts).where(and(eq(accounts.id, id), eq(accounts.mode, session.mode)));
  await logAudit({ userId: session.id, action: "delete", entity: "account", details: `#${id}`, ip });
  return Response.json({ ok: true });
}
