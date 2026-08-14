import { NextRequest } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import {
  getSession,
  createSession,
  destroySession,
  updateSessionMode,
  verifyPassword,
  consumeRateLimit,
  resetRateLimit,
} from "@/lib/auth";
import { logAudit, logSecurity, getClientIp } from "@/lib/audit";
import { ensureSeed } from "@/lib/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeed();
  const session = await getSession();
  return Response.json({ user: session });
}

export async function POST(req: NextRequest) {
  await ensureSeed();
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as {
    action?: string;
    email?: string;
    password?: string;
    mode?: string;
  } | null;

  if (!body?.action) return Response.json({ error: "Acción requerida" }, { status: 400 });

  // --- Logout -------------------------------------------------------------
  if (body.action === "logout") {
    const session = await getSession();
    if (session) await logAudit({ userId: session.id, action: "logout", entity: "auth", ip });
    await destroySession();
    return Response.json({ ok: true });
  }

  // --- Cambiar modo (Ejemplo <-> Real) ------------------------------------
  if (body.action === "mode") {
    const session = await getSession();
    if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
    const mode = body.mode === "real" ? "real" : "demo";
    await updateSessionMode(mode);
    await logAudit({
      userId: session.id,
      action: "switch_mode",
      entity: "system",
      details: `Cambio a ${mode === "demo" ? "Modo Ejemplo" : "Modo Real"}`,
      ip,
    });
    return Response.json({ ok: true, mode });
  }

  // --- Login --------------------------------------------------------------
  if (body.action === "login") {
    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const mode = body.mode === "real" ? "real" : "demo";

    if (!consumeRateLimit(ip)) {
      await logSecurity("rate_limit", "high", `Bloqueo por múltiples intentos de login (${ip})`, ip);
      return Response.json(
        { error: "Demasiados intentos. Espera un minuto e inténtalo de nuevo." },
        { status: 429 },
      );
    }

    if (!email || !password) {
      return Response.json({ error: "Correo y contraseña son obligatorios." }, { status: 400 });
    }

    const rows = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    const user = rows[0];

    if (!user || !user.active || !verifyPassword(password, user.passwordHash)) {
      await logAudit({ action: "login_failed", entity: "auth", details: email, ip });
      await logSecurity("auth", "medium", `Intento de login fallido para ${email}`, ip);
      return Response.json({ error: "Credenciales incorrectas." }, { status: 401 });
    }

    resetRateLimit(ip);
    await createSession(user.id, mode, ip, req.headers.get("user-agent") ?? undefined);
    await logAudit({ userId: user.id, action: "login", entity: "auth", details: `${email} (${mode})`, ip });
    await logSecurity("auth", "low", `Sesión iniciada para ${email} en modo ${mode}`, ip);

    return Response.json({
      ok: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, mode },
    });
  }

  return Response.json({ error: "Acción desconocida" }, { status: 400 });
}
