// Pre-rendered HTML. Every word a crawler needs is in the markup; JavaScript only
// adds the genre filter, the native share sheet and analytics events.
import { config, escapeHtml as e, formatWeek } from '../util.js';
import { posterUrl } from '../tmdb.js';

const { origin, basePath, displayUrl, ctaUrl } = config.site;
export const abs = (p) => origin + p;
export const latestPath = (slug) => `${basePath}/${slug}/`;
export const weekPath = (slug, week) => `${basePath}/${slug}/${week}/`;

const CTA_TEXT = "Not sure which one? Tell MovieTonight 3 movies you love and get tonight's pick.";

export function pageTitle(list) {
  return `New on ${list.service.name} ${list.region.name} this week: worth watching`;
}

function describe(list) {
  const names = list.top.slice(0, 3).map((t) => t.title);
  const lead = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return `The best new arrivals on ${list.service.name} ${list.region.name} for the week of ${formatWeek(list.week)}, including ${lead}. Rated ${config.quality.minRating.toFixed(1)}+ on TMDB.`;
}

// ── Shared chrome ────────────────────────────────────────────────────────────
const CSS = `
@font-face{font-family:Inter;font-weight:800;font-display:swap;src:url(${basePath}/assets/inter-800.woff2) format("woff2")}
@font-face{font-family:Inter;font-weight:500;font-display:swap;src:url(${basePath}/assets/inter-500.woff2) format("woff2")}
:root{--bg:#050506;--panel:#0d0d0f;--line:#1c1c20;--text:#f5f5f4;--muted:#a1a1aa;--dim:#71717a;--amber:#fbbf24}
*{box-sizing:border-box}
html{background:var(--bg);color:var(--text);font:500 16px/1.55 Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
body{margin:0}
a{color:inherit}
img{display:block;max-width:100%}
.wrap{max-width:920px;margin:0 auto;padding:0 20px}
header.top{display:flex;align-items:center;justify-content:space-between;padding:22px 0}
.wordmark{font-weight:800;font-size:22px;letter-spacing:-.04em;text-decoration:none}
.wordmark span,.amber{color:var(--amber)}
.nav a{color:var(--muted);text-decoration:none;font-size:15px}
.nav a:hover{color:var(--text)}
h1{font-weight:800;font-size:clamp(30px,6vw,52px);line-height:1.05;letter-spacing:-.035em;margin:28px 0 12px}
h2{font-weight:800;font-size:24px;letter-spacing:-.02em;margin:48px 0 16px}
.lede{color:var(--muted);font-size:17px;margin:0 0 24px;max-width:640px}
.provider{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:15px;margin-top:12px}
.provider img{width:32px;height:32px;border-radius:8px}
.filters{display:flex;flex-wrap:wrap;gap:8px;margin:20px 0 8px}
.filters button{font:inherit;font-size:14px;color:var(--muted);background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:7px 14px;cursor:pointer}
.filters button[aria-pressed=true]{color:var(--bg);background:var(--text);border-color:var(--text)}
.cards{list-style:none;margin:0;padding:0;display:grid;gap:16px}
.card{display:grid;grid-template-columns:120px 1fr;gap:20px;background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:16px}
.card img{width:120px;height:180px;object-fit:cover;border-radius:10px;background:var(--line)}
.rank{font-weight:800;color:var(--amber);font-size:14px}
.card h3{font-weight:800;font-size:22px;letter-spacing:-.02em;line-height:1.15;margin:4px 0 6px}
.meta{color:var(--muted);font-size:14px;margin:0 0 10px}
.reason{margin:0 0 14px;font-size:16px}
.btn{display:inline-block;font-weight:800;font-size:15px;text-decoration:none;border-radius:999px;padding:10px 18px;border:1px solid var(--line);background:var(--bg)}
.btn:hover{border-color:var(--muted)}
.btn-amber{background:var(--amber);color:var(--bg);border-color:var(--amber)}
.more{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.more li{display:flex;justify-content:space-between;gap:16px;align-items:center;padding:14px 0;border-bottom:1px solid var(--line)}
.more .t{font-weight:800}
.more .m{color:var(--muted);font-size:14px}
.more .r{color:var(--muted);font-size:14px;margin-top:2px}
.more a.btn{white-space:nowrap;font-size:14px;padding:8px 14px}
.empty{color:var(--muted);display:none}
.cta{margin:56px 0;background:var(--panel);border:1px solid var(--line);border-radius:22px;padding:32px}
.cta p{font-weight:800;font-size:clamp(22px,4vw,30px);letter-spacing:-.02em;line-height:1.2;margin:0 0 20px}
.share{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:28px 0}
.share .note{color:var(--muted);font-size:14px}
.archive a{color:var(--muted)}
.about{color:var(--muted);font-size:15px;max-width:680px}
footer.attr{border-top:1px solid var(--line);margin-top:56px;padding:28px 0 48px;color:var(--dim);font-size:13px}
footer.attr .logos{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin-bottom:12px}
footer.attr img{height:14px;width:auto}
footer.attr p{margin:6px 0}
.services{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;list-style:none;padding:0;margin:0}
.services a{display:block;background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px;text-decoration:none;height:100%}
.services a:hover{border-color:var(--muted)}
.services .posters{display:flex;gap:6px;margin-bottom:12px}
.services .posters img{width:64px;height:96px;object-fit:cover;border-radius:6px}
.services strong{display:block;font-weight:800;font-size:18px}
.services span{color:var(--muted);font-size:14px}
@media (max-width:560px){.card{grid-template-columns:92px 1fr;gap:14px}.card img{width:92px;height:138px}.card h3{font-size:19px}.more li{flex-direction:column;align-items:flex-start}}
`;

