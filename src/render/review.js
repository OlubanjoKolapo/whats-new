// Private review page: remove titles, edit reason lines, download carousels, publish.
import { config, escapeHtml as e, formatWeek } from '../util.js';
import { posterUrl } from '../tmdb.js';

const { basePath } = config.site;

export function reviewPage({ week, drafts, status, assetsFor }) {
  const published = status?.published ? new Set(status.published) : null;
  const max = config.reasons.maxWords;
  const banned = config.reasons.bannedWords;

  const section = (d) => {
    const a = assetsFor(d.slug);
    const titles = [...d.top, ...d.more];
    return `<section class="list" data-slug="${e(d.slug)}">
<div class="list-head">
<div>
<h2>${e(d.service.name)} ${e(d.region.name)} <span class="slug">/${e(d.slug)}</span></h2>
<p class="sub">${d.mode === 'diff' ? `New since ${e(d.comparedWith)}` : `First run: released in the last ${config.detection.firstRunReleaseWindowDays} days`} · ${d.considered} new · ${d.qualified} passed the filter · catalogue ${d.catalogueSize}
${published ? (published.has(d.slug) ? ' · <b class="ok">Published</b>' : ' · <b class="warn">Not published</b>') : ''}</p>
${d.warning ? `<p class="warn">⚠ ${e(d.warning)}</p>` : ''}
</div>
${titles.length ? `<label class="skip"><input type="checkbox" class="skip-box"> Don't publish this list</label>` : ''}
</div>
${titles.length ? `<ol class="titles">
${titles
  .map(
    (t, i) => `<li class="row${i < config.quality.topCount ? ' is-top' : ''}" data-key="${t.type}:${t.id}">
<img src="${e(posterUrl(t.posterPath, 'w154'))}" alt="" width="60" height="90" loading="lazy">
<div class="body">
<div class="name"><b>${e(t.title)}</b> <span>${t.year ?? ''} · ${e(t.genres.join(', '))} · TMDB ${t.rating.toFixed(1)} (${t.votes} votes) · ${t.type === 'tv' ? 'Series' : 'Film'}</span></div>
<textarea class="reason" rows="1" data-original="${e(t.reason)}">${e(t.reason)}</textarea>
<div class="hint"><span class="count"></span> · <a href="${e(t.url)}" target="_blank" rel="noopener">title link</a> · <span class="overview">${e(t.overview)}</span></div>
</div>
<label class="remove"><input type="checkbox" class="remove-box"> Remove</label>
</li>`,
  )
  .join('\n')}
</ol>` : '<p class="sub">Nothing passed the quality filter this week, so no page will be published.</p>'}
${a ? `<div class="assets">
<div class="strip">${a.slides.map((s) => `<a href="${e(s)}" target="_blank"><img src="${e(s)}" alt="" loading="lazy"></a>`).join('')}</div>
<a class="btn" href="${e(a.zip)}" download>Download carousel (.zip)</a>
<span class="sub">${a.label}</span>
</div>` : ''}
</section>`;
  };

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>Review: new this week (${e(week)})</title>
<style>
:root{--bg:#050506;--panel:#0d0d0f;--line:#1c1c20;--text:#f5f5f4;--muted:#a1a1aa;--amber:#fbbf24}
*{box-sizing:border-box}html{background:var(--bg);color:var(--text);font:500 15px/1.5 Inter,system-ui,sans-serif}
body{margin:0 auto;max-width:1100px;padding:24px 20px 120px}
h1{font-weight:800;letter-spacing:-.03em;margin:0 0 6px}h2{font-weight:800;margin:0;font-size:20px}
.slug{color:var(--muted);font-weight:500;font-size:14px}.sub{color:var(--muted);margin:4px 0}.warn{color:#fca5a5}.ok{color:#86efac}
.list{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:18px;margin:18px 0}
.list.skipped{opacity:.45}.list-head{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}
.titles{list-style:none;padding:0;margin:12px 0 0}.row{display:grid;grid-template-columns:60px 1fr auto;gap:14px;padding:12px 0;border-top:1px solid var(--line);align-items:start}
.row.is-top{box-shadow:inset 3px 0 0 var(--amber);padding-left:10px}.row.removed{opacity:.35}.row.removed textarea{text-decoration:line-through}
.row img{width:60px;height:90px;object-fit:cover;border-radius:6px}.name span{color:var(--muted);font-size:13px}
textarea{width:100%;margin:6px 0 2px;font:inherit;color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:8px;resize:vertical}
textarea.bad{border-color:#f87171}.hint{color:var(--muted);font-size:12px}.hint a{color:var(--muted)}
.overview{display:inline}.remove,.skip{white-space:nowrap;color:var(--muted);cursor:pointer}
.assets{margin-top:14px;border-top:1px solid var(--line);padding-top:14px}.strip{display:flex;gap:8px;overflow-x:auto;padding-bottom:8px}
.strip img{height:180px;width:auto;border-radius:6px;border:1px solid var(--line)}
.btn{display:inline-block;font:800 14px Inter,system-ui,sans-serif;color:var(--text);background:var(--bg);border:1px solid var(--line);border-radius:999px;padding:9px 16px;text-decoration:none;cursor:pointer}
.bar{position:fixed;left:0;right:0;bottom:0;background:rgba(5,5,6,.95);border-top:1px solid var(--line);padding:14px 20px;display:flex;gap:16px;align-items:center;justify-content:center}
.bar .btn-amber{background:var(--amber);color:var(--bg);border-color:var(--amber);font-size:16px;padding:12px 26px}
#msg{color:var(--muted)}
</style>
</head>
<body>
<h1>New this week: review</h1>
<p class="sub">Drafts for the week of ${e(formatWeek(week))}. Amber bar = in the top ${config.quality.topCount} (and the carousel). Removing a top title moves the next one up. Reason lines: at most ${max} words, no hype words.
${status ? `<br><b class="ok">Published ${e(new Date(status.publishedAt).toUTCString())}.</b> You can change things and publish again.` : ''}</p>
${drafts.map(section).join('\n')}
<div class="bar"><span id="msg"></span><button class="btn btn-amber" id="publish" type="button">Publish ${e(formatWeek(week))}</button></div>
<script>
var WEEK=${JSON.stringify(week)},MAX=${max},BANNED=${JSON.stringify(banned)};
function words(s){return s.trim().split(/\\s+/).filter(Boolean).length}
function check(t){var n=words(t.value),bad=BANNED.filter(function(b){return new RegExp('\\\\b'+b.replace(/[.*+?^\${}()|[\\]\\\\]/g,'\\\\$&')+'\\\\b','i').test(t.value)});
var c=t.parentNode.querySelector('.count');c.textContent=n+' words'+(bad.length?' · hype: '+bad.join(', '):'');t.classList.toggle('bad',n>MAX||n<4||bad.length>0)}
document.querySelectorAll('textarea.reason').forEach(function(t){check(t);t.addEventListener('input',function(){check(t)})});
document.querySelectorAll('.remove-box').forEach(function(b){b.addEventListener('change',function(){b.closest('.row').classList.toggle('removed',b.checked)})});
document.querySelectorAll('.skip-box').forEach(function(b){b.addEventListener('change',function(){b.closest('.list').classList.toggle('skipped',b.checked)})});
function collect(){var c={removed:{},reasons:{},skip:[]};
document.querySelectorAll('.list').forEach(function(l){var slug=l.dataset.slug;var sk=l.querySelector('.skip-box');if(sk&&sk.checked)c.skip.push(slug);
l.querySelectorAll('.row').forEach(function(r){var k=r.dataset.key;if(r.querySelector('.remove-box').checked)(c.removed[slug]=c.removed[slug]||[]).push(k);
var t=r.querySelector('textarea');if(t.value.trim()!==t.dataset.original)(c.reasons[slug]=c.reasons[slug]||{})[k]=t.value.trim()})});return c}
document.getElementById('publish').addEventListener('click',function(){
var bad=document.querySelectorAll('.row:not(.removed) textarea.bad').length;
if(bad&&!confirm(bad+' reason line(s) break the rules. Publish anyway?'))return;
if(!confirm('Publish these lists to ${e(config.site.displayUrl)}${e(basePath)}?'))return;
var btn=this,msg=document.getElementById('msg');btn.disabled=true;msg.textContent='Publishing...';
fetch('${basePath}/api/publish',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({week:WEEK,changes:collect()})})
.then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||r.statusText);return j})})
.then(function(j){msg.textContent=j.message||'Published.';if(j.reload)setTimeout(function(){location.reload()},1200)})
.catch(function(err){msg.textContent='Failed: '+err.message;btn.disabled=false});});
</script>
</body>
</html>`;
}
