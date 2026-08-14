import { NextRequest } from "next/server";
import { db } from "@/db";
import { instalaciones, licencias } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { generateLicenseKey, verifyLicenseKey, normalizeMac, TRIAL_DAYS } from "@/lib/license";
import { logAudit, logSecurity, getClientIp } from "@/lib/audit";

export const dynamic = "force-dynamic";

async function ensureInstallation() {
  const rows = await db.select().from(instalaciones).limit(1);
  if (rows[0]) return rows[0];
  const now = new Date();
  const ends = new Date(now.getTime() + TRIAL_DAYS * 86400000);
  const [row] = await db
    .insert(instalaciones)
    .values({ trialStartedAt: now, trialEndsAt: ends })
    .returning();
  return row;
}

function fmtEpoch(epoch: string): Date | null {
  return epoch ? new Date(Number(epoch) * 1000) : null;
}

export async function GET() {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });

  const inst = await ensureInstallation();
  const now = Date.now();

  let status: "trial" | "active" | "expired" = "trial";
  let license: Record<string, unknown> | null = null;

  if (inst.licenseKey) {
    const payload = verifyLicenseKey(inst.licenseKey);
    if (payload) {
      status = "active";
      license = {
        cliente: payload.cliente,
        plan: payload.plan,
        mac: payload.mac || null,
        expiresAt: fmtEpoch(payload.expiresAtEpoch),
        key: inst.licenseKey,
        activatedAt: inst.activatedAt,
      };
    } else {
      status = inst.trialEndsAt.getTime() > now ? "trial" : "expired";
    }
  } else {
    status = inst.trialEndsAt.getTime() > now ? "trial" : "expired";
  }

  const daysLeft = Math.max(0, Math.ceil((inst.trialEndsAt.getTime() - now) / 86400000));

  const history = await db
    .select()
    .from(licencias)
    .orderBy(desc(licencias.createdAt))
    .limit(20);

  return Response.json({
    role: session.role,
    status,
    activated: status === "active",
    trialDaysTotal: TRIAL_DAYS,
    trialDaysLeft: daysLeft,
    trialEndsAt: inst.trialEndsAt,
    machineId: inst.machineId ?? null,
    license,
    history: history.map((l) => ({
      id: l.id,
      cliente: l.cliente,
      email: l.email,
      mac: l.mac,
      plan: l.plan,
      key: l.key,
      expiresAt: l.expiresAt,
      createdAt: l.createdAt,
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return Response.json({ error: "No autorizado" }, { status: 401 });
  const ip = getClientIp(req);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const action = String(body?.action ?? "");

  // --- Activar licencia (quita la prueba de 30 días) -----------------------
  if (action === "activate") {
    const key = String(body?.key ?? "").trim();
    const machineId = String(body?.machineId ?? "").trim();
    if (!key) return Response.json({ error: "La clave de licencia es obligatoria." }, { status: 400 });

    const payload = verifyLicenseKey(key);
    if (!payload) {
      await logSecurity("license", "medium", "Intento de activación con clave inválida", ip);
      return Response.json(
        {
          error: "Clave de licencia inválida.",
          hint: "Zendaya: copia la clave completa (empieza con MT- y termina con su firma).",
        },
        { status: 400 },
      );
    }

    if (payload.mac && normalizeMac(machineId) !== payload.mac) {
      await logSecurity("license", "high", "Intento de activación con MAC no coincidente", ip);
      return Response.json(
        {
          error: "El ID de máquina (MAC) no coincide.",
          hint: "Zendaya: esta licencia está vinculada a una máquina específica. Ingresa el ID de máquina correcto.",
        },
        { status: 400 },
      );
    }

    const inst = await ensureInstallation();
    await db
      .update(instalaciones)
      .set({
        machineId: machineId || null,
        licenseKey: key,
        licenseCliente: payload.cliente,
        licensePlan: payload.plan,
        licenseMac: payload.mac || null,
        licenseExpiresAt: fmtEpoch(payload.expiresAtEpoch),
        activatedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(instalaciones.id, inst.id));

    await logAudit({
      userId: session.id,
      action: "activate_license",
      entity: "licencia",
      details: `${payload.cliente} (${payload.plan})${payload.mac ? ` MAC ${payload.mac}` : ""}`,
      ip,
    });
    await logSecurity("license", "low", `Licencia activada para ${payload.cliente}`, ip);

    return Response.json({
      ok: true,
      license: {
        cliente: payload.cliente,
        plan: payload.plan,
        mac: payload.mac || null,
        expiresAt: fmtEpoch(payload.expiresAtEpoch),
      },
    });
  }

  // --- Generar licencia personalizada (solo administrador) -----------------
  if (action === "generate") {
    if (session.role !== "admin") {
      return Response.json({ error: "Solo el administrador puede generar licencias." }, { status: 403 });
    }

    const cliente = String(body?.cliente ?? "").trim();
    if (!cliente) {
      return Response.json(
        { error: "El nombre del cliente es obligatorio.", hint: "Zendaya: escribe a nombre de quién quedará esta licencia." },
        { status: 400 },
      );
    }

    const plan = String(body?.plan ?? "empresarial").trim() || "empresarial";
    const mac = String(body?.mac ?? "").trim();
    const days = body?.days ? Math.max(1, Number(body.days)) : null;

    const { key, payload } = generateLicenseKey({
      cliente,
      email: String(body?.email ?? ""),
      mac,
      plan,
      days,
    });

    await db.insert(licencias).values({
      cliente: payload.cliente,
      email: payload.email || null,
      mac: payload.mac || null,
      plan: payload.plan,
      key,
      expiresAt: fmtEpoch(payload.expiresAtEpoch),
    });

    await logAudit({
      userId: session.id,
      action: "generate_license",
      entity: "licencia",
      details: `${payload.cliente} (${payload.plan})`,
      ip,
    });

    return Response.json({
      ok: true,
      key,
      cliente: payload.cliente,
      plan: payload.plan,
      mac: payload.mac || null,
      expiresAt: fmtEpoch(payload.expiresAtEpoch),
    });
  }

  return Response.json({ error: "Acción desconocida." }, { status: 400 });
}
