// Carousel slides (1080×1350) and the share-preview image (1200×630), rendered
// with satori (layout → SVG) and resvg (SVG → PNG). No browser needed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { fileURLToPath } from 'node:url';
import { config, ROOT, CACHE, formatWeek } from '../util.js';
import { posterUrl } from '../tmdb.js';

export const BRAND = {
  bg: '#050506',
  panel: '#0d0d0f',
  line: '#1c1c20',
  text: '#f5f5f4',
  muted: '#a1a1aa',
  dim: '#71717a',
  amber: '#fbbf24',
};

const fontDir = path.join(ROOT, 'node_modules/@fontsource/inter/files');
const fonts = [800, 500].flatMap((weight) =>
  ['latin', 'latin-ext'].map((subset) => ({
    name: 'Inter',
    weight,
    style: 'normal',
    data: fs.readFileSync(path.join(fontDir, `inter-${subset}-${weight}-normal.woff`)),
  })),
);

const tmdbLogo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'assets/tmdb-logo.svg')).toString('base64');
const TMDB_LOGO_RATIO = 273.42 / 35.52;
// Changing this file's layout invalidates cached images.
const RENDER_VERSION = crypto.createHash('sha1').update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0, 8);

// ── Tiny element helper (satori takes React-like objects) ────────────────────
function h(type, style = {}, ...children) {
  const flat = children.flat().filter((c) => c !== null && c !== undefined && c !== false);
  const props = { style: { display: 'flex', boxSizing: 'border-box', ...style } };
  if (type === 'img') {
    props.src = style.src;
    delete props.style.src;
    props.width = style.width;
    props.height = style.height;
  }
  if (flat.length) props.children = flat.length === 1 ? flat[0] : flat;
  return { type, props };
}

