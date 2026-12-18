// Full-catalogue snapshots per region × service, and the weekly diff.
import path from 'node:path';
import fs from 'node:fs';
import { config, DATA, readJson, writeJson, listDir, daysAgo } from './util.js';
import { tmdb, discoverAll } from './tmdb.js';

const TYPES = ['movie', 'tv'];
const DATE_FIELD = { movie: 'primary_release_date', tv: 'first_air_date' };

function baseParams(region, provider) {
  return {
    watch_region: region.code,
    with_watch_providers: provider.id,
    with_watch_monetization_types: config.detection.monetization,
    language: 'en-US',
    include_adult: false,
    sort_by: 'popularity.desc',
  };
}

/**
 * Every title currently on `provider` in `region`. Queries over TMDB's 10,000
 * result cap are split by release year until each slice fits.
 */
async function fetchType(type, region, provider) {
  const params = baseParams(region, provider);
  const items = new Map();
  const field = DATE_FIELD[type];
  const thisYear = new Date().getUTCFullYear() + 1;

  async function slice(fromYear, toYear) {
    const p = { ...params };
    if (fromYear !== null) {
      p[`${field}.gte`] = `${fromYear}-01-01`;
      p[`${field}.lte`] = `${toYear}-12-31`;
    }
    const probe = await tmdb(`/discover/${type}`, { ...p, page: 1 });
    if ((probe.total_results || 0) > 10000) {
      const lo = fromYear ?? 1870;
      const hi = toYear ?? thisYear;
      if (hi > lo) {
        const mid = Math.floor((lo + hi) / 2);
        await slice(lo, mid);
        await slice(mid + 1, hi);
        return;
      }
    }
    const { results } = await discoverAll(type, p);
    for (const r of results) items.set(r.id, r);
  }

  await slice(null, null);
  return items;
}

export async function fetchCatalogue(region, provider) {
  const out = {};
  for (const type of TYPES) out[type] = await fetchType(type, region, provider);
  return out;
}

/** Titles released in the last N days — the fallback when there's no snapshot yet. */
export function recentFromCatalogue(catalogue) {
  const since = daysAgo(config.detection.firstRunReleaseWindowDays);
  const today = daysAgo(0);
  const items = [];
  for (const type of TYPES) {
    for (const item of catalogue[type].values()) {
      const date = type === 'tv' ? item.first_air_date : item.release_date;
      if (date && date >= since && date <= today) items.push({ ...item, media_type: type });
    }
  }
  return items;
}

// ── Snapshots ────────────────────────────────────────────────────────────────
// data/snapshots/<REGION>/<providerId>/<week>.json → { movie: [ids], tv: [ids] }

function snapshotDir(region, provider) {
  return path.join(DATA, 'snapshots', region.code, String(provider.id));
}

/** The most recent snapshot strictly before `week`, or null. */
export function loadPreviousSnapshot(region, provider, week) {
  const dir = snapshotDir(region, provider);
  const weeks = listDir(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.slice(0, -5))
    .filter((w) => w < week)
    .sort();
  const last = weeks.at(-1);
  if (!last) return null;
  return { week: last, ...readJson(path.join(dir, `${last}.json`)) };
}

export function saveSnapshot(region, provider, week, catalogue) {
  const dir = snapshotDir(region, provider);
  writeJson(path.join(dir, `${week}.json`), {
    movie: [...catalogue.movie.keys()].sort((a, b) => a - b),
    tv: [...catalogue.tv.keys()].sort((a, b) => a - b),
  });
  // Prune old snapshots (TMDB terms: don't cache data for more than 6 months).
  const keep = config.detection.keepSnapshotWeeks;
  const files = listDir(dir).filter((f) => f.endsWith('.json')).sort();
  for (const f of files.slice(0, Math.max(0, files.length - keep))) fs.unlinkSync(path.join(dir, f));
}

/**
 * Titles in `catalogue` that weren't in `previous`.
 * Returns { items, warning } — warning is set when the catalogue size swung
 * so much that the fetch was probably incomplete.
 */
export function diffCatalogue(previous, catalogue) {
  const items = [];
  const warnings = [];
  for (const type of TYPES) {
    const before = new Set(previous[type] || []);
    const now = catalogue[type];
    if (before.size === 0 && now.size > 0) {
      warnings.push(`${type === 'movie' ? 'Movie' : 'TV'} catalogue was empty last week. Diff skipped for ${type}.`);
      continue;
    }
    if (before.size > 0) {
      const swing = Math.abs(now.size - before.size) / before.size;
      if (swing > config.detection.maxCatalogueSwing) {
        warnings.push(
          `${type === 'movie' ? 'Movie' : 'TV'} catalogue changed from ${before.size} to ${now.size} titles ` +
            `(${Math.round(swing * 100)}%). Diff skipped: the fetch may be incomplete.`,
        );
        continue;
      }
    }
    for (const [id, item] of now) {
      if (!before.has(id)) items.push({ ...item, media_type: type });
    }
  }
  return { items, warning: warnings.join(' ') || null };
}
