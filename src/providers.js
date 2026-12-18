// List the streaming providers TMDB knows for a region, most prominent first.
//   npm run providers -- GB
import { tmdb } from './tmdb.js';

const region = (process.argv[2] || 'US').toUpperCase();
const all = new Map();
for (const type of ['movie', 'tv']) {
  const res = await tmdb(`/watch/providers/${type}`, { watch_region: region, language: 'en-US' });
  for (const p of res.results || []) {
    const prio = p.display_priorities?.[region] ?? p.display_priority ?? 999;
    const prev = all.get(p.provider_id);
    if (!prev || prio < prev.prio) all.set(p.provider_id, { id: p.provider_id, name: p.provider_name, prio });
  }
}
const rows = [...all.values()].sort((a, b) => a.prio - b.prio);
console.log(`Providers in ${region} (id, name), by TMDB display priority:\n`);
for (const r of rows.slice(0, 60)) console.log(`${String(r.id).padStart(5)}  ${r.name}`);
if (rows.length > 60) console.log(`… and ${rows.length - 60} more`);
console.log(`\nAdd one to whatsnew.config.js → regions → { code: '${region}' } → providers.`);