// ── Posters (cached on disk; refetched if older than 30 days) ─────────────────
async function posterDataUri(posterPath, size = 'w780') {
  if (!posterPath) return null;
  const file = path.join(CACHE, 'posters', size, posterPath.replace(/^\//, ''));
  let buf = null;
  try {
    const stat = fs.statSync(file);
    if (Date.now() - stat.mtimeMs < 30 * 864e5) buf = fs.readFileSync(file);
  } catch {}
  if (!buf) {
    const res = await fetch(posterUrl(posterPath, size));
    if (!res.ok) return null;
    buf = Buffer.from(await res.arrayBuffer());
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, buf);
  }
  return `data:image/jpeg;base64,${buf.toString('base64')}`;
}

// ── Shared pieces ────────────────────────────────────────────────────────────
function wordmark(size) {
  return h(
    'div',
    { fontSize: size, fontWeight: 800, color: BRAND.text, letterSpacing: -size * 0.04 },
    'movietonight',
    h('span', { color: BRAND.amber }, '.'),
  );
}

function attribution({ posters }) {
  // TMDB credit on every slide that shows posters; JustWatch credits streaming data.
  return h(
    'div',
    { alignItems: 'center', gap: 14, fontSize: 20, fontWeight: 500, color: BRAND.dim },
    posters ? h('img', { src: tmdbLogo, width: Math.round(18 * TMDB_LOGO_RATIO), height: 18 }) : null,
    h('div', {}, posters ? 'Images: TMDB · Streaming data: JustWatch' : 'Streaming data: JustWatch'),
  );
}

function footer({ posters, width = 1080 - 2 * 64 }) {
  return h(
    'div',
    { justifyContent: 'space-between', alignItems: 'center', width },
    attribution({ posters }),
    h('div', { fontSize: 24, fontWeight: 800, color: BRAND.muted }, config.site.displayUrl),
  );
}

// ── Slides ───────────────────────────────────────────────────────────────────
async function coverSlide(list) {
  const posters = await Promise.all(list.top.slice(0, 3).map((t) => posterDataUri(t.posterPath, 'w500')));
  const shown = posters.filter(Boolean);
  const pw = 300;
  const ph = 450;
  return h(
    'div',
    { width: 1080, height: 1350, background: BRAND.bg, flexDirection: 'column', padding: 80, fontFamily: 'Inter' },
    wordmark(40),
    h(
      'div',
      { flexDirection: 'column', marginTop: 80, width: 1080 - 160 },
      h('div', { fontSize: 30, fontWeight: 500, color: BRAND.muted }, `Week of ${formatWeek(list.week)}`),
      h(
        'div',
        { width: 1080 - 160, fontSize: 92, fontWeight: 800, color: BRAND.text, lineHeight: 1.02, letterSpacing: -3, marginTop: 22 },
        `New on ${list.service.name} ${list.region.name} this week`,
      ),
      h('div', { fontSize: 44, fontWeight: 800, color: BRAND.muted, marginTop: 20 }, 'Worth watching'),
    ),
    h(
      'div',
      { marginTop: 'auto', marginBottom: 56, height: ph, position: 'relative', width: 1080 - 160 },
      ...shown.map((src, i) =>
        h(
          'div',
          {
            position: 'absolute',
            left: 40 + i * 290,
            top: i === 1 ? 0 : 30,
            width: pw,
            height: ph,
            borderRadius: 18,
            overflow: 'hidden',
            border: `2px solid ${BRAND.line}`,
          },
          h('img', { src, width: pw, height: ph, objectFit: 'cover' }),
        ),
      ),
    ),
    footer({ posters: shown.length > 0, width: 1080 - 160 }),
  );
}

async function titleSlide(list, t, index) {
  const src = await posterDataUri(t.posterPath, 'w780');
  const pw = 480;
  const ph = 720;
  const inner = 1080 - 2 * 64; // content width
  const textW = inner - 2 * 40; // inside the panel
  const meta = [t.year, t.genres.slice(0, 2).join(', '), `TMDB ${t.rating.toFixed(1)}`].filter(Boolean).join('  ·  ');
  const titleSize = t.title.length > 34 ? 54 : t.title.length > 20 ? 64 : 76;
  return h(
    'div',
    { width: 1080, height: 1350, background: BRAND.bg, flexDirection: 'column', padding: 64, fontFamily: 'Inter' },
    h(
      'div',
      { justifyContent: 'space-between', alignItems: 'center', width: 1080 - 2 * 64 },
      wordmark(32),
      h('div', { fontSize: 28, fontWeight: 800, color: BRAND.amber }, `${index + 1} / ${list.top.length}`),
    ),
    h(
      'div',
      {
        marginTop: 32,
        width: inner,
        background: BRAND.panel,
        borderRadius: 28,
        padding: 40,
        flexDirection: 'column',
        alignItems: 'center',
        flexGrow: 1,
      },
      src
        ? h(
            'div',
            { width: pw, height: ph, borderRadius: 16, overflow: 'hidden' },
            h('img', { src, width: pw, height: ph, objectFit: 'cover' }),
          )
        : h('div', { width: pw, height: ph, background: BRAND.line, borderRadius: 16 }),
      h(
        'div',
        { flexDirection: 'column', width: textW, marginTop: 30 },
        h('div', { width: textW, fontSize: titleSize, fontWeight: 800, color: BRAND.text, lineHeight: 1.05, letterSpacing: -2 }, t.title),
        h('div', { width: textW, fontSize: 26, fontWeight: 500, color: BRAND.muted, marginTop: 14 }, meta),
        h('div', { width: textW, fontSize: 30, fontWeight: 500, color: BRAND.text, marginTop: 16, lineHeight: 1.3 }, t.reason),
      ),
    ),
    h('div', { marginTop: 28 }, footer({ posters: Boolean(src) })),
  );
}

function endSlide() {
  return h(
    'div',
    {
      width: 1080,
      height: 1350,
      background: BRAND.bg,
      flexDirection: 'column',
      padding: 80,
      fontFamily: 'Inter',
      justifyContent: 'center',
    },
    wordmark(120),
    h('div', { fontSize: 52, fontWeight: 800, color: BRAND.muted, marginTop: 28, letterSpacing: -1 }, 'Something you’ll actually watch.'),
    h(
      'div',
      { marginTop: 110, width: 1080 - 160, background: BRAND.panel, borderRadius: 28, padding: 56, flexDirection: 'column' },
      h('div', { fontSize: 48, fontWeight: 800, color: BRAND.text, lineHeight: 1.15, letterSpacing: -1 }, 'Not sure which one?'),
      h(
        'div',
        { width: 1080 - 160 - 112, fontSize: 38, fontWeight: 800, color: BRAND.muted, marginTop: 20, lineHeight: 1.3, letterSpacing: -0.5 },
        'Tell MovieTonight 3 movies you love and get tonight’s pick.',
      ),
      h(
        'div',
        { marginTop: 44, alignSelf: 'flex-start', background: BRAND.amber, color: BRAND.bg, fontSize: 40, fontWeight: 800, padding: '22px 40px', borderRadius: 999 },
        config.site.displayUrl,
      ),
    ),
    h('div', { marginTop: 'auto' }, attribution({ posters: false })),
  );
}

async function ogImage(list) {
  const posters = await Promise.all(list.top.slice(0, 3).map((t) => posterDataUri(t.posterPath, 'w342')));
  const shown = posters.filter(Boolean);
  return h(
    'div',
    { width: 1200, height: 630, background: BRAND.bg, padding: 56, fontFamily: 'Inter', gap: 40 },
    h(
      'div',
      { flexDirection: 'column', width: 620 },
      wordmark(32),
      h('div', { fontSize: 24, fontWeight: 500, color: BRAND.muted, marginTop: 52 }, `Week of ${formatWeek(list.week)}`),
      h(
        'div',
        { fontSize: 62, fontWeight: 800, color: BRAND.text, lineHeight: 1.04, letterSpacing: -2, marginTop: 14 },
        `New on ${list.service.name} ${list.region.name} this week`,
      ),
      h('div', { fontSize: 32, fontWeight: 800, color: BRAND.muted, marginTop: 16 }, 'Worth watching'),
      h('div', { marginTop: 'auto' }, attribution({ posters: shown.length > 0 })),
    ),
    h(
      'div',
      { position: 'relative', flexGrow: 1, height: '100%' },
      ...shown.map((src, i) =>
        h(
          'div',
          { position: 'absolute', left: i * 120, top: i === 1 ? 20 : 60, width: 220, height: 330, borderRadius: 14, overflow: 'hidden', border: `2px solid ${BRAND.line}` },
          h('img', { src, width: 220, height: 330, objectFit: 'cover' }),
        ),
      ),
    ),
  );
}

async function toPng(node, width, height) {
  const svg = await satori(node, { width, height, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: width } }).render().asPng();
}

