# movietonight.ai/new: new and worth watching

Every Monday this finds the titles newly added to the main streaming services in each region. It keeps only the good ones and writes a draft. Once you've reviewed and published it, there is:

- a page per region and service, e.g. `movietonight.ai/new/netflix-uk/`, plus a permanent dated copy at `/new/netflix-uk/2026-12-14/`
- `movietonight.ai/new/`, which always shows the latest lists
- a carousel per list for social posts (1080×1350: cover, one slide per title, end slide), downloadable as a zip with a ready-made caption
- a share-preview image per page (the cover design at 1200×630, the size WhatsApp, X and iMessage expect)

Everything is pre-rendered HTML. All the text is in the markup, so search engines and AI crawlers don't need to run JavaScript. JavaScript only adds the genre filter, the native share sheet and PostHog events.

## How it works

```
Monday 06:00 UTC  GitHub Actions: weekly.yml
  ├─ npm run generate   TMDB → snapshot every catalogue → diff with last week → filter → reason lines → data/drafts/<week>/
  ├─ commit data/       snapshots + drafts are stored in the repo
  ├─ npm run build      dist/new/** (public pages from data/published, private review page from the drafts)
  └─ wrangler pages deploy → Cloudflare Pages project "whats-new"

You  →  movietonight.ai/new/review/  (password)
         remove titles, edit reason lines, download carousels, press Publish
           └─ functions/new/api/publish.js → starts publish.yml
                 ├─ npm run publish-week   apply your changes → data/published/<list>/<week>.json
                 ├─ commit, build, deploy  pages live; final carousels on the review page
```

**What counts as "new this week".** TMDB doesn't record when a title was added to a service. Each week we save the full list of titles on every service in every region (`data/snapshots/`). A title that is there now but wasn't in last week's snapshot is new. On the first run there's no snapshot yet, so we use titles released in the last 30 days that are on the service now. The page says which method it used.

**Guard against bad data.** If a catalogue's size swings more than 30% from one week to the next, the fetch was probably incomplete. The diff for that service is skipped and flagged on the review page, so it can't fill a list with false "new" titles.

**Quality filter.** TMDB rating ≥ 7.0 with ≥ 50 votes. Titles are ranked by rating weighted by vote count, so a 9.1 from 51 votes doesn't beat an 8.4 from 20,000. The page shows the top 5 and up to 10 more.

## Setup

Requirements: Node 22+.

```bash
npm install
cp .env.example .env      # then add your TMDB token
npm run providers -- GB   # check the provider ids TMDB uses for a region
npm run generate -- --only netflix-uk
npm run build
npm run serve             # http://localhost:8788/new/  and  /new/review/
```

The local preview server has a working Publish button. It applies your changes and rebuilds without Cloudflare or GitHub.

| Command | What it does |
|---|---|
| `npm run generate` | Fetch every catalogue, compare with last week and write drafts. `--only netflix-uk,prime-video-us` limits the run, `--week YYYY-MM-DD` overrides the week. |
| `npm run publish-week -- --week 2026-12-14` | Publish the drafts as they are. Add `--changes-file changes.json` to apply removals and edits. |
| `npm run build` | Build `dist/` from `data/`. |
| `npm run serve` | Preview `dist/` locally. |
| `npm run providers -- KE` | List TMDB's provider ids for a region. |
| `npm test` | Unit tests. |

A full run of all 20 lists makes a few thousand TMDB requests and takes several minutes.

## Changing regions, services and thresholds

Everything is in **`whatsnew.config.js`**:

- **Add a region:** add `{ code: 'NG', slug: 'nigeria', name: 'Nigeria', providers: [...] }` to `regions`. `code` is the ISO 3166-1 code TMDB uses (the UK is `GB`).
- **Add or remove a service:** edit the region's `providers`. Get ids from `npm run providers -- <CODE>`. `slug` becomes the URL (`netflix` + `uk` → `/new/netflix-uk/`). The weekly run warns if an id isn't listed for that region.
- **Thresholds:** `quality.minRating`, `quality.minVotes`, `quality.topCount`, `quality.moreCount`.
- **Genres in the filter:** `genres`. Each name maps TMDB's movie and TV genre ids.
- **Title links:** `site.titleUrl`. **Set this to the real MovieTonight title-page pattern.** It currently assumes `https://movietonight.ai/{type}/{id}`. UTM tags (`utm_source=whatsnew&utm_medium=page&utm_campaign=<list>`) are added automatically.
- **Schedule:** the cron in `.github/workflows/weekly.yml`.

A new service's first week uses the 30-day fallback. Its second week uses the real diff.

## Deploy (Cloudflare Pages)

The pages are a separate Cloudflare Pages project. A small Worker route serves them at `movietonight.ai/new`, so the main site's code and build don't change, whatever it's built with.

1. **Pages project:** in Cloudflare, create a Pages project named `whats-new` using direct upload. GitHub Actions deploys to it.
   Add these environment variables to the project:
   - `REVIEW_PASSWORD`, plus `REVIEW_USER` (optional, default `review`): protect `/new/review/` and `/new/api/`
   - `GITHUB_TOKEN`: a fine-grained token with *Actions: read and write* on this repo, used by the Publish button
   - `GITHUB_REPO`: e.g. `your-org/whats-new`
