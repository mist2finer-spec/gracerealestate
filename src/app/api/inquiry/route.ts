import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { formatPriceFull } from "@/lib/data";
import { inquirySchema } from "@/lib/schemas";
import { isSameOrigin } from "@/lib/server/auth";
import { saveInquiry, setInquiryEmailStatus } from "@/lib/server/inquiries";
import { clientIp, rateLimit } from "@/lib/server/rate-limit";
import { getSiteData } from "@/lib/server/site-data";

/**
 * POST /api/inquiry
 * Body: { name, email, phone?, message, propertyId? }
 *
 * Every inquiry is saved to the site's data store first (visible under
 * Admin → Inquiries), then emailed when SMTP is configured. A mail outage
 * therefore never loses a lead.
 *
 * Environment variables:
 *   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS   outgoing mail (optional)
 *   INQUIRY_TO_EMAIL                             recipient (defaults to SMTP_USER)
 *   INQUIRY_FROM_EMAIL                           sender    (defaults to SMTP_USER)
 */

export const dynamic = "force-dynamic";

const MAX_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;
const MIN_FILL_MS = 1500;

interface EmailFields {
  name: string;
  email: string;
  phone?: string;
  message: string;
  propertyTitle?: string;
  propertyAddress?: string;
  propertyPrice?: string;
  agentName?: string;
}

/** Collapse line breaks so user input can't inject mail headers. */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, " ").trim();

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildPlainText(b: EmailFields): string {
  const lines = [
    "New Grace Choi property inquiry",
    "============================",
    "",
    `Name:       ${b.name ?? "—"}`,
    `Email:      ${b.email ?? "—"}`,
    `Phone:      ${b.phone ?? "—"}`,
    "",
  ];
  if (b.propertyTitle) lines.push(`Property:   ${b.propertyTitle}`);
  if (b.propertyAddress) lines.push(`Address:    ${b.propertyAddress}`);
  if (b.propertyPrice) lines.push(`Price:      ${b.propertyPrice}`);
  if (b.agentName) lines.push(`Agent:      ${b.agentName}`);
  if (b.propertyTitle || b.propertyAddress || b.propertyPrice || b.agentName) {
    lines.push("");
  }
  lines.push("Message:", b.message ?? "—", "");
  lines.push(`Received:   ${new Date().toISOString()}`);
  return lines.join("\n");
}

function buildHtml(b: EmailFields): string {
  const rows: string[] = [
    `<tr><td style="padding:6px 12px;color:#666;">Name</td><td style="padding:6px 12px;font-weight:600;">${escapeHtml(b.name ?? "—")}</td></tr>`,
    `<tr><td style="padding:6px 12px;color:#666;">Email</td><td style="padding:6px 12px;font-weight:600;">${escapeHtml(b.email ?? "—")}</td></tr>`,
    `<tr><td style="padding:6px 12px;color:#666;">Phone</td><td style="padding:6px 12px;font-weight:600;">${escapeHtml(b.phone ?? "—")}</td></tr>`,
  ];
  if (b.propertyTitle)
    rows.push(`<tr><td style="padding:6px 12px;color:#666;">Property</td><td style="padding:6px 12px;font-weight:600;">${escapeHtml(b.propertyTitle)}</td></tr>`);
  if (b.propertyAddress)
    rows.push(`<tr><td style="padding:6px 12px;color:#666;">Address</td><td style="padding:6px 12px;font-weight:600;">${escapeHtml(b.propertyAddress)}</td></tr>`);
  if (b.propertyPrice)
    rows.push(`<tr><td style="padding:6px 12px;color:#666;">Price</td><td style="padding:6px 12px;font-weight:600;">${escapeHtml(b.propertyPrice)}</td></tr>`);
  if (b.agentName)
    rows.push(`<tr><td style="padding:6px 12px;color:#666;">Agent</td><td style="padding:6px 12px;font-weight:600;">${escapeHtml(b.agentName)}</td></tr>`);

  return `<!doctype html><html><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#f6f6f6;padding:24px;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;overflow:hidden;border:1px solid #e5e5e5;">
    <div style="background:#dc2626;color:#fff;padding:18px 24px;">
      <div style="font-size:18px;font-weight:700;">New property inquiry</div>
      <div style="font-size:12px;opacity:0.9;margin-top:2px;">Grace Choi NY/NJ · ${escapeHtml(
        new Date().toLocaleString("en-US")
      )}</div>
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:14px;color:#111;">
      ${rows.join("\n")}
    </table>
    <div style="padding:14px 24px;border-top:1px solid #eee;background:#fafafa;">
      <div style="font-size:12px;color:#666;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.05em;">Message</div>
      <div style="white-space:pre-wrap;font-size:14px;line-height:1.5;">${escapeHtml(
        b.message ?? "—"
      )}</div>
    </div>
    <div style="padding:12px 24px;font-size:11px;color:#999;background:#fafafa;border-top:1px solid #eee;">
      Sent from the inquiry form on your Grace Choi website.
    </div>
  </div>
</body></html>`;
}

