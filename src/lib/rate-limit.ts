/**
 * Simple in-memory sliding-window rate limiter.
 * Suitable for a single-instance deployment / local dev.
 * For multi-instance production, swap the store for Redis.
 */

type Bucket = { timestamps: number[] };
const store = new Map<string, Bucket>();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterMs: number;
}

/**
 * @param key      unique key (e.g. `ai:${userId}`)
 * @param limit    max requests allowed in the window
 * @param windowMs window size in milliseconds
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  const bucket = store.get(key) ?? { timestamps: [] };

  // Drop timestamps outside the window.
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0];
    const retryAfterMs = windowMs - (now - oldest);
    store.set(key, bucket);
    return { ok: false, remaining: 0, retryAfterMs };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
  return {
    ok: true,
    remaining: limit - bucket.timestamps.length,
    retryAfterMs: 0,
  };
}

// Preset limiters used across the app.
export const limits = {
  /** AI generation/grading: 20 requests/min per user. */
  ai: (userId: string) => rateLimit(`ai:${userId}`, 20, 60_000),
  /** Code execution: 30 runs/min per user. */
  code: (userId: string) => rateLimit(`code:${userId}`, 30, 60_000),
  /** Tutor chat: 30 messages/min per user. */
  tutor: (userId: string) => rateLimit(`tutor:${userId}`, 30, 60_000),
};

/** Periodic cleanup to prevent unbounded growth. */
if (typeof setInterval !== "undefined") {
  const CLEANUP_MS = 5 * 60_000;
  setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of store.entries()) {
      bucket.timestamps = bucket.timestamps.filter((t) => now - t < 60_000);
      if (bucket.timestamps.length === 0) store.delete(key);
    }
  }, CLEANUP_MS).unref?.();
}
