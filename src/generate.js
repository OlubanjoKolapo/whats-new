// Weekly run: snapshot every catalogue, find what's new, build draft lists.
//   npm run generate                      all regions × services
//   npm run generate -- --only netflix-uk one service
//   npm run generate -- --week 2026-12-14 override the week id
import path from 'node:path';
import { config, DATA, writeJson, readJson, listDir, listTargets, weekId, parseArgs } from './util.js';
import { tmdb, hasCredentials } from './tmdb.js';
import { fetchCatalogue, loadPreviousSnapshot, saveSnapshot, diffCatalogue, recentFromCatalogue } from './catalogue.js';
import { selectTitles, normalize, titleLink } from './select.js';
import { addReasons } from './reasons.js';

const args = parseArgs();
const week = args.week || weekId();
const only = args.only ? String(args.only).split(',') : null;

if (!hasCredentials()) {
  console.error('Missing TMDB credentials. Put TMDB_READ_TOKEN=... in .env (see README → Setup).');
  process.exit(1);
}

async function checkProviders() {
  for (const region of config.regions) {
    const known = new Map();
    for (const type of ['movie', 'tv']) {
      const res = await tmdb(`/watch/providers/${type}`, { watch_region: region.code, language: 'en-US' });
      for (const p of res.results || []) known.set(p.provider_id, p);
    }
    for (const p of region.providers) {
      const hit = known.get(p.id);
      if (!hit) console.warn(`! ${region.code}: provider ${p.id} (${p.name}) isn't listed by TMDB for this region. Run: npm run providers -- ${region.code}`);
      else p.logoPath = hit.logo_path;
    }
  }
}

async function runTarget({ region, provider, slug }) {
  const started = Date.now();
  const catalogue = await fetchCatalogue(region, provider);
  const previous = loadPreviousSnapshot(region, provider, week);
  let mode;
  let candidates;
  let warning = null;
  if (previous) {
    mode = 'diff';
    const diff = diffCatalogue(previous, catalogue);
    candidates = diff.items;
    warning = diff.warning;
  } else {
    mode = 'first-run';
    candidates = recentFromCatalogue(catalogue);
  }
  saveSnapshot(region, provider, week, catalogue);

  const { top, more, considered, qualified } = selectTitles(candidates);
  await addReasons([...top, ...more]);
  const campaign = slug;
  for (const t of [...top, ...more]) t.url = titleLink(t, campaign);

  const draft = {
    slug,
    week,
    region: { code: region.code, slug: region.slug, name: region.name },
    service: { id: provider.id, slug: provider.slug, name: provider.name, logoPath: provider.logoPath ?? null },
    mode,
    comparedWith: previous?.week ?? null,
    warning,
    catalogueSize: catalogue.movie.size + catalogue.tv.size,
    considered,
    qualified,
    generatedAt: new Date().toISOString(),
    top,
    more,
  };
  writeJson(path.join(DATA, 'drafts', week, `${slug}.json`), draft);
  const secs = ((Date.now() - started) / 1000).toFixed(0);
  console.log(
    `✓ ${slug.padEnd(24)} ${mode.padEnd(9)} catalogue ${String(draft.catalogueSize).padStart(5)} · new ${String(considered).padStart(4)} · worth watching ${qualified} (${secs}s)` +
      (warning ? `\n  ! ${warning}` : ''),
  );
}

/** TMDB terms: don't keep TMDB data longer than 6 months. Refresh old archive pages. */
async function refreshArchive() {
  const cutoff = Date.now() - config.refreshArchiveAfterDays * 864e5;
  const root = path.join(DATA, 'published');
  let refreshed = 0;
  for (const slug of listDir(root)) {
    for (const file of listDir(path.join(root, slug)).filter((f) => f.endsWith('.json'))) {
      const full = path.join(root, slug, file);
      const list = readJson(full);
      if (new Date(list.dataFetchedAt || list.publishedAt).getTime() > cutoff) continue;
      for (const group of ['top', 'more']) {
        list[group] = await Promise.all(
          list[group].map(async (t) => {
            try {
              const fresh = normalize({ ...(await tmdb(`/${t.type}/${t.id}`, { language: 'en-US' })), media_type: t.type });
              return { ...t, title: fresh.title, year: fresh.year, genres: fresh.genres, rating: fresh.rating, votes: fresh.votes, overview: fresh.overview, posterPath: fresh.posterPath, poster: fresh.poster };
            } catch {
              return t;
            }
          }),
        );
      }
      list.dataFetchedAt = new Date().toISOString();
      writeJson(full, list);
      refreshed++;
    }
  }
  if (refreshed) console.log(`Refreshed TMDB data on ${refreshed} archived list(s).`);
}

const targets = listTargets().filter((t) => !only || only.includes(t.slug));
if (!targets.length) {
  console.error(`No targets match --only ${args.only}. Known: ${listTargets().map((t) => t.slug).join(', ')}`);
  process.exit(1);
}

console.log(`Week ${week}: ${targets.length} list(s)`);
await checkProviders();
const failures = [];
for (const target of targets) {
  try {
    await runTarget(target);
  } catch (err) {
    failures.push(target.slug);
    console.error(`✗ ${target.slug}: ${err.message}`);
  }
}
await refreshArchive();
writeJson(path.join(DATA, 'drafts', 'latest.json'), { week, generatedAt: new Date().toISOString(), failures });
console.log(`Drafts written to data/drafts/${week}/. Review them at /new/review/ before publishing.`);
if (failures.length === targets.length) process.exit(1);