export async function POST(req: Request) {
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const parsed = inquirySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }
  const input = parsed.data;

  // Bots: filled the hidden field, or submitted faster than a person can type.
  // Answer "ok" so they don't learn to adapt, but drop the message.
  if (
    input.website ||
    (typeof input.elapsedMs === "number" && input.elapsedMs < MIN_FILL_MS)
  ) {
    return NextResponse.json({ ok: true });
  }

  const limit = rateLimit(`inquiry:${clientIp(req)}`, MAX_PER_WINDOW, WINDOW_MS);
  if (!limit.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "You've sent several inquiries in a short time. Please try again in a few minutes.",
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } }
    );
  }

  // Look the listing up on the server rather than trusting client-sent details.
  const site = await getSiteData();
  const listing = input.propertyId
    ? site.properties.find((p) => p.id === input.propertyId)
    : undefined;
  const agent = listing
    ? site.siteContent.agents.find((a) => a.id === listing.agentId)
    : undefined;
  const property = listing
    ? {
        id: listing.id,
        title: listing.title,
        address: `${listing.address}, ${listing.city}, ${listing.state} ${listing.zip}`,
        price: formatPriceFull(listing.price, listing.status),
      }
    : undefined;

  const smtpReady =
    !!process.env.SMTP_HOST && !!process.env.SMTP_USER && !!process.env.SMTP_PASS;

  // 1) Save it.
  let savedId: string | null = null;
  try {
    const record = await saveInquiry({
      name: oneLine(input.name),
      email: input.email,
      phone: oneLine(input.phone),
      message: input.message,
      property,
      emailStatus: smtpReady ? "failed" : "skipped", // flipped to "sent" below
    });
    savedId = record.id;
  } catch (err) {
    console.error("[inquiry] could not save inquiry:", err);
  }

  // 2) Email it.
  let emailed = false;
  if (smtpReady) {
    try {
      const port = Number(process.env.SMTP_PORT || 465);
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      });
      const fromEmail = process.env.INQUIRY_FROM_EMAIL || process.env.SMTP_USER;
      const fields: EmailFields = {
        name: oneLine(input.name),
        email: input.email,
        phone: oneLine(input.phone) || undefined,
        message: input.message,
        propertyTitle: property?.title,
        propertyAddress: property?.address,
        propertyPrice: property?.price,
        agentName: agent?.name,
      };
      await transporter.sendMail({
        from: `"Grace Choi Website" <${fromEmail}>`,
        to: process.env.INQUIRY_TO_EMAIL || process.env.SMTP_USER,
        replyTo: input.email, // reply goes straight to the person who asked
        subject: property
          ? `[Website inquiry] ${oneLine(property.title)} — from ${fields.name}`
          : `[Website inquiry] General question from ${fields.name}`,
        text: buildPlainText(fields),
        html: buildHtml(fields),
      });
      emailed = true;
      if (savedId) {
        await setInquiryEmailStatus(savedId, "sent").catch(() => undefined);
      }
    } catch (err) {
      console.error("[inquiry] email failed:", err);
    }
  } else if (process.env.NODE_ENV === "production") {
    console.warn(
      "[inquiry] SMTP is not configured — inquiry saved to the admin inbox only."
    );
  }

  if (!savedId && !emailed) {
    return NextResponse.json(
      {
        ok: false,
        error: "We couldn't send your inquiry. Please call or email us directly.",
      },
      { status: 500 }
    );
  }
  return NextResponse.json({ ok: true });
}
