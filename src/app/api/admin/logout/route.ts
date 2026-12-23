import { NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_HINT_COOKIE, isSameOrigin, sessionCookieOptions } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", sessionCookieOptions(0));
  res.cookies.set(SESSION_HINT_COOKIE, "", { ...sessionCookieOptions(0), httpOnly: false });
  return res;
}