function posthogSnippet() {
  const key = process.env.POSTHOG_KEY || config.analytics.posthogKey;
  const host = process.env.POSTHOG_HOST || config.analytics.posthogHost;
  // Small loader: queues events until posthog-js arrives, then flushes them.
  return `<script>
(function(){var key=${JSON.stringify(key)},host=${JSON.stringify(host)};var q=[];
window.mtTrack=function(ev,props){if(window.posthog&&window.posthog.__loaded){window.posthog.capture(ev,props,{transport:'sendBeacon'})}else{q.push([ev,props])}if(!key&&location.hostname==='localhost')console.log('[posthog]',ev,props)};
if(!key)return;var s=document.createElement('script');s.async=true;s.src=host.replace('.i.posthog.com','-assets.i.posthog.com')+'/static/array.js';
s.onload=function(){window.posthog.init(key,{api_host:host,person_profiles:'identified_only',loaded:function(ph){q.forEach(function(e){ph.capture(e[0],e[1])});q=[]}})};document.head.appendChild(s)})();
</script>`;
}

function head({ title, description, canonical, ogImage, noindex, jsonLd }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${e(title)}</title>
<meta name="description" content="${e(description)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${e(canonical)}">`}
<meta property="og:type" content="website">
<meta property="og:site_name" content="movietonight">
<meta property="og:title" content="${e(title)}">
<meta property="og:description" content="${e(description)}">
${canonical ? `<meta property="og:url" content="${e(canonical)}">` : ''}
${ogImage ? `<meta property="og:image" content="${e(ogImage)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${e(ogImage)}">` : ''}
<meta name="twitter:title" content="${e(title)}">
<meta name="twitter:description" content="${e(description)}">
<meta name="theme-color" content="#050506">
<link rel="preload" href="${basePath}/assets/inter-800.woff2" as="font" type="font/woff2" crossorigin>
<style>${CSS}</style>
${jsonLd ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>` : ''}
${noindex ? '' : posthogSnippet()}
</head>`;
}

function topBar() {
  return `<header class="top wrap">
<a class="wordmark" href="${origin}/" aria-label="movietonight home">movietonight<span>.</span></a>
<nav class="nav"><a href="${basePath}/">New this week</a></nav>
</header>`;
}

function ctaBlock(location) {
  return `<section class="cta" aria-label="Get a pick from MovieTonight">
