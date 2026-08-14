import crypto from "crypto";
import { cookies } from "next/headers";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { and, eq, gt } from "drizzle-orm";

const SESSION_COOKIE = "mt_session";
const SESSION_TTL_DAYS = 7;

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  mode: string; // "demo" | "real"
};

// --- Hashing robusto (scrypt con salt) -------------------------------------

export function hashPassword(password: string, salt?: string): string {
  const s = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, s, 64).toString("hex");
  return `${s}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hash] = parts;
  try {
    const candidate = crypto.scryptSync(password, salt, 64).toString("hex");
    return crypto.timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(candidate, "hex"));
  } catch {
    return false;
  }
}

// --- Rate limiting simple en memoria (anti fuerza bruta) --------------------

const attempts = new Map<string, { count: number; firstAt: number }>();

export function consumeRateLimit(key: string, limit = 8, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || now - entry.firstAt > windowMs) {
    attempts.set(key, { count: 1, firstAt: now });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

export function resetRateLimit(key: string) {
  attempts.delete(key);
}

// --- Sesiones --------------------------------------------------------------

async function getCookieToken(): Promise<string | undefined> {
  return (await cookies()).get(SESSION_COOKIE)?.value;
}

export async function createSession(
  userId: number,
  mode: string,
  ip?: string,
  userAgent?: string,
): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({ userId, token, mode, ip, userAgent, expiresAt });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // En producción con HTTPS activa `secure: true`; en el preview se deja
    // en false para garantizar el login en cualquier host (http o https).
    secure: false,
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60,
  });
  return token;
}

export async function getSession(): Promise<SessionUser | null> {
  const token = await getCookieToken();
  if (!token) return null;
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      mode: sessions.mode,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  return row;
}

export async function updateSessionMode(mode: string): Promise<boolean> {
  const token = await getCookieToken();
  if (!token) return false;
  await db.update(sessions).set({ mode }).where(eq(sessions.token, token));
  return true;
}

export async function destroySession(): Promise<void> {
  const token = await getCookieToken();
  if (token) {
    await db.delete(sessions).where(eq(sessions.token, token));
  }
  (await cookies()).delete(SESSION_COOKIE);
}
