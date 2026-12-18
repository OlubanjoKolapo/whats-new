// Routes movietonight.ai/new* to the "whats-new" Cloudflare Pages project, so the
// pages live inside the main site without touching its code or build.
// Deploy: cd worker && npx wrangler deploy   (see README → Deploy)
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const target = new URL(url.pathname + url.search, env.PAGES_ORIGIN); // e.g. https://whats-new.pages.dev
    const res = await fetch(new Request(target, request), { redirect: 'manual' });
    // Keep redirects on the public domain.
    const location = res.headers.get('location');
    if (location) {
      const r = new Response(res.body, res);
      r.headers.set('location', location.replace(env.PAGES_ORIGIN, url.origin));
      return r;
    }
    return res;
  },
};
