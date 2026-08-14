import crypto from "crypto";
import fs from "fs";
import path from "path";

export const TRIAL_DAYS = 30;

// ---------------------------------------------------------------------------
// Secreto compartido entre la web (TS) y los scripts Python en /licencias.
// Ambos leen la MISMA clave para que las licencias generadas en un lado
// se validen en el otro sin problema.
// ---------------------------------------------------------------------------
function getSecret(): string {
  if (process.env.MATRIX_LICENSE_SECRET) return process.env.MATRIX_LICENSE_SECRET.trim();
  try {
    return fs.readFileSync(path.join(process.cwd(), "licencias", "secret.txt"), "utf8").trim();
  } catch {
    return "matrixtower-*240712-secreto-de-licencia";
  }
}

const SECRET = getSecret();

export type LicensePayload = {
  cliente: string;
  email: string;
  mac: string; // normalizado (solo hex, minúsculas) o "" si es libre
  plan: string;
  expiresAtEpoch: string; // "" = perpetua
  issuedAtEpoch: string;
  nonce: string;
};

export function normalizeMac(mac: string): string {
  return (mac || "").toLowerCase().replace(/[^0-9a-f]/g, "");
}

function sanitize(v: string): string {
  return (v ?? "").replace(/[\n\r|]/g, " ").trim();
}

// Representación canónica (MISMO formato en Python y TypeScript).
function canonical(p: LicensePayload): string {
  return [p.cliente, p.email, p.mac, p.plan, p.expiresAtEpoch, p.issuedAtEpoch, p.nonce].join("|");
}

function hmac(data: string): string {
  return crypto.createHmac("sha256", SECRET).update(data, "utf8").digest("hex");
}

export type GenerateInput = {
  cliente: string;
  email?: string;
  mac?: string;
  plan?: string;
  days?: number | null; // null/undefined = perpetua
};

export function generateLicenseKey(input: GenerateInput): { key: string; payload: LicensePayload } {
  const payload: LicensePayload = {
    cliente: sanitize(input.cliente),
    email: sanitize(input.email ?? ""),
    mac: input.mac ? normalizeMac(input.mac) : "",
    plan: sanitize(input.plan ?? "empresarial") || "empresarial",
    expiresAtEpoch: input.days ? String(Math.floor((Date.now() + input.days * 86400000) / 1000)) : "",
    issuedAtEpoch: String(Math.floor(Date.now() / 1000)),
    nonce: crypto.randomBytes(8).toString("hex"),
  };

  const canonicalStr = canonical(payload);
  const sig = hmac(canonicalStr).slice(0, 16);
  // base64 estándar (conserva mayúsculas/minúsculas y los símbolos + / =)
  const b64 = Buffer.from(canonicalStr, "utf8").toString("base64");
  const raw = b64 + sig;
  const chunks = raw.match(/.{1,6}/g) ?? [];
  return { key: "MT-" + chunks.join("-"), payload };
}

export function verifyLicenseKey(key: string): LicensePayload | null {
  try {
    let cleaned = key.trim().replace(/\s+/g, "");
    if (cleaned.toUpperCase().startsWith("MT-")) cleaned = cleaned.slice(3);
    const joined = cleaned.replace(/-/g, "");
    if (joined.length < 20) return null;

    const sig = joined.slice(-16);
    const b64 = joined.slice(0, -16);
    const canonicalStr = Buffer.from(b64, "base64").toString("utf8");

    const expected = hmac(canonicalStr).slice(0, 16);
    const a = Buffer.from(expected.toLowerCase(), "hex");
    const b = Buffer.from(sig.toLowerCase(), "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const parts = canonicalStr.split("|");
    if (parts.length !== 7) return null;

    const payload: LicensePayload = {
      cliente: parts[0],
      email: parts[1],
      mac: parts[2],
      plan: parts[3],
      expiresAtEpoch: parts[4],
      issuedAtEpoch: parts[5],
      nonce: parts[6],
    };

    if (payload.expiresAtEpoch && Number(payload.expiresAtEpoch) < Math.floor(Date.now() / 1000)) {
      return null; // caducada
    }
    return payload;
  } catch {
    return null;
  }
}
