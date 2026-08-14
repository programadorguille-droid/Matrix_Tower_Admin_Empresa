import { NextRequest } from "next/server";
import { db } from "@/db";
import { invoices, invoiceItems, products } from "@/db/schema";
import { and, desc, eq, inArray } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { logAudit, logSecurity, getClientIp } from "@/lib/audit";
import { num } from "@/lib/utils";

export const dynamic = "force-dynamic";

type ItemInput = { productId?: number | null; description: string; qty: number; price: number };

const serializeInvoice = (i: Record<string, unknown>) => ({
  ...i,
  subtotal: num(i.subtotal),
  tax: num(i.tax),
  total: num(i.total),
});

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const rows = await db
    .select()
    .from(invoices)
    .where(eq(invoices.mode, session.mode))
    .orderBy(desc(invoices.createdAt))
    .limit(500);

  const ids = rows.map((r) => r.id);
  let items: Record<string, unknown>[] = [];
  if (ids.length > 0) {
    const itemRows = await db.select().from(invoiceItems).where(inArray(invoiceItems.invoiceId, ids));
    items = itemRows.map((it) => ({ ...it, qty: num(it.qty), price: num(it.price) }));
  }
  const itemsByInvoice = new Map<number, Record<string, unknown>[]>();
  for (const it of items) {
    const invId = it.invoiceId as number;
    if (!itemsByInvoice.has(invId)) itemsByInvoice.set(invId, []);
    itemsByInvoice.get(invId)!.push(it);
  }

  return Response.json({
    data: rows.map((r) => serializeInvoice({ ...r, items: itemsByInvoice.get(r.id) ?? [] })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const client = String(body?.client ?? "").trim();
  const items = (body?.items ?? []) as ItemInput[];

  if (!client)
    return Response.json({ error: "El cliente es obligatorio", hint: "Zendaya: indica el nombre del cliente." }, { status: 400 });
  if (!Array.isArray(items) || items.length === 0 || items.some((i) => !i.description || num(i.qty) <= 0 || num(i.price) < 0))
    return Response.json(
      { error: "Agrega al menos una línea válida", hint: "Zendaya: cada línea necesita descripción, cantidad mayor a cero y precio." },
      { status: 400 },
    );

  const cleanItems = items.map((i) => ({
    productId: i.productId ?? null,
    description: String(i.description).trim(),
    qty: Math.max(1, Math.floor(num(i.qty))),
    price: num(i.price),
  }));

  const subtotal = cleanItems.reduce((s, i) => s + i.qty * i.price, 0);
  const tax = subtotal * 0.16;
  const total = subtotal + tax;
  const number = String(body?.number ?? "").trim() || `FAC-${Date.now().toString().slice(-6)}`;

  const [invoice] = await db
    .insert(invoices)
    .values({
      mode: session.mode,
      number,
      client,
      email: String(body?.email ?? "").trim() || null,
      status: "pending",
      subtotal: String(subtotal.toFixed(2)),
      tax: String(tax.toFixed(2)),
      total: String(total.toFixed(2)),
      dueDate: body?.dueDate ? new Date(String(body.dueDate)) : null,
    })
    .returning();

  await db.insert(invoiceItems).values(
    cleanItems.map((i) => ({
      invoiceId: invoice.id,
      productId: i.productId,
      description: i.description,
      qty: i.qty,
      price: String(i.price.toFixed(2)),
    })),
  );

  // Descontar inventario en tiempo real (facturación <-> inventario)
  for (const i of cleanItems) {
    if (i.productId) {
      const p = await db.select().from(products).where(eq(products.id, i.productId)).limit(1);
      if (p[0]) {
        const newStock = Math.max(0, num(p[0].stock) - i.qty);
        await db.update(products).set({ stock: newStock, updatedAt: new Date() }).where(eq(products.id, i.productId));
      }
    }
  }

  await logAudit({ userId: session.id, action: "create", entity: "invoice", details: `${number} — ${client}`, ip });
  if (total >= 10000) await logSecurity("invoice", "medium", `Factura de alto valor creada: ${number} $${total.toFixed(2)}`, ip);

  return Response.json({ data: serializeInvoice(invoice) });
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
    .from(invoices)
    .where(and(eq(invoices.id, id), eq(invoices.mode, session.mode)))
    .limit(1);
  if (!existing[0]) return Response.json({ error: "No encontrado" }, { status: 404 });

  const status = String(body?.status ?? existing[0].status);
  if (!["pending", "paid", "overdue"].includes(status))
    return Response.json({ error: "Estado inválido", hint: "Zendaya: el estado debe ser pendiente, pagada o vencida." }, { status: 400 });

  const [row] = await db
    .update(invoices)
    .set({
      status,
      client: String(body?.client ?? existing[0].client),
      email: String(body?.email ?? existing[0].email ?? "").trim() || null,
      dueDate: body?.dueDate ? new Date(String(body.dueDate)) : existing[0].dueDate,
    })
    .where(and(eq(invoices.id, id), eq(invoices.mode, session.mode)))
    .returning();

  await logAudit({ userId: session.id, action: "update", entity: "invoice", details: `#${id} -> ${status}`, ip });
  return Response.json({ data: serializeInvoice(row) });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!id) return Response.json({ error: "ID requerido" }, { status: 400 });

  await db.delete(invoices).where(and(eq(invoices.id, id), eq(invoices.mode, session.mode)));
  await logAudit({ userId: session.id, action: "delete", entity: "invoice", details: `#${id}`, ip });
  return Response.json({ ok: true });
}
