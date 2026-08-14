import { db } from "@/db";
import { auditLogs, securityEvents } from "@/db/schema";

export type AuditEntry = {
  userId?: number | null;
  action: string;
  entity?: string | null;
  details?: string | null;
  ip?: string | null;
};

export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      userId: entry.userId ?? null,
      action: entry.action,
      entity: entry.entity ?? null,
      details: entry.details ?? null,
      ip: entry.ip ?? null,
    });
  } catch {
    // La auditoría nunca debe romper la operación principal.
  }
}

export async function logSecurity(
  type: string,
  severity: "low" | "medium" | "high" | "critical",
  description: string,
  ip?: string | null,
): Promise<void> {
  try {
    await db.insert(securityEvents).values({ type, severity, description, ip: ip ?? null });
  } catch {
    // La seguridad nunca debe romper la operación principal.
  }
}

export function getClientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}
