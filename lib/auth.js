// HTTP Basic auth for the private review area (Cloudflare Pages Functions).
// Set REVIEW_USER and REVIEW_PASSWORD in the Pages project's environment variables.
// For stronger protection, put /new/review* and /new/api* behind Cloudflare Access too.

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export function requireAuth({ request, env, next }) {
  const user = env.REVIEW_USER || 'review';
  const pass = env.REVIEW_PASSWORD;
  if (!pass) return new Response('Review area is not configured (set REVIEW_PASSWORD).', { status: 503 });
  const header = request.headers.get('authorization') || '';
  const [scheme, encoded] = header.split(' ');
  if (scheme === 'Basic' && encoded) {
    const [u, ...rest] = atob(encoded).split(':');
    if (timingSafeEqual(u, user) && timingSafeEqual(rest.join(':'), pass)) {
      return next().then((res) => {
        const r = new Response(res.body, res);
        r.headers.set('Cache-Control', 'no-store');
        r.headers.set('X-Robots-Tag', 'noindex, nofollow');
        return r;
      });
    }
  }
  return new Response('Authentication required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="movietonight review", charset="UTF-8"', 'Cache-Control': 'no-store' },
  });
}