2. **Worker route:** set `PAGES_ORIGIN` in `worker/wrangler.toml` to the Pages URL, then run `cd worker && npx wrangler deploy`. Requests to `movietonight.ai/new` and `/new/*` now go to the Pages project.
   *Alternative:* if you'd rather serve the files from the main site, copy `dist/new/` into its static output instead. You lose the Publish button, because it needs the Pages Function.
3. **GitHub secrets:** add `TMDB_READ_TOKEN`, `CLOUDFLARE_API_TOKEN` (Pages: edit), `CLOUDFLARE_ACCOUNT_ID` and, optionally, `POSTHOG_KEY` and `ANTHROPIC_API_KEY`.
4. **Sitemap:** add `Sitemap: https://movietonight.ai/new/sitemap.xml` to the main site's `robots.txt`, or add the file to your sitemap index.
5. **Protect the review area more strongly (recommended):** put `movietonight.ai/new/review*` and `/new/api*` behind Cloudflare Access (free for small teams). The password still applies behind it.

## Review and publish

Open `movietonight.ai/new/review/`. For each list you'll see:

- every title that passed the filter; an amber bar marks the top 5 that go on the page and in the carousel
- a **Remove** box. Removing a top title moves the next one up.
- the reason line, which you can edit. A live word count flags lines over 14 words or with hype words.
- **Don't publish this list**, to skip a list this week
- the carousel slides and a **Download carousel (.zip)** link. The zip includes `caption.txt`.

**Publish** starts the publish workflow. About 3 minutes later the pages are live. Reload the review page to download the final carousels, rebuilt with your removals. You can publish again after more changes.

## SEO and sharing

- Unique `<title>` and meta description for every page (service, region and week)
- `ItemList` JSON-LD of the titles (`Movie` / `TVSeries`)
- The current week's dated page has its canonical set to the latest URL. Once it's archived, it becomes its own canonical.
- `sitemap.xml` covers `/new/`, every latest page and every archived week
- Open Graph and Twitter cards with the cover image
- **Share this list** uses the native share sheet (or copies the link), with WhatsApp and X links next to it
- `/new/review/` is `noindex`, uncached and behind a password

## Analytics (PostHog)

Set `analytics.posthogKey` in the config, or the `POSTHOG_KEY` secret. Events:

| Event | When | Properties |
|---|---|---|
| `whatsnew_page_view` | page load | `page_type`, `region`, `service`, `list`, `week`, `latest` |
| `whatsnew_title_click` | "Where to watch" | the above + `tmdb_id`, `media_type`, `title`, `position` |
| `whatsnew_cta_click` | MovieTonight call to action | the above + `location` |
| `whatsnew_share_click` | "Share this list" | the above |

Without a key, nothing is loaded. On localhost the events are logged to the console.

## Attribution and TMDB terms

Checked against TMDB's API terms (last updated 20 October 2023) and FAQ, December 2026.

- Every page has the TMDB logo (official SVG, less prominent than our wordmark, linked to themoviedb.org) and the notice *"This product uses the TMDB API but is not endorsed or certified by TMDB."*
- JustWatch is credited as the source of streaming data on every page and every slide.
- Slides with posters carry the TMDB logo and "Images: TMDB".
- **Caching (6-month limit):** snapshots keep 8 weeks. Reason lines are cached for 150 days. Each weekly run re-fetches TMDB data for archived pages older than 150 days.

**Things to sort out with TMDB before launch.** These are flagged, not solved in code:

1. **Commercial use.** TMDB's free licence is non-commercial. The terms count driving traffic to, or recommending content on, a revenue-generating site as commercial use. movietonight.ai probably needs a commercial agreement (sales@themoviedb.org).
2. **AI.** The terms restrict using TMDB content "in connection with" AI-based applications. For that reason, reason lines are written by rules from the overview by default, and you edit them on the review page. `reasons.provider: 'claude'` switches to Claude (`claude-opus-5-5`, low effort, with server-side refusal fallback). Only turn it on once TMDB confirms in writing that this is allowed.
3. **Posters in social images.** The terms don't clearly allow or forbid composite images with posters. Ask TMDB before posting carousels at scale.
4. **JustWatch.** We credit JustWatch as requested. TMDB's current docs pages didn't state the exact wording, so check with TMDB support if they require specific text.

## Files

```
whatsnew.config.js         the one config file
src/generate.js            weekly run → data/drafts
src/catalogue.js           full-catalogue fetch, snapshots, diff
src/select.js              quality filter, ranking, title links
src/reasons.js             reason lines (rules, or Claude if enabled)
src/publish.js             apply review changes → data/published
src/build.js               dist/new/** pages, images, zips, sitemap
src/render/html.js         public pages and the index
src/render/review.js       private review page
src/render/carousel.js     slides + share image (satori → resvg)
functions/new/**           Cloudflare Pages Functions: auth + Publish
worker/                    route movietonight.ai/new* to the Pages project
.github/workflows/         weekly.yml (Monday), publish.yml (Publish button)
data/                      snapshots, drafts, published lists (committed)
```
