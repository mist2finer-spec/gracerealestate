import "server-only";

/**
 * Small in-memory sliding-window rate limiter.
 *
 * It lives in the server process, so on serverless hosts each warm instance
 * keeps its own counters — good enough to stop form spam and password
 * guessing from a single client, not a substitute for a WAF.
 */
const globalForLimits = globalThis as unknown as {
  __gcRateLimits?: Map<string, number[]>;
};
const hits = (globalForLimits.__gcRateLimits ??= new Map<string, number[]>());

export interface RateLimitResult {
  ok: boolean;
  /** Seconds until the caller may try again (0 when ok). */
  retryAfter: number;
}

export function rateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);

  if (recent.length >= limit) {
    hits.set(key, recent);
    return { ok: false, retryAfter: Math.ceil((recent[0] + windowMs - now) / 1000) };
  }

  recent.push(now);
  hits.set(key, recent);

  // Opportunistic cleanup so the map can't grow without bound.
  if (hits.size > 5000) {
    for (const [k, times] of hits) {
      if (times.every((t) => now - t >= windowMs)) hits.delete(k);
    }
  }
  return { ok: true, retryAfter: 0 };
}

export function clearRateLimit(key: string) {
  hits.delete(key);
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}