<p>${e(CTA_TEXT)}</p>
<a class="btn btn-amber" href="${e(ctaUrl)}" data-track="cta" data-location="${e(location)}">Get tonight's pick at ${e(displayUrl)}</a>
</section>`;
}

function attributionFooter() {
  return `<footer class="attr wrap">
<div class="logos">
<a href="https://www.themoviedb.org/" rel="noopener" aria-label="TMDB"><img src="${basePath}/assets/tmdb-logo.svg" alt="TMDB" width="108" height="14"></a>
<a href="https://www.justwatch.com/" rel="noopener">JustWatch</a>
</div>
<p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p>
<p>Streaming availability data provided by <a href="https://www.justwatch.com/" rel="noopener">JustWatch</a>. Titles, posters and ratings from <a href="https://www.themoviedb.org/" rel="noopener">TMDB</a>.</p>
<p>© ${new Date().getUTCFullYear()} ${e(displayUrl)}</p>
</footer>`;
}

// ── Service page ─────────────────────────────────────────────────────────────
function card(t, i, slug) {
  const meta = [t.year, t.genres.slice(0, 3).join(', '), `TMDB ${t.rating.toFixed(1)}`, t.type === 'tv' ? 'Series' : 'Film'].filter(Boolean).join(' · ');
  return `<li class="card" data-genres="${e(t.genres.join('|'))}">
<img src="${e(posterUrl(t.posterPath, 'w342'))}" alt="Poster for ${e(t.title)}" width="120" height="180" loading="${i < 2 ? 'eager' : 'lazy'}">
<div>
<div class="rank">${i + 1}</div>
<h3>${e(t.title)}</h3>
<p class="meta">${e(meta)}</p>
<p class="reason">${e(t.reason)}</p>
<a class="btn" href="${e(t.url)}" data-track="title" data-id="${t.id}" data-type="${t.type}" data-title="${e(t.title)}" data-position="${i + 1}">Where to watch</a>
</div>
</li>`;
}

function moreItem(t, i, offset) {
  const meta = [t.year, t.genres.slice(0, 2).join(', '), `TMDB ${t.rating.toFixed(1)}`].filter(Boolean).join(' · ');
  return `<li data-genres="${e(t.genres.join('|'))}">
