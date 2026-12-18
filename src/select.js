// Quality filter, ranking and the title shape used everywhere downstream.
import { config, slugify } from './util.js';
import { posterUrl } from './tmdb.js';

const genreById = new Map();
for (const g of config.genres) for (const id of g.ids) if (!genreById.has(id)) genreById.set(id, g.name);

export function genreNames(ids = []) {
  const names = [];
  for (const id of ids) {
    const name = genreById.get(id);
    if (name && !names.includes(name)) names.push(name);
  }
  return names;
}

/** TMDB discover/details result → the title object we store and render. */
export function normalize(item) {
  const type = item.media_type || (item.first_air_date !== undefined ? 'tv' : 'movie');
  const title = type === 'tv' ? item.name : item.title;
  const date = type === 'tv' ? item.first_air_date : item.release_date;
  const year = date ? Number(date.slice(0, 4)) : null;
  const genreIds = item.genre_ids || (item.genres || []).map((g) => g.id);
  return {
    id: item.id,
    type,
    title,
    year,
    genres: genreNames(genreIds),
    rating: Math.round((item.vote_average || 0) * 10) / 10,
    votes: item.vote_count || 0,
    overview: (item.overview || '').trim(),
    posterPath: item.poster_path || null,
    poster: posterUrl(item.poster_path, 'w342'),
    slug: slugify(`${title}${year ? ` ${year}` : ''}`),
  };
}

export function passesQuality(t) {
  const q = config.quality;
  if (t.rating < q.minRating) return false;
  if (t.votes < q.minVotes) return false;
  if (q.requirePoster && !t.posterPath) return false;
  if (q.requireOverview && !t.overview) return false;
  return true;
}

/** Bayesian-weighted score: pulls low-vote titles toward the threshold. */
export function score(t) {
  const m = config.quality.rankingPriorVotes;
  const c = config.quality.minRating;
  return (t.votes / (t.votes + m)) * t.rating + (m / (t.votes + m)) * c;
}

export function rank(titles) {
  return [...titles].sort((a, b) => score(b) - score(a) || b.votes - a.votes);
}

/** Candidates → { top, more, considered } */
export function selectTitles(rawItems) {
  const seen = new Set();
  const titles = [];
  for (const item of rawItems) {
    const t = normalize(item);
    const key = `${t.type}:${t.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    titles.push(t);
  }
  const good = rank(titles.filter(passesQuality));
  const { topCount, moreCount } = config.quality;
  return {
    top: good.slice(0, topCount),
    more: good.slice(topCount, topCount + moreCount),
    considered: titles.length,
    qualified: good.length,
  };
}

export function titleLink(t, campaign) {
  const base = config.site.titleUrl
    .replace('{type}', t.type)
    .replace('{id}', String(t.id))
    .replace('{slug}', t.slug);
  const url = new URL(base);
  url.searchParams.set('utm_source', 'whatsnew');
  url.searchParams.set('utm_medium', 'page');
  url.searchParams.set('utm_campaign', campaign);
  return url.toString();
}
