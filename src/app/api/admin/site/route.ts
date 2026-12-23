import { NextResponse } from "next/server";
import { isAdminRequest, isSameOrigin } from "@/lib/server/auth";
import { readSiteData, saveSiteData } from "@/lib/server/site-data";
import { siteDataPatchSchema } from "@/lib/schemas";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2 * 1024 * 1024;

const unauthorized = () =>
  NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });

/** Fresh (uncached) copy of everything the admin can edit. */
export async function GET() {
  if (!(await isAdminRequest())) return unauthorized();
  try {
    return NextResponse.json(
      { ok: true, data: await readSiteData() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[admin/site] read failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not load saved data from the server." },
      { status: 500 }
    );
  }
}

/** Save any subset of { properties, siteContent, guideTabEnabled }. */
export async function PUT(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  if (!(await isAdminRequest())) return unauthorized();

  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { ok: false, error: "Too much data to save at once." },
      { status: 413 }
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON." }, { status: 400 });
  }

  const parsed = siteDataPatchSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return NextResponse.json(
      {
        ok: false,
        error: `Invalid data at ${issue.path.join(".") || "(root)"}: ${issue.message}`,
      },
      { status: 400 }
    );
  }

  try {
    await saveSiteData(parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[admin/site] save failed:", err);
    return NextResponse.json(
      {
        ok: false,
        error:
          "Could not save. If this site runs on a serverless host, make sure DATABASE_URL is set.",
      },
      { status: 500 }
    );
  }
}