<div><div class="t">${e(t.title)}</div><div class="m">${e(meta)}</div><div class="r">${e(t.reason)}</div></div>
<a class="btn" href="${e(t.url)}" data-track="title" data-id="${t.id}" data-type="${t.type}" data-title="${e(t.title)}" data-position="${offset + i + 1}">Where to watch</a>
</li>`;
}

function itemListLd(list, url) {
  const all = [...list.top, ...list.more];
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: pageTitle(list),
    description: describe(list),
    url,
    numberOfItems: all.length,
    itemListOrder: 'https://schema.org/ItemListOrderDescending',
    itemListElement: all.map((t, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: t.url.split('?')[0],
      item: {
        '@type': t.type === 'tv' ? 'TVSeries' : 'Movie',
        name: t.title,
        url: t.url.split('?')[0],
        image: posterUrl(t.posterPath, 'w500'),
        genre: t.genres,
        description: t.reason,
        ...(t.year ? (t.type === 'tv' ? { startDate: String(t.year) } : { dateCreated: String(t.year) }) : {}),
      },
    })),
  };
}

export function servicePage(list, { isLatest, archive, ogImagePath }) {
  const self = isLatest ? latestPath(list.slug) : weekPath(list.slug, list.week);
  // The dated page of the current week points its canonical at the latest URL;
  // once a newer week exists it becomes its own canonical.
  const canonical = abs(isLatest || !archive.isCurrent ? self : latestPath(list.slug));
  const title = `${pageTitle(list)} (${formatWeek(list.week)}) | ${displayUrl}`;
  const description = describe(list);
  const shareUrl = abs(isLatest ? latestPath(list.slug) : weekPath(list.slug, list.week));
  const shareText = `New on ${list.service.name} ${list.region.name} this week: worth watching`;
  const genres = [...new Set([...list.top, ...list.more].flatMap((t) => t.genres))];
  const ordered = config.genres.map((g) => g.name).filter((g) => genres.includes(g));
  const how =
    list.mode === 'diff'
      ? `Every Monday we compare everything on ${e(list.service.name)} in the ${e(list.region.name)} with the previous week's catalogue. These titles arrived since ${e(formatWeek(list.comparedWith))}.`
      : `These titles on ${e(list.service.name)} in the ${e(list.region.name)} were released in the last ${config.detection.firstRunReleaseWindowDays} days.`;

  return `${head({ title, description, canonical, ogImage: abs(ogImagePath), jsonLd: itemListLd(list, canonical) })}
<body>
${topBar()}
<main class="wrap">
<h1>${e(pageTitle(list))}</h1>
<p class="lede">Week of ${e(formatWeek(list.week))}. ${list.top.length + list.more.length} new ${list.top.length + list.more.length === 1 ? 'title' : 'titles'} rated ${config.quality.minRating.toFixed(1)} or higher on TMDB, picked from ${list.considered} new arrivals.</p>
${list.service.logoPath ? `<div class="provider"><img src="${e(posterUrl(list.service.logoPath, 'w92'))}" alt="" width="32" height="32">${e(list.service.name)} · ${e(list.region.name)}</div>` : ''}

<div class="filters" id="filters" hidden role="group" aria-label="Filter by genre">
<button type="button" aria-pressed="true" data-genre="">All</button>
${ordered.map((g) => `<button type="button" aria-pressed="false" data-genre="${e(g)}">${e(g)}</button>`).join('\n')}
</div>

<h2>Top ${list.top.length} to watch</h2>
<ol class="cards" id="top">
${list.top.map((t, i) => card(t, i, list.slug)).join('\n')}
</ol>
<p class="empty" id="empty">Nothing in this genre this week. Try another, or see all.</p>

${list.more.length ? `<h2>More worth a look</h2>
<ul class="more" id="more">
${list.more.map((t, i) => moreItem(t, i, list.top.length)).join('\n')}
</ul>` : ''}

<div class="share">
<button class="btn btn-amber" type="button" id="share" data-url="${e(shareUrl)}" data-text="${e(shareText)}">Share this list</button>
<a class="btn" href="https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}" rel="noopener">WhatsApp</a>
<a class="btn" href="https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}" rel="noopener">X</a>
<span class="note" id="share-note" aria-live="polite"></span>
</div>

${ctaBlock('page')}

<section class="about">
<h2>How this list is made</h2>
<p>${how} We keep titles rated ${config.quality.minRating.toFixed(1)} or higher on TMDB with at least ${config.quality.minVotes} votes, then rank them by rating, weighted by how many people voted. Availability can change; check the service before you press play.</p>
${archive.weeks.length > 1 ? `<p class="archive">Past weeks: ${archive.weeks
    .filter((w) => w !== list.week)
    .slice(0, 12)
    .map((w) => `<a href="${weekPath(list.slug, w)}">${e(formatWeek(w))}</a>`)
    .join(' · ')}</p>` : ''}
${isLatest ? `<p class="archive">Permanent link to this week: <a href="${weekPath(list.slug, list.week)}">${e(abs(weekPath(list.slug, list.week)))}</a></p>` : `<p class="archive">This is the list for ${e(formatWeek(list.week))}. <a href="${latestPath(list.slug)}">See this week's list</a>.</p>`}
</section>
</main>
${attributionFooter()}
<script>
(function(){
var ctx={region:${JSON.stringify(list.region.code)},service:${JSON.stringify(list.service.slug)},list:${JSON.stringify(list.slug)},week:${JSON.stringify(list.week)},latest:${isLatest}};
function assign(a,b){for(var k in b)a[k]=b[k];return a}
mtTrack('whatsnew_page_view',assign({page_type:'service'},ctx));
document.addEventListener('click',function(ev){var a=ev.target.closest('[data-track]');if(!a)return;
if(a.dataset.track==='title')mtTrack('whatsnew_title_click',assign({tmdb_id:Number(a.dataset.id),media_type:a.dataset.type,title:a.dataset.title,position:Number(a.dataset.position)},ctx));
if(a.dataset.track==='cta')mtTrack('whatsnew_cta_click',assign({location:a.dataset.location},ctx));});
var f=document.getElementById('filters');f.hidden=false;
f.addEventListener('click',function(ev){var b=ev.target.closest('button');if(!b)return;var g=b.dataset.genre;
f.querySelectorAll('button').forEach(function(x){x.setAttribute('aria-pressed',String(x===b))});
var shown=0;document.querySelectorAll('[data-genres]').forEach(function(li){var ok=!g||li.dataset.genres.split('|').indexOf(g)>-1;li.hidden=!ok;if(ok)shown++});
document.getElementById('empty').style.display=shown?'none':'block';});
var s=document.getElementById('share'),note=document.getElementById('share-note');
s.addEventListener('click',function(){var d={title:document.title,text:s.dataset.text,url:s.dataset.url};
mtTrack('whatsnew_share_click',ctx);
if(navigator.share){navigator.share(d).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(s.dataset.url).then(function(){note.textContent='Link copied'})}else{prompt('Copy this link',s.dataset.url)}});
})();
</script>
</body>
</html>`;
}

// ── /new/ index ──────────────────────────────────────────────────────────────
export function indexPage(lists, week) {
  const byRegion = config.regions
    .map((r) => ({ region: r, lists: lists.filter((l) => l.region.code === r.code) }))
    .filter((g) => g.lists.length);
  const title = `New on streaming this week: worth watching | ${displayUrl}`;
  const description = `The best new movies and shows on Netflix, Prime Video, Disney+ and more in the US, UK and Kenya, updated every Monday. Only titles rated ${config.quality.minRating.toFixed(1)}+ on TMDB.`;
  const canonical = abs(`${basePath}/`);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'New on streaming this week',
    url: canonical,
    itemListElement: lists.map((l, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(latestPath(l.slug)), name: pageTitle(l) })),
  };
  return `${head({ title, description, canonical, jsonLd: ld, ogImage: lists[0] ? abs(lists[0].ogImagePath) : null })}
