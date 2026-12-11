const g = globalThis as typeof globalThis & {
  __tdRateMap?: Map<string, number[]>;
};
const rateMap = g.__tdRateMap ?? new Map<string, number[]>();
g.__tdRateMap = rateMap;

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (rateMap.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    rateMap.set(key, hits);
    return false;
  }
  hits.push(now);
  rateMap.set(key, hits);

  if (rateMap.size > 5000) {
    for (const [k, times] of rateMap) {
      if (times.every((t) => now - t >= windowMs)) rateMap.delete(k);
    }
  }
  return true;
}

export function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}