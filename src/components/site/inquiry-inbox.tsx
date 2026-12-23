"use client";

import { useCallback, useEffect, useState } from "react";
import { Inbox, Loader2, Mail, MailWarning, Phone, RefreshCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { listingHref } from "@/lib/data";

interface Inquiry {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  property?: { id: string; title: string; address: string; price: string };
  emailStatus: "sent" | "failed" | "skipped";
}

const EMAIL_STATUS: Record<Inquiry["emailStatus"], { label: string; className: string }> = {
  sent: { label: "Emailed", className: "border-emerald-300 text-emerald-700" },
  failed: { label: "Email failed", className: "border-destructive/40 text-destructive" },
  skipped: { label: "Not emailed (SMTP not set up)", className: "border-amber-300 text-amber-700" },
};

/** Every inquiry submitted through the site, newest first. */
export function InquiryInbox() {
  const [inquiries, setInquiries] = useState<Inquiry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/inquiries", { cache: "no-store" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || "Could not load inquiries.");
      setInquiries(body.inquiries as Inquiry[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load inquiries.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (inquiry: Inquiry) => {
    if (!confirm(`Delete the inquiry from ${inquiry.name}? This cannot be undone.`)) return;
    try {
      const res = await fetch(`/api/admin/inquiries?id=${encodeURIComponent(inquiry.id)}`, {
        method: "DELETE",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || "Could not delete.");
      setInquiries((list) => list?.filter((i) => i.id !== inquiry.id) ?? null);
    } catch (err) {
      toast.error("Delete failed", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const undelivered = inquiries?.some((i) => i.emailStatus !== "sent");

  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold">Inquiries</h2>
          <p className="text-xs text-muted-foreground">
            Everything sent through the contact forms is kept here, whether or
            not the email went out.
          </p>
        </div>
        <Button size="sm" variant="outline" className="gap-1.5" onClick={load} disabled={loading}>
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Refresh
        </Button>
      </div>

      {undelivered && (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <MailWarning className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Some inquiries were not emailed to you. Check the SMTP settings on
            the server so new ones reach your inbox.
          </span>
        </div>
      )}

      {error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error}
        </div>
      ) : inquiries === null ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : inquiries.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-dashed border-border py-16 text-center">
          <Inbox className="h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-sm text-muted-foreground">No inquiries yet.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {inquiries.map((inquiry) => {
            const status = EMAIL_STATUS[inquiry.emailStatus] ?? EMAIL_STATUS.skipped;
            return (
              <li key={inquiry.id}>
                <Card>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold">{inquiry.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(inquiry.createdAt).toLocaleString()}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={`text-[10px] ${status.className}`}>
                          {status.label}
                        </Badge>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => remove(inquiry)}
                          aria-label={`Delete inquiry from ${inquiry.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <a
                        href={`mailto:${inquiry.email}`}
                        className="inline-flex items-center gap-1.5 text-primary hover:underline"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        {inquiry.email}
                      </a>
                      {inquiry.phone && (
                        <a
                          href={`tel:${inquiry.phone.replace(/[^0-9+]/g, "")}`}
                          className="inline-flex items-center gap-1.5 text-primary hover:underline"
                        >
                          <Phone className="h-3.5 w-3.5" />
                          {inquiry.phone}
                        </a>
                      )}
                    </div>

                    {inquiry.property && (
                      <a
                        href={listingHref(inquiry.property)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-md border border-border bg-secondary/30 px-3 py-2 text-xs hover:bg-secondary/60"
                      >
                        <span className="font-semibold">{inquiry.property.title}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          · {inquiry.property.address} · {inquiry.property.price}
                        </span>
                      </a>
                    )}

                    <p className="whitespace-pre-wrap text-sm text-foreground/90">
                      {inquiry.message}
                    </p>
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
