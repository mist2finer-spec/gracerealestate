import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_HINT_COOKIE,
  adminConfigProblem,
  createSessionToken,
  isSameOrigin,
  sessionCookieOptions,
  verifyPassword,
} from "@/lib/server/auth";
import { clearRateLimit, clientIp, rateLimit } from "@/lib/server/rate-limit";
import { loginSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000;

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const problem = adminConfigProblem();
  if (problem) {
    // Never reveal configuration details to the public in production.
    const error =
      process.env.NODE_ENV === "production"
        ? "Admin sign-in is not available. Check the server configuration."
        : problem;
    return NextResponse.json({ ok: false, error }, { status: 503 });
  }

  const limitKey = `login:${clientIp(req)}`;
  const limit = rateLimit(limitKey, MAX_ATTEMPTS, WINDOW_MS);
  if (!limit.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  const parsed = loginSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success || !verifyPassword(parsed.data.password)) {
    return NextResponse.json(
      { ok: false, error: "Incorrect password." },
      { status: 401 }
    );
  }

  const token = createSessionToken();
  if (!token) {
    return NextResponse.json({ ok: false, error: "Sign-in failed." }, { status: 500 });
  }

  clearRateLimit(limitKey);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  // Readable by the page so it knows to check the session; grants nothing.
  res.cookies.set(SESSION_HINT_COOKIE, "1", { ...sessionCookieOptions(), httpOnly: false });
  return res;
}
