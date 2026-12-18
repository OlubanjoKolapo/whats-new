// Publish a reviewed week: apply removals/edits to drafts and write them to data/published.
//   npm run publish-week -- --week 2026-12-14 [--changes '<json>' | --changes-file f.json]
//
// changes = {
//   removed: { "netflix-uk": ["movie:123", "tv:456"] },   // titles to drop
//   reasons: { "netflix-uk": { "movie:123": "New line." } }, // edited reason lines
//   skip:    ["hulu-us"]                                   // lists not to publish this week
// }
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { config, DATA, readJson, writeJson, listDir, parseArgs } from './util.js';
import { isValidReason } from './reasons.js';

export function applyChanges(draft, changes = {}) {
  const removed = new Set(changes.removed?.[draft.slug] || []);
  const edits = changes.reasons?.[draft.slug] || {};
  const key = (t) => `${t.type}:${t.id}`;
  const pool = [...draft.top, ...draft.more]
    .filter((t) => !removed.has(key(t)))
    .map((t) => {
      const edited = typeof edits[key(t)] === 'string' ? edits[key(t)].trim().replace(/\s+/g, ' ') : null;
      return edited ? { ...t, reason: edited } : t;
    });
  const { topCount } = config.quality;
  return {
    ...draft,
    top: pool.slice(0, topCount),
    more: pool.slice(topCount),
    removed: [...removed],
  };
}

export function publishWeek(week, changes = {}) {
  const dir = path.join(DATA, 'drafts', week);
  const files = listDir(dir).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
  if (!files.length) throw new Error(`No drafts for week ${week}`);
  const skip = new Set(changes.skip || []);
  const published = [];
  const warnings = [];
  for (const file of files) {
    const draft = readJson(path.join(dir, file));
    if (skip.has(draft.slug)) continue;
    const list = applyChanges(draft, changes);
    if (!list.top.length) continue; // nothing worth watching: no page this week
    for (const t of list.top) if (!isValidReason(t.reason)) warnings.push(`${list.slug}: "${t.reason}" (${t.title}) breaks the reason rules`);
    const now = new Date().toISOString();
    list.publishedAt = now;
    list.dataFetchedAt = draft.generatedAt;
    writeJson(path.join(DATA, 'published', list.slug, `${week}.json`), list);
    published.push(list.slug);
  }
  writeJson(path.join(dir, '_published.json'), { week, publishedAt: new Date().toISOString(), published, changes });
  return { published, warnings };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = parseArgs();
  const latest = readJson(path.join(DATA, 'drafts', 'latest.json'));
  const week = args.week || latest?.week;
  if (!week) {
    console.error('No --week given and no drafts found.');
    process.exit(1);
  }
  let changes = {};
  if (args['changes-file']) changes = JSON.parse(fs.readFileSync(args['changes-file'], 'utf8'));
  else if (args.changes && args.changes !== true) changes = JSON.parse(args.changes);
  const { published, warnings } = publishWeek(week, changes);
  for (const w of warnings) console.warn(`! ${w}`);
  console.log(`Published ${published.length} list(s) for ${week}: ${published.join(', ') || '(none)'}`);
}
