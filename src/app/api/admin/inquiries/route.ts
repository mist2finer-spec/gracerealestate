import { NextResponse } from "next/server";
import { isAdminRequest, isSameOrigin } from "@/lib/server/auth";
import { deleteInquiry, listInquiries } from "@/lib/server/inquiries";

export const dynamic = "force-dynamic";

const unauthorized = () =>
  NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });

export async function GET() {
  if (!(await isAdminRequest())) return unauthorized();
  try {
    return NextResponse.json(
      { ok: true, inquiries: await listInquiries() },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[admin/inquiries] read failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not load inquiries." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }
  if (!(await isAdminRequest())) return unauthorized();

  const id = new URL(req.url).searchParams.get("id");
  if (!id || id.length > 64) {
    return NextResponse.json({ ok: false, error: "Missing id." }, { status: 400 });
  }
  try {
    await deleteInquiry(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[admin/inquiries] delete failed:", err);
    return NextResponse.json(
      { ok: false, error: "Could not delete the inquiry." },
      { status: 500 }
    );
  }
}
