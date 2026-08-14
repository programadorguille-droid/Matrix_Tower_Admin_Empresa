import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { transactions, invoices, products, accounts, registroEmpleados } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { num } from "@/lib/utils";
import { getZendayaInsights } from "@/lib/zendaya";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const mode = session.mode;

  const [txRows, invRows, prodRows, acctRows, empRows] = await Promise.all([
    db.select().from(transactions).where(eq(transactions.mode, mode)).orderBy(desc(transactions.createdAt)).limit(500),
    db.select().from(invoices).where(eq(invoices.mode, mode)),
    db.select().from(products).where(eq(products.mode, mode)),
    db.select().from(accounts).where(eq(accounts.mode, mode)),
    db.select().from(registroEmpleados).where(eq(registroEmpleados.mode, mode)),
  ]);

  const income = txRows.filter((t) => t.type === "income").reduce((s, t) => s + num(t.amount), 0);
  const expense = txRows.filter((t) => t.type === "expense").reduce((s, t) => s + num(t.amount), 0);

  const pending = invRows.filter((i) => i.status === "pending");
  const overdue = invRows.filter((i) => i.status === "overdue");

  const totalStock = prodRows.reduce((s, p) => s + num(p.stock), 0);
  const lowStockCount = prodRows.filter((p) => num(p.stock) <= num(p.minStock)).length;

  const assets = acctRows.filter((a) => a.type === "asset").reduce((s, a) => s + num(a.balance), 0);
  const liabilities = acctRows.filter((a) => a.type === "liability").reduce((s, a) => s + num(a.balance), 0);
  const equity = acctRows.filter((a) => a.type === "equity").reduce((s, a) => s + num(a.balance), 0);

  // Últimos 7 días de ingresos (gráfica)
  const days: { label: string; total: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const total = txRows
      .filter((t) => t.type === "income" && t.createdAt && t.createdAt.toISOString().slice(0, 10) === key)
      .reduce((s, t) => s + num(t.amount), 0);
    days.push({ label: d.toLocaleDateString("es-CO", { weekday: "short" }), total });
  }

  const recent = txRows.slice(0, 6).map((t) => ({
    id: t.id,
    type: t.type,
    description: t.description,
    amount: num(t.amount),
    createdAt: t.createdAt,
  }));

  const insights = await getZendayaInsights(mode);

  return Response.json({
    mode,
    stats: {
      income,
      expense,
      net: income - expense,
      pendingInvoices: pending.length,
      pendingAmount: pending.reduce((s, i) => s + num(i.total), 0),
      overdueInvoices: overdue.length,
      totalStock,
      lowStockCount,
      productCount: prodRows.length,
      accountCount: acctRows.length,
      assets,
      liabilities,
      equity,
      employeeCount: empRows.length,
      activeEmployees: empRows.filter((e) => e.estado === "activo").length,
    },
    recent,
    dailyIncome: days,
    insights,
  });
}
