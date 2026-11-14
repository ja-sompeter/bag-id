/**
 * shortcut: per-instance memory limiter, resets on deploy/restart.
 * Upgrade to Upstash/Redis if activation abuse becomes real.
 */
const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (buckets.get(key) ?? []).filter((stamp) => now - stamp < windowMs);

  if (recent.length >= limit) {
    buckets.set(key, recent);
    return false;
  }

  recent.push(now);
  buckets.set(key, recent);

  if (buckets.size > 5000) {
    for (const [bucketKey, stamps] of buckets) {
      if (!stamps.some((stamp) => now - stamp < windowMs)) buckets.delete(bucketKey);
    }
  }

  return true;
}
