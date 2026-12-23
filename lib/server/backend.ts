import "server-only";

export const backendUrl = () => process.env.BACKEND_URL?.replace(/\/$/, "") || null;

export function clientIp(request: Request): string {
  return (
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/** Headers that let the backend trust the forwarded visitor address. */
export function proxyHeaders(request: Request): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "X-Proxy-Secret": process.env.PROXY_SHARED_SECRET || "",
    "X-Client-Ip": clientIp(request),
  };
}

const buckets = new Map<string, { count: number; reset: number }>();

/** Best-effort per-instance limiter. The backend enforces the authoritative limit. */
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset <= now) buckets.delete(k);
  const bucket = buckets.get(key);
  if (!bucket || bucket.reset <= now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  return ++bucket.count <= limit;
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}