/** Stable key for a list's images: changes when anything shown changes. */
export function imageKey(list) {
  const shown = list.top.map((t) => [t.id, t.type, t.title, t.year, t.rating, t.reason, t.posterPath, t.genres.slice(0, 2)]);
  const raw = JSON.stringify([RENDER_VERSION, list.slug, list.week, list.service.name, list.region.name, shown, config.site.displayUrl]);
  return crypto.createHash('sha1').update(raw).digest('hex').slice(0, 10);
}

/**
 * Render (or reuse from cache) the images for a list. With `slides: false`
 * only the share-preview image is made (used for archive weeks).
 * Returns { key, slides: [{ name, file }], og } with files in .cache/images.
 */
export async function renderListImages(list, { slides: withSlides = true } = {}) {
  const key = imageKey(list);
  const dir = path.join(CACHE, 'images', `${list.slug}-${list.week}-${key}`);
  const names = ['01-cover', ...list.top.map((t, i) => `${String(i + 2).padStart(2, '0')}-${t.slug}`.slice(0, 60)), `${String(list.top.length + 2).padStart(2, '0')}-end`];
  const slides = names.map((name) => ({ name: `${name}.png`, file: path.join(dir, `${name}.png`) }));
  const og = path.join(dir, 'og.png');
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(og)) fs.writeFileSync(og, await toPng(await ogImage(list), 1200, 630));
  if (!withSlides) return { key, slides: [], og };
  if (!slides.every((s) => fs.existsSync(s.file))) {
    const nodes = [await coverSlide(list), ...(await Promise.all(list.top.map((t, i) => titleSlide(list, t, i)))), endSlide()];
    for (let i = 0; i < nodes.length; i++) fs.writeFileSync(slides[i].file, await toPng(nodes[i], 1080, 1350));
  }
  return { key, slides, og };
}
