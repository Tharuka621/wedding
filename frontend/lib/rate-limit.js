import 'server-only';
const buckets = new Map();
function clientIp(headers) {
    var _a, _b;
    return ((_b = (_a = headers.get('x-forwarded-for')) === null || _a === void 0 ? void 0 : _a.split(',')[0]) === null || _b === void 0 ? void 0 : _b.trim()) || headers.get('x-real-ip') || 'unknown';
}
/** Process-local limiter for local/dev. TODO: replace with Cloudflare or Upstash for multi-instance deploys. */
export function allowRateLimit(headers, scope, limit, windowMs = 60000) {
    const now = Date.now();
    if (buckets.size > 5000) {
        for (const [key, bucket] of buckets)
            if (bucket.resetAt <= now)
                buckets.delete(key);
    }
    const key = `${scope}:${clientIp(headers)}`;
    const bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return true;
    }
    if (bucket.count >= limit)
        return false;
    bucket.count += 1;
    return true;
}
export function rateLimitedResponse() {
    return Response.json({ error: 'Too many requests. Please try again shortly.' }, { status: 429 });
}
