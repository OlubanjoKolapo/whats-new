// POST /new/api/publish → starts the "Publish week" GitHub Actions workflow,
// which applies the review changes, rebuilds the site and deploys it.
//
// Env (Pages project → Settings → Variables and secrets):
//   GITHUB_TOKEN  fine-grained token with "Actions: read and write" on the repo
//   GITHUB_REPO   e.g. "your-org/whats-new"
//   GITHUB_REF    branch to run on (default "main")

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(request.url).host) {
    return json({ error: 'Cross-origin request refused' }, 403);
  }
  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  const { week, changes } = payload || {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week || '')) return json({ error: 'Invalid week' }, 400);
  const changesJson = JSON.stringify(changes || {});
  if (changesJson.length > 60000) return json({ error: 'Too many changes in one publish' }, 413);
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return json({ error: 'GITHUB_TOKEN / GITHUB_REPO not configured' }, 503);

  const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/actions/workflows/publish.yml/dispatches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: 'application/vnd.github+json',
      'user-agent': 'whatsnew-review',
      'x-github-api-version': '2022-11-28',
    },
    body: JSON.stringify({ ref: env.GITHUB_REF || 'main', inputs: { week, changes: changesJson } }),
  });
  if (!res.ok) return json({ error: `GitHub returned ${res.status}: ${(await res.text()).slice(0, 200)}` }, 502);
  return json({ message: 'Publishing. The pages go live in about 3 minutes. Reload this page then to download the final carousels.' });
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
