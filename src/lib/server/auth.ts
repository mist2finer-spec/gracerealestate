import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * Single-admin authentication.
 *
 *   ADMIN_PASSWORD   the admin password (required to enable sign-in)
 *   SESSION_SECRET   optional — signing key for the session cookie. When
 *                    unset, a key is derived from ADMIN_PASSWORD, so changing
 *                    the password signs everyone out.
 *
 * The password is only ever compared on the server; the browser receives an
 * HMAC-signed, httpOnly cookie.
 */
export const SESSION_COOKIE = "gc_admin";
/** Non-httpOnly marker that tells the page a session may exist. */
export const SESSION_HINT_COOKIE = "gc_admin_ui";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

// The password the original demo shipped with is in the public git history.
const LEAKED_PASSWORDS = new Set(["estata-admin-2024"]);

function adminPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw || LEAKED_PASSWORDS.has(pw)) return null;
  if (process.env.NODE_ENV === "production" && pw.length < 10) return null;
  return pw;
}

/** Why sign-in is unavailable, or null when it is configured correctly. */
export function adminConfigProblem(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return "ADMIN_PASSWORD is not set on the server.";
  if (LEAKED_PASSWORDS.has(pw))
    return "ADMIN_PASSWORD is still the old demo password, which is public. Choose a new one.";
  if (process.env.NODE_ENV === "production" && pw.length < 10)
    return "ADMIN_PASSWORD must be at least 10 characters in production.";
  return null;
}

let cachedKey: { source: string; key: Buffer } | null = null;
function signingKey(): Buffer | null {
  const pw = adminPassword();
  if (!pw) return null;
  const secret = process.env.SESSION_SECRET?.trim();
  const source = secret ? `s:${secret}` : `p:${pw}`;
  if (cachedKey?.source !== source) {
    cachedKey = {
      source,
      key: secret
        ? createHash("sha256").update(secret).digest()
        : scryptSync(pw, "grace-choi-session-v1", 32),
    };
  }
  return cachedKey.key;
}

export function verifyPassword(input: string): boolean {
  const pw = adminPassword();
  if (!pw || typeof input !== "string") return false;
  // Hash both sides so the comparison is constant-time regardless of length.
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(pw).digest();
  return timingSafeEqual(a, b);
}

function sign(payload: string, key: Buffer): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

export function createSessionToken(): string | null {
  const key = signingKey();
  if (!key) return null;
  const payload = Buffer.from(
    JSON.stringify({
      exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE,
      n: randomBytes(8).toString("hex"),
    })
  ).toString("base64url");
  return `${payload}.${sign(payload, key)}`;
}

export function verifySessionToken(token: string | undefined | null): boolean {
  const key = signingKey();
  if (!key || !token) return false;
  const [payload, signature, ...rest] = token.split(".");
  if (!payload || !signature || rest.length) return false;

  const expected = Buffer.from(sign(payload, key));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;

  try {
    const { exp } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return typeof exp === "number" && exp > Date.now() / 1000;
  } catch {
    return false;
  }
}

/** True when the current request carries a valid admin session cookie. */
export async function isAdminRequest(): Promise<boolean> {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

export function sessionCookieOptions(maxAge = SESSION_MAX_AGE) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/**
 * CSRF guard for state-changing requests: when the browser sends an Origin
 * header it must match the host the request was made to.
 */
export function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser client; SameSite=Lax still applies
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !!host && new URL(origin).host === host.split(",")[0].trim();
  } catch {
    return false;
  }
}
