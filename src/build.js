// Build the static site into dist/new/ from data/published (public) and data/drafts (review).
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import { config, ROOT, DATA, DIST, readJson, writeFile, listDir, parseArgs } from './util.js';
import { servicePage, indexPage, sitemap, abs, latestPath, weekPath } from './render/html.js';
import { reviewPage } from './render/review.js';
import { renderListImages } from './render/carousel.js';

const args = parseArgs();
const base = config.site.basePath; // "/new"
const OUT = path.join(DIST, base.replace(/^\//, ''));
const out = (p) => path.join(DIST, p.replace(/^\//, ''), p.endsWith('/') ? 'index.html' : '');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

// ── Static assets ────────────────────────────────────────────────────────────
const fontDir = path.join(ROOT, 'node_modules/@fontsource/inter/files');
fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true });
fs.copyFileSync(path.join(fontDir, 'inter-latin-800-normal.woff2'), path.join(OUT, 'assets/inter-800.woff2'));
fs.copyFileSync(path.join(fontDir, 'inter-latin-500-normal.woff2'), path.join(OUT, 'assets/inter-500.woff2'));
fs.copyFileSync(path.join(ROOT, 'assets/tmdb-logo.svg'), path.join(OUT, 'assets/tmdb-logo.svg'));

// ── Published lists ──────────────────────────────────────────────────────────
const pubRoot = path.join(DATA, 'published');
const bySlug = new Map();
for (const slug of listDir(pubRoot)) {
  const weeks = listDir(path.join(pubRoot, slug))
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .map((f) => f.slice(0, 10))
    .sort()
    .reverse();
  if (weeks.length) bySlug.set(slug, weeks);
}
const newestWeek = [...bySlug.values()].map((w) => w[0]).sort().at(-1) ?? null;

const sitemapEntries = [];
const latestLists = [];
let pages = 0;

async function copyOg(list, { slides }) {
  const imgs = await renderListImages(list, { slides });
  const ogPath = `${base}/img/${list.slug}-${list.week}-${imgs.key}.png`;
  fs.mkdirSync(path.join(OUT, 'img'), { recursive: true });
  fs.copyFileSync(imgs.og, out(ogPath));
  return { imgs, ogPath };
}

for (const [slug, weeks] of bySlug) {
  for (const [i, week] of weeks.entries()) {
    const list = readJson(path.join(pubRoot, slug, `${week}.json`));
    const isNewest = i === 0;
    const { ogPath } = await copyOg(list, { slides: false });
    list.ogImagePath = ogPath;
    const archive = { weeks, isCurrent: isNewest };
    writeFile(out(weekPath(slug, week)), servicePage(list, { isLatest: false, archive, ogImagePath: ogPath }));
    // The current week's dated page canonicalises to the latest URL, so only list it once it's archived.
    if (!isNewest) sitemapEntries.push({ loc: abs(weekPath(slug, week)), lastmod: list.publishedAt.slice(0, 10), changefreq: 'yearly' });
    pages++;
    if (isNewest) {
      writeFile(out(latestPath(slug)), servicePage(list, { isLatest: true, archive, ogImagePath: ogPath }));
      sitemapEntries.push({ loc: abs(latestPath(slug)), lastmod: list.publishedAt.slice(0, 10), changefreq: 'weekly' });
      pages++;
      if (week === newestWeek) latestLists.push(list);
    }
  }
}

// Order the index like the config (region, then service).
const order = new Map();
config.regions.forEach((r, ri) => r.providers.forEach((p, pi) => order.set(`${p.slug}-${r.slug}`, ri * 100 + pi)));
latestLists.sort((a, b) => (order.get(a.slug) ?? 1e9) - (order.get(b.slug) ?? 1e9));

writeFile(out(`${base}/`), indexPage(latestLists, newestWeek));
sitemapEntries.unshift({ loc: abs(`${base}/`), lastmod: (latestLists[0]?.publishedAt ?? new Date().toISOString()).slice(0, 10), changefreq: 'weekly' });
writeFile(path.join(OUT, 'sitemap.xml'), sitemap(sitemapEntries));

// ── Review page (private) ────────────────────────────────────────────────────
const latestDraft = args.week || readJson(path.join(DATA, 'drafts', 'latest.json'))?.week;
if (latestDraft) {
  const draftDir = path.join(DATA, 'drafts', latestDraft);
  const status = readJson(path.join(draftDir, '_published.json'));
  const drafts = listDir(draftDir)
    .filter((f) => f.endsWith('.json') && !f.startsWith('_'))
    .map((f) => readJson(path.join(draftDir, f)))
    .sort((a, b) => (order.get(a.slug) ?? 1e9) - (order.get(b.slug) ?? 1e9));

  const assets = new Map();
  for (const d of drafts) {
    // Once published, the carousel reflects the published list (after removals).
    const publishedFile = path.join(pubRoot, d.slug, `${latestDraft}.json`);
    const isPublished = status?.published?.includes(d.slug) && fs.existsSync(publishedFile);
    const list = isPublished ? readJson(publishedFile) : d;
    if (!list.top.length) continue;
    const { imgs } = await copyOg(list, { slides: true });
    const dir = `${base}/review/carousel/${latestDraft}/${d.slug}`;
    const zip = new JSZip();
    const slidePaths = [];
    for (const s of imgs.slides) {
      const dest = `${dir}/${s.name}`;
      fs.mkdirSync(path.dirname(out(dest)), { recursive: true });
      fs.copyFileSync(s.file, out(dest));
      zip.file(s.name, fs.readFileSync(s.file));
      slidePaths.push(dest);
    }
    zip.file('caption.txt', caption(list));
    const zipPath = `${dir}/${d.slug}-${latestDraft}.zip`;
    fs.writeFileSync(out(zipPath), await zip.generateAsync({ type: 'nodebuffer', compression: 'STORE' }));
    assets.set(d.slug, {
      slides: slidePaths,
      zip: zipPath,
      label: isPublished ? 'Published version (removals applied).' : 'Draft version. The carousel is rebuilt after you publish.',
    });
  }
  writeFile(out(`${base}/review/`), reviewPage({ week: latestDraft, drafts, status, assetsFor: (slug) => assets.get(slug) }));
}

// Cloudflare Pages headers: keep the review area out of search and caches.
writeFile(
  path.join(DIST, '_headers'),
  `${base}/review/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
${base}/assets/*
  Cache-Control: public, max-age=31536000, immutable
${base}/img/*
  Cache-Control: public, max-age=31536000, immutable
`,
);

console.log(`Built ${pages} page(s), index, sitemap${latestDraft ? ` and review for ${latestDraft}` : ''} → ${path.relative(ROOT, OUT)}`);

function caption(list) {
  const lines = list.top.map((t, i) => `${i + 1}. ${t.title} (${t.year}): ${t.reason}`);
  return [
    `New on ${list.service.name} ${list.region.name} this week: worth watching`,
    '',
    ...lines,
    '',
    "Not sure which one? Tell MovieTonight 3 movies you love and get tonight's pick.",
    `${config.site.displayUrl}${latestPath(list.slug)}`,
    '',
    'Images and ratings: TMDB. Streaming data: JustWatch. This product uses the TMDB API but is not endorsed or certified by TMDB.',
    '',
  ].join('\n');
}
