import { NextRequest } from "next/server";
import { db } from "@/db";
import { accounts, journalEntries } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { logAudit, getClientIp } from "@/lib/audit";
import { num } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });

  const [entryRows, accountRows] = await Promise.all([
    db.select().from(journalEntries).where(eq(journalEntries.mode, session.mode)).orderBy(desc(journalEntries.createdAt)).limit(500),
    db.select().from(accounts).where(eq(accounts.mode, session.mode)),
  ]);

  const accountName = new Map(accountRows.map((a) => [a.id, a.name]));
  const data = entryRows.map((j) => ({
    ...j,
    debit: num(j.debit),
    credit: num(j.credit),
    accountName: accountName.get(j.accountId) ?? "Cuenta desconocida",
  }));

  return Response.json({ data });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const accountId = Number(body?.accountId || 0);
  const description = String(body?.description ?? "").trim();
  const debit = num(body?.debit);
  const credit = num(body?.credit);

  if (!accountId || !description)
    return Response.json({ error: "Cuenta y descripción son obligatorios", hint: "Zendaya: selecciona la cuenta contable y describe el movimiento." }, { status: 400 });
  if (debit < 0 || credit < 0)
    return Response.json({ error: "Los montos no pueden ser negativos", hint: "Zendaya: usa valores positivos en débito o crédito." }, { status: 400 });
  if (debit === 0 && credit === 0)
    return Response.json({ error: "Indica un débito o un crédito", hint: "Zendaya: al menos un monto debe ser mayor a cero." }, { status: 400 });

  const account = await db.select().from(accounts).where(and(eq(accounts.id, accountId), eq(accounts.mode, session.mode))).limit(1);
  if (!account[0])
    return Response.json({ error: "La cuenta no existe", hint: "Zendaya: crea primero la cuenta en el módulo Contabilidad." }, { status: 404 });

  const [row] = await db
    .insert(journalEntries)
    .values({ mode: session.mode, accountId, description, debit: String(debit.toFixed(2)), credit: String(credit.toFixed(2)) })
    .returning();

  // Actualizar saldo de la cuenta según su naturaleza contable (tiempo real)
  const type = account[0].type;
  const isDebitSide = type === "asset" || type === "expense";
  const delta = isDebitSide ? debit - credit : credit - debit;
  const newBalance = num(account[0].balance) + delta;
  await db.update(accounts).set({ balance: String(newBalance.toFixed(2)) }).where(eq(accounts.id, accountId));

  if (debit !== credit)
    await logAudit({
      userId: session.id,
      action: "create",
      entity: "journal",
      details: `Asiento descuadrado "${description}" (D ${debit.toFixed(2)} / C ${credit.toFixed(2)})`,
      ip,
    });
  else
    await logAudit({ userId: session.id, action: "create", entity: "journal", details: description, ip });

  return Response.json({ data: { ...row, debit: num(row.debit), credit: num(row.credit), accountName: account[0].name } });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!id) return Response.json({ error: "ID requerido" }, { status: 400 });

  await db.delete(journalEntries).where(and(eq(journalEntries.id, id), eq(journalEntries.mode, session.mode)));
  await logAudit({ userId: session.id, action: "delete", entity: "journal", details: `#${id}`, ip });
  return Response.json({ ok: true });
}
