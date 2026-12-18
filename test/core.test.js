import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleReason, isValidReason, wordCount } from '../src/reasons.js';
import { selectTitles, normalize, titleLink, score } from '../src/select.js';
import { diffCatalogue } from '../src/catalogue.js';
import { applyChanges } from '../src/publish.js';
import { weekId } from '../src/util.js';

test('weekId returns the Monday of the week (UTC)', () => {
  assert.equal(weekId(new Date('2026-12-18T10:00:00Z')), '2026-12-14'); // Friday
  assert.equal(weekId(new Date('2026-12-14T00:00:00Z')), '2026-12-14'); // Monday
  assert.equal(weekId(new Date('2026-12-20T23:00:00Z')), '2026-12-14'); // Sunday
});

test('ruleReason keeps under 15 words, cuts at a clause, ends cleanly', () => {
  const r = ruleReason(
    'When a retired detective is pulled back into a decades-old case, he must confront the people he failed and the town that never forgave him. Later things happen.',
  );
  assert.ok(wordCount(r) <= 14, r);
  assert.ok(r.endsWith('.'));
  assert.ok(!/\b(the|and|of|a)\.$/i.test(r), r);
});

test('ruleReason strips hype words', () => {
  const r = ruleReason('A stunning and gripping story of two sisters running a bakery in Lagos.');
  assert.ok(!/stunning|gripping/i.test(r), r);
  assert.ok(isValidReason(r), r);
});

test('isValidReason rejects long or hype lines', () => {
  assert.equal(isValidReason('An epic ride.'), false);
  assert.equal(isValidReason('one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'), false);
  assert.equal(isValidReason('A quiet drama about a family farm in drought.'), true);
});

const item = (id, rating, votes, extra = {}) => ({
  id,
  title: `Film ${id}`,
  release_date: '2026-11-01',
  vote_average: rating,
  vote_count: votes,
  overview: 'A story.',
  poster_path: '/p.jpg',
  genre_ids: [18],
  media_type: 'movie',
  ...extra,
});

test('quality filter and ranking', () => {
  const { top, more, qualified } = selectTitles([
    item(1, 6.9, 5000), // below rating
    item(2, 9.5, 20), // too few votes
    item(3, 7.2, 60),
    item(4, 8.4, 20000),
    item(5, 9.1, 51),
    item(6, 7.5, 900, { poster_path: null }), // no poster
  ]);
  assert.equal(qualified, 3);
  assert.deepEqual(top.map((t) => t.id), [4, 5, 3]);
  assert.equal(more.length, 0);
  assert.ok(score(top[0]) > score(top[1]));
});

test('normalize maps TV genres to display names', () => {
  const t = normalize({ id: 9, name: 'Show', first_air_date: '2025-01-01', genre_ids: [10759, 10765], vote_average: 8, vote_count: 100, media_type: 'tv' });
  assert.equal(t.type, 'tv');
  assert.deepEqual(t.genres, ['Action', 'Sci-fi']);
  assert.equal(t.year, 2025);
});

test('titleLink adds UTM tags', () => {
  const link = titleLink({ id: 550, type: 'movie', slug: 'fight-club-1999' }, 'netflix-uk');
  const u = new URL(link);
  assert.equal(u.searchParams.get('utm_source'), 'whatsnew');
  assert.equal(u.searchParams.get('utm_medium'), 'page');
  assert.equal(u.searchParams.get('utm_campaign'), 'netflix-uk');
});

test('diffCatalogue finds additions and guards against bad fetches', () => {
  const prev = { movie: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], tv: [100] };
  const now = { movie: new Map([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((id) => [id, { id }])), tv: new Map([[100, { id: 100 }], [101, { id: 101 }]]) };
  const { items, warning } = diffCatalogue(prev, now);
  // movies: +1 (10%) → ok; tv: 1 → 2 is a 100% swing → skipped with warning
  assert.deepEqual(items.map((i) => i.id), [11]);
  assert.match(warning, /TV catalogue/);
});

test('applyChanges removes titles, promotes from "more", applies edits', () => {
  const t = (id) => ({ id, type: 'movie', title: `T${id}`, reason: 'Old line here for testing.' });
  const draft = { slug: 'netflix-uk', top: [1, 2, 3, 4, 5].map(t), more: [6, 7].map(t) };
  const out = applyChanges(draft, { removed: { 'netflix-uk': ['movie:2'] }, reasons: { 'netflix-uk': { 'movie:3': '  A new   line. ' } } });
  assert.deepEqual(out.top.map((x) => x.id), [1, 3, 4, 5, 6]);
  assert.deepEqual(out.more.map((x) => x.id), [7]);
  assert.equal(out.top[1].reason, 'A new line.');
});
