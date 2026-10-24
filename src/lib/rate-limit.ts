// src/lib/rate-limit.ts
// Minimal in-memory fixed-window limiter for brute-force protection on auth
// endpoints. Single-server/Hobby deployment: no Redis needed; a process
// restart resetting the counters is an acceptable trade-off for this tier.

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

const CLEANUP_THRESHOLD = 10_000;

function sweepExpired(now: number) {
  if (buckets.size < CLEANUP_THRESHOLD) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

export interface RateLimitResult {
  ok: boolean;
  retryAfterSeconds: number;
}

/**
 * Allow up to `limit` hits per `windowMs` for a given key.
 * Call BEFORE doing any expensive/side-effecting work.
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweepExpired(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, retryAfterSeconds: 0 };
  }

  bucket.count++;
  if (bucket.count > limit) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

/**
 * Read a bucket without touching its count. A login must be able to ask "am I
 * blocked?" before it knows whether this attempt is a failure, and only failures
 * may spend the budget.
 */
export function peekRateLimit(key: string, limit: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) return { ok: true, retryAfterSeconds: 0 };
  if (bucket.count >= limit) {
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { ok: true, retryAfterSeconds: 0 };
}

/** Spend one failure from a bucket. Called only after a wrong password. */
export function recordRateLimitFailure(key: string, windowMs: number): void {
  const now = Date.now();
  sweepExpired(now);

  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  bucket.count++;
}

/** Drop a bucket, e.g. the failed attempts against an account that just signed in. */
export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

/** Best-effort client identity: the first IP behind proxies + a fallback. */
export function clientKey(request: { headers: { get(name: string): string | null } }): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
  return ip;
}
