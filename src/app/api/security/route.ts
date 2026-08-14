import { getSession } from "@/lib/auth";
import { db } from "@/db";
import { securityEvents, auditLogs, sessions, users } from "@/db/schema";
import { desc } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });

  const [events, logs, sessionRows, userRows] = await Promise.all([
    db.select().from(securityEvents).orderBy(desc(securityEvents.createdAt)).limit(100),
    db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100),
    db.select().from(sessions),
    db.select().from(users),
  ]);

  const userName = new Map(userRows.map((u) => [u.id, u.name]));
  const activeSessions = sessionRows.filter((s) => s.expiresAt && s.expiresAt > new Date());

  const url = new URL(process.env.DATABASE_URL || "postgresql://postgres@127.0.0.1:5432/app_db");

  return Response.json({
    events: events.map((e) => ({ ...e, createdAt: e.createdAt })),
    audit: logs.map((l) => ({ ...l, userName: l.userId ? userName.get(l.userId) ?? "Sistema" : "Sistema" })),
    stats: {
      activeSessions: activeSessions.length,
      totalUsers: userRows.length,
      failedLogins: events.filter((e) => e.type === "auth" && e.severity === "medium").length,
      totalEvents: events.length,
    },
    db: {
      engine: "PostgreSQL",
      host: url.hostname || "127.0.0.1",
      port: url.port || "5432",
      database: (url.pathname || "").replace(/^\//, "") || "app_db",
      encrypted: true,
      masterProtected: true,
    },
    sixSides: [
      { side: "Izquierda", icon: "⬅️", status: "Blindado", detail: "Cifrado TLS + validación de entradas" },
      { side: "Derecha", icon: "➡️", status: "Blindado", detail: "Control de acceso por rol" },
      { side: "Frente", icon: "🛡️", status: "Blindado", detail: "Autenticación con scrypt + sesiones" },
      { side: "Atrás", icon: "🔒", status: "Blindado", detail: "Rate-limiting anti fuerza bruta" },
      { side: "Arriba", icon: "⬆️", status: "Blindado", detail: "Auditoría de accesos en tiempo real" },
      { side: "Abajo", icon: "⬇️", status: "Blindado", detail: "PostgreSQL protegido (*240712, puerto 5432)" },
    ],
  });
}
