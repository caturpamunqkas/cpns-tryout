/**
 * Rate limiter in-memory per kunci (mis. IP atau email).
 * Sliding window sederhana: simpan timestamp percobaan, hitung dalam jendela.
 * Cukup untuk single-instance (systemd, 1 proses Next.js) di LAN.
 */

interface Bucket {
  hits: number[]; // timestamp ms
}

const buckets = new Map<string, Bucket>();

// Bersihkan bucket mati setiap 10 menit agar memori tidak tumbuh
let lastSweep = 0;
function sweep(now: number, windowMs: number) {
  if (now - lastSweep < 10 * 60 * 1000) return;
  lastSweep = now;
  for (const [k, b] of buckets) {
    b.hits = b.hits.filter((t) => now - t < windowMs);
    if (b.hits.length === 0) buckets.delete(k);
  }
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/** Cek & catat satu percobaan. `max` percobaan dalam `windowMs`. */
export function rateLimit(key: string, max: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  sweep(now, windowMs);
  const b = buckets.get(key) ?? { hits: [] };
  b.hits = b.hits.filter((t) => now - t < windowMs);

  if (b.hits.length >= max) {
    const oldest = b.hits[0]!;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, b);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  b.hits.push(now);
  buckets.set(key, b);
  return { allowed: true, remaining: max - b.hits.length, retryAfterSec: 0 };
}

/** Reset bucket (mis. setelah login sukses). */
export function rateLimitReset(key: string) {
  buckets.delete(key);
}
