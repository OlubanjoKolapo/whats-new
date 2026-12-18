// Minimal TMDB v3 client with retry/backoff and a simple concurrency cap.
// Auth: TMDB_READ_TOKEN (v4 "API Read Access Token", preferred) or TMDB_API_KEY (v3 key).

const BASE = 'https://api.themoviedb.org/3';
export const IMAGE_BASE = 'https://image.tmdb.org/t/p';

const MAX_IN_FLIGHT = 20; // TMDB's soft limit is ~40 req/s
let inFlight = 0;
const queue = [];

function acquire() {
  if (inFlight < MAX_IN_FLIGHT) {
    inFlight++;
    return Promise.resolve();
  }
  return new Promise((resolve) => queue.push(resolve));
}
function release() {
  const next = queue.shift();
  if (next) next();
  else inFlight--;
}

export function hasCredentials() {
  return Boolean(process.env.TMDB_READ_TOKEN || process.env.TMDB_API_KEY);
}

export async function tmdb(pathname, params = {}) {
  if (!hasCredentials()) {
    throw new Error('Set TMDB_READ_TOKEN or TMDB_API_KEY (see README → Setup).');
  }
  const url = new URL(BASE + pathname);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const headers = { accept: 'application/json' };
  if (process.env.TMDB_READ_TOKEN) headers.authorization = `Bearer ${process.env.TMDB_READ_TOKEN}`;
  else url.searchParams.set('api_key', process.env.TMDB_API_KEY);

  for (let attempt = 0; ; attempt++) {
    await acquire();
    let res;
    try {
      res = await fetch(url, { headers });
    } catch (err) {
      release();
      if (attempt < 4) {
        await sleep(500 * 2 ** attempt);
        continue;
      }
      throw err;
    }
    release();
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      const retryAfter = Number(res.headers.get('retry-after')) || 0;
      await sleep(Math.max(retryAfter * 1000, 500 * 2 ** attempt));
      continue;
    }
    const body = await res.text().catch(() => '');
    throw new Error(`TMDB ${res.status} for ${pathname}: ${body.slice(0, 200)}`);
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/** Every page of a /discover query (TMDB caps at 500 pages / 10,000 results). */
export async function discoverAll(type, params) {
  const first = await tmdb(`/discover/${type}`, { ...params, page: 1 });
  const totalPages = Math.min(first.total_pages || 1, 500);
  const pages = [first];
  const rest = [];
  for (let p = 2; p <= totalPages; p++) rest.push(p);
  const fetched = await Promise.all(rest.map((page) => tmdb(`/discover/${type}`, { ...params, page })));
  pages.push(...fetched);
  const truncated = (first.total_results || 0) > 10000;
  return { results: pages.flatMap((p) => p.results || []), totalResults: first.total_results || 0, truncated };
}

export function posterUrl(posterPath, size = 'w342') {
  return posterPath ? `${IMAGE_BASE}/${size}${posterPath}` : null;
}
