import "server-only";
import { headers } from "next/headers";

/**
 * Simple in-memory fixed-window rate limiter.
 * Fine for one Node process (local dev, or a single VPS process).
 * If you later run several processes, move this to Redis or Postgres.
 */
type Bucket = { count: number; resetAt: number };
const globalStore = globalThis as unknown as { __hubiRate?: Map<string, Bucket> };
const store = (globalStore.__hubiRate ??= new Map());

export function rateLimit(key: string, limit: number, windowMs: number): { ok: boolean; retryAfterSec: number } {
  const now = Date.now();
  let b = store.get(key);
  if (!b || b.resetAt <= now) {
    b = { count: 0, resetAt: now + windowMs };
    store.set(key, b);
  }
  b.count++;

  // Occasional cleanup so the map doesn't grow forever.
  if (store.size > 10_000) {
    for (const [k, v] of store) if (v.resetAt <= now) store.delete(k);
  }

  return { ok: b.count <= limit, retryAfterSec: Math.ceil((b.resetAt - now) / 1000) };
}

/** Client IP. Behind nginx later, make sure it sets X-Forwarded-For / X-Real-IP. */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "local";
}
