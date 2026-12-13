/**
 * tma-game-starter
 * Copyright (c) 2026 Çağatay Lüleci (cagatyllc)
 * Licensed under the MIT License. See LICENSE in the project root.
 *
 * Token bucket per key. Enough to stop a script from hammering the
 * score endpoint; put a real limiter in front for anything bigger.
 */

export function createRateLimiter(
  { capacity = 20, refillPerSecond = 2 }: { capacity?: number; refillPerSecond?: number } = {},
  now: () => number = Date.now,
) {
  const buckets = new Map<string, { tokens: number; at: number }>();
  return (key: string): boolean => {
    const t = now();
    const b = buckets.get(key) ?? { tokens: capacity, at: t };
    b.tokens = Math.min(capacity, b.tokens + ((t - b.at) / 1000) * refillPerSecond);
    b.at = t;
    buckets.set(key, b);
    if (b.tokens < 1) return false;
    b.tokens -= 1;
    if (buckets.size > 50_000) buckets.clear();
    return true;
  };
}
