"use client";

import dynamic from "next/dynamic";
import { useEffect, type ReactNode } from "react";
import { toast } from "sonner";
import type { SiteData } from "@/lib/data";
import {
  SearchStoreProvider,
  useSearchStore,
  useSearchStoreApi,
} from "@/store/search-store";
import { InquirySection } from "./inquiry-section";

// The dashboard is large and only the admin ever needs it.
const AdminPanel = dynamic(
  () => import("./admin-panel").then((m) => m.AdminPanel),
  { ssr: false }
);

/** Non-httpOnly marker set at sign-in so visitors never hit the session API. */
const ADMIN_HINT_COOKIE = "gc_admin_ui=1";

const SYNCED_KEYS = ["properties", "siteContent", "guideTabEnabled"] as const;
type SyncedKey = (typeof SYNCED_KEYS)[number];
const SAVE_DEBOUNCE_MS = 800;

export function SiteProviders({
  initial,
  children,
}: {
  initial: SiteData;
  children: ReactNode;
}) {
  return (
    <SearchStoreProvider initial={initial}>
      {children}
      <SiteRuntime />
    </SearchStoreProvider>
  );
}

/** Things every page needs exactly once: session, favorites, global dialogs. */
function SiteRuntime() {
  const store = useSearchStoreApi();
  const isAdmin = useSearchStore((s) => s.isAdmin);
  const adminOpen = useSearchStore((s) => s.adminOpen);

  // Favorites live in localStorage; load them after the first paint so the
  // server HTML and the first client render match.
  useEffect(() => {
    void store.persist.rehydrate();
  }, [store]);

  // Restore an existing admin session.
  useEffect(() => {
    if (!document.cookie.includes(ADMIN_HINT_COOKIE)) return;
    let cancelled = false;
    fetch("/api/admin/session", { cache: "no-store" })
      .then((res) => res.json())
      .then((body: { isAdmin?: boolean }) => {
        if (!cancelled && body.isAdmin) store.getState().setIsAdmin(true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [store]);

  return (
    <>
      {(isAdmin || adminOpen) && <AdminPanel />}
      {isAdmin && <AdminSync />}
      {/* Any "Contact" button can open this via openInquiry() in the store. */}
      <InquirySection variant="dialog" />
    </>
  );
}

/**
 * Keeps the server in step with the admin's edits.
 *
 * On sign-in it loads a fresh copy of the saved data (the page itself may be
 * a few minutes stale), then watches the store and saves whichever document
 * changed, debounced.
 */
function AdminSync() {
  const store = useSearchStoreApi();

  useEffect(() => {
    let cancelled = false;
    let ready = false;
    let inFlight = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const dirty = new Set<SyncedKey>();

    const fail = (message: string) => {
      if (cancelled) return;
      store.getState().setSaveStatus("error", message);
      toast.error("Changes not saved", { description: message });
    };

    const schedule = () => {
      clearTimeout(timer);
      timer = setTimeout(flush, SAVE_DEBOUNCE_MS);
    };

    async function flush() {
      if (inFlight || dirty.size === 0) return;
      inFlight = true;
      const keys = [...dirty];
      dirty.clear();

      const state = store.getState();
      const body: Partial<Record<SyncedKey, unknown>> = {};
      for (const key of keys) body[key] = state[key];
      state.setSaveStatus("saving");

      let failed = false;
      try {
        const res = await fetch("/api/admin/site", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
        };
        if (res.status === 401) {
          store.getState().setIsAdmin(false);
          throw new Error("Your session expired. Sign in again, then repeat the change.");
        }
        if (!res.ok || !json.ok) throw new Error(json.error || "The server rejected the save.");
        if (!cancelled && dirty.size === 0) store.getState().setSaveStatus("saved");
      } catch (err) {
        failed = true;
        keys.forEach((key) => dirty.add(key)); // keep them queued for a retry
        fail(err instanceof Error ? err.message : "Could not reach the server.");
      } finally {
        inFlight = false;
        if (!cancelled && !failed && dirty.size > 0) schedule();
      }
    }

    const unsubscribe = store.subscribe((state, prev) => {
      if (state.saveRequest !== prev.saveRequest && ready) {
        void flush();
        return;
      }
      if (!ready) return;
      let changed = false;
      for (const key of SYNCED_KEYS) {
        if (state[key] !== prev[key]) {
          dirty.add(key);
          changed = true;
        }
      }
      if (changed) {
        if (state.saveStatus !== "saving") state.setSaveStatus("saving");
        schedule();
      }
    });

    // Start from what is actually saved, not from a possibly cached page.
    fetch("/api/admin/site", { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          data?: SiteData;
          error?: string;
        };
        if (cancelled) return;
        if (res.status === 401) {
          store.getState().setIsAdmin(false);
          return;
        }
        if (!res.ok || !json.ok || !json.data) {
          throw new Error(json.error || "Could not load the saved data.");
        }
        store.getState().hydrateSiteData(json.data);
        store.getState().setSaveStatus("idle");
        ready = true;
      })
      .catch((err: unknown) => {
        fail(
          `${err instanceof Error ? err.message : "Could not reach the server."} ` +
            "Edits will not be saved until you reload the page."
        );
      });

    const warnOnLeave = (event: BeforeUnloadEvent) => {
      if (dirty.size > 0 || inFlight) event.preventDefault();
    };
    window.addEventListener("beforeunload", warnOnLeave);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      unsubscribe();
      window.removeEventListener("beforeunload", warnOnLeave);
    };
  }, [store]);

  return null;
}
