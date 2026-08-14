import { NextRequest } from "next/server";
import { db } from "@/db";
import { products } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { logAudit, getClientIp } from "@/lib/audit";
import { num } from "@/lib/utils";

export const dynamic = "force-dynamic";

const serialize = (p: Record<string, unknown>) => ({
  ...p,
  stock: num(p.stock),
  minStock: num(p.minStock),
  price: num(p.price),
  cost: num(p.cost),
});

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.mode, session.mode))
    .orderBy(desc(products.createdAt))
    .limit(500);
  return Response.json({ data: rows.map(serialize) });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const sku = String(body?.sku ?? "").trim();
  const name = String(body?.name ?? "").trim();

  if (!sku || !name)
    return Response.json(
      { error: "SKU y nombre son obligatorios", hint: "Zendaya: completa el código SKU y el nombre del producto." },
      { status: 400 },
    );

  const dup = await db.select({ id: products.id }).from(products).where(and(eq(products.mode, session.mode), eq(products.sku, sku))).limit(1);
  if (dup[0])
    return Response.json(
      { error: "Ya existe un producto con ese SKU", hint: "Zendaya: usa un SKU único; si quieres editar, usa el botón de edición del producto existente." },
      { status: 409 },
    );

  const stock = Math.max(0, Math.floor(num(body?.stock)));
  const minStock = Math.max(0, Math.floor(num(body?.minStock ?? 5)));

  const [row] = await db
    .insert(products)
    .values({
      mode: session.mode,
      sku,
      name,
      category: String(body?.category ?? "").trim() || null,
      stock,
      minStock,
      price: String(num(body?.price).toFixed(2)),
      cost: String(num(body?.cost).toFixed(2)),
    })
    .returning();

  await logAudit({ userId: session.id, action: "create", entity: "product", details: `${name} (${sku})`, ip });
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
    .from(products)
    .where(and(eq(products.id, id), eq(products.mode, session.mode)))
    .limit(1);
  if (!existing[0]) return Response.json({ error: "No encontrado" }, { status: 404 });

  const stock = Math.max(0, Math.floor(num(body?.stock ?? existing[0].stock)));
  const minStock = Math.max(0, Math.floor(num(body?.minStock ?? existing[0].minStock)));

  const [row] = await db
    .update(products)
    .set({
      sku: String(body?.sku ?? existing[0].sku),
      name: String(body?.name ?? existing[0].name),
      category: String(body?.category ?? existing[0].category ?? "").trim() || null,
      stock,
      minStock,
      price: String(num(body?.price ?? existing[0].price).toFixed(2)),
      cost: String(num(body?.cost ?? existing[0].cost).toFixed(2)),
      updatedAt: new Date(),
    })
    .where(and(eq(products.id, id), eq(products.mode, session.mode)))
    .returning();

  await logAudit({ userId: session.id, action: "update", entity: "product", details: `#${id}`, ip });
  return Response.json({ data: serialize(row) });
}

export async function DELETE(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  if (!id) return Response.json({ error: "ID requerido" }, { status: 400 });

  await db.delete(products).where(and(eq(products.id, id), eq(products.mode, session.mode)));
  await logAudit({ userId: session.id, action: "delete", entity: "product", details: `#${id}`, ip });
  return Response.json({ ok: true });
}