<body>
${topBar()}
<main class="wrap">
<h1>New on streaming this week: worth watching</h1>
<p class="lede">${week ? `Week of ${e(formatWeek(week))}. ` : ''}Every Monday we check what's new on the big streaming services and keep only the titles rated ${config.quality.minRating.toFixed(1)} or higher on TMDB.</p>
${byRegion.length ? byRegion
    .map(
      (g) => `<h2>${e(g.region.name)}</h2>
<ul class="services">
${g.lists
  .map(
    (l) => `<li><a href="${latestPath(l.slug)}">
<div class="posters">${l.top.slice(0, 3).map((t) => `<img src="${e(posterUrl(t.posterPath, 'w154'))}" alt="" width="64" height="96" loading="lazy">`).join('')}</div>
<strong>New on ${e(l.service.name)} ${e(l.region.name)}</strong>
<span>${e(l.top.map((t) => t.title).slice(0, 3).join(', '))}</span>
</a></li>`,
  )
  .join('\n')}
</ul>`,
    )
    .join('\n') : '<p class="lede">The first lists arrive on Monday.</p>'}
${ctaBlock('index')}
</main>
${attributionFooter()}
<script>
mtTrack('whatsnew_page_view',{page_type:'index',week:${JSON.stringify(week)}});
document.addEventListener('click',function(ev){var a=ev.target.closest('[data-track=cta]');if(a)mtTrack('whatsnew_cta_click',{location:a.dataset.location,page_type:'index'})});
</script>
</body>
</html>`;
}

// ── Sitemap ──────────────────────────────────────────────────────────────────
export function sitemap(entries) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((u) => `<url><loc>${e(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.changefreq}</changefreq></url>`).join('\n')}
</urlset>
`;
}
