// ─────────────────────────────────────────────────────────────────────────────
// movietonight.ai/new — "New and worth watching" configuration
//
// This is the only file you need to edit to change regions, services,
// thresholds or links. See README.md → "Changing regions and services".
// ─────────────────────────────────────────────────────────────────────────────

export default {
  site: {
    origin: 'https://movietonight.ai',   // used for canonical URLs, sitemap, share links
    basePath: '/new',                     // where the pages live on the site
    displayUrl: 'movietonight.ai',        // how the URL is written in copy and slides
    // Link to a single title's MovieTonight page. {type} is "movie" or "tv",
    // {id} is the TMDB id, {slug} is a url-safe title + year.
    // TODO: confirm the real pattern for MovieTonight title pages.
    titleUrl: 'https://movietonight.ai/{type}/{id}',
    ctaUrl: 'https://movietonight.ai/?utm_source=whatsnew',
  },

  // Regions and the streaming services to cover in each.
  // `code` is the TMDB/ISO 3166-1 region code, `slug` is used in URLs
  // (netflix-uk), `providers` are TMDB watch-provider ids.
  // Run `npm run providers -- GB` to list every provider TMDB knows for a region.
  regions: [
    {
      code: 'US', slug: 'us', name: 'US',
      providers: [
        { id: 8, slug: 'netflix', name: 'Netflix' },
        { id: 9, slug: 'prime-video', name: 'Prime Video' },
        { id: 337, slug: 'disney-plus', name: 'Disney+' },
        { id: 1899, slug: 'max', name: 'Max' },
        { id: 15, slug: 'hulu', name: 'Hulu' },
        { id: 350, slug: 'apple-tv-plus', name: 'Apple TV+' },
        { id: 531, slug: 'paramount-plus', name: 'Paramount+' },
        { id: 386, slug: 'peacock', name: 'Peacock' },
      ],
    },
    {
      code: 'GB', slug: 'uk', name: 'UK',
      providers: [
        { id: 8, slug: 'netflix', name: 'Netflix' },
        { id: 9, slug: 'prime-video', name: 'Prime Video' },
        { id: 337, slug: 'disney-plus', name: 'Disney+' },
        { id: 350, slug: 'apple-tv-plus', name: 'Apple TV+' },
        { id: 39, slug: 'now', name: 'NOW' },
        { id: 38, slug: 'bbc-iplayer', name: 'BBC iPlayer' },
        { id: 531, slug: 'paramount-plus', name: 'Paramount+' },
      ],
    },
    {
      code: 'KE', slug: 'kenya', name: 'Kenya',
      providers: [
        { id: 8, slug: 'netflix', name: 'Netflix' },
        { id: 119, slug: 'prime-video', name: 'Prime Video' },
        { id: 337, slug: 'disney-plus', name: 'Disney+' },
        { id: 350, slug: 'apple-tv-plus', name: 'Apple TV+' },
        { id: 55, slug: 'showmax', name: 'Showmax' },
      ],
    },
  ],

  // Which titles make the list.
  quality: {
    minRating: 7.0,          // TMDB vote_average
    minVotes: 50,            // TMDB vote_count
    topCount: 5,             // titles in the main list (and carousel)
    moreCount: 10,           // titles in the "more worth a look" list
    // Ranking blends rating with vote count so a 9.1 from 51 votes
    // doesn't beat an 8.4 from 20,000. Higher = more weight on votes.
    rankingPriorVotes: 500,
    // Leave out titles without an English overview or poster.
    requirePoster: true,
    requireOverview: true,
  },

  // How "new this week" is worked out.
  detection: {
    // First run for a service (no snapshot yet): fall back to titles released
    // in the last N days that are on the service now.
    firstRunReleaseWindowDays: 30,
    // Safety check: if a catalogue changes size by more than this fraction
    // compared with last week, the fetch was probably incomplete, so the diff
    // is skipped for that service and flagged on the review page.
    maxCatalogueSwing: 0.3,
    // Snapshots older than this are deleted (TMDB terms: no caching > 6 months).
    keepSnapshotWeeks: 8,
    // Monetisation types that count as "on the service".
    monetization: 'flatrate|free|ads',
  },

  // TMDB terms: data must not be cached for more than 6 months. Published
  // archive pages older than this get their TMDB data refreshed on each run.
  refreshArchiveAfterDays: 150,

  // Genres shown in the page filter. Each maps TMDB movie + TV genre ids.
  genres: [
    { name: 'Action', ids: [28, 10759] },
    { name: 'Comedy', ids: [35] },
    { name: 'Drama', ids: [18] },
    { name: 'Thriller', ids: [53] },
    { name: 'Horror', ids: [27] },
    { name: 'Crime', ids: [80] },
    { name: 'Sci-fi', ids: [878, 10765] },
    { name: 'Fantasy', ids: [14] },
    { name: 'Romance', ids: [10749] },
    { name: 'Mystery', ids: [9648] },
    { name: 'Animation', ids: [16] },
    { name: 'Family', ids: [10751, 10762] },
    { name: 'Documentary', ids: [99] },
    { name: 'Reality', ids: [10764] },
    { name: 'War', ids: [10752, 10768] },
    { name: 'History', ids: [36] },
  ],

  // One-line "reason to watch".
  reasons: {
    // 'rules'  — built from the TMDB overview with no AI (default).
    // 'claude' — written by Claude. TMDB's API terms (s.1.A, 1.C, 2.A) restrict
    //            using TMDB content "in connection with" AI-based applications
    //            without a commercial agreement. Only switch this on once TMDB
    //            has confirmed in writing that it's allowed.
    provider: 'rules',
    maxWords: 14,            // "under 15 words"
    claudeModel: 'claude-opus-5-5',
    // Words that are never allowed in a reason line.
    bannedWords: [
      'must-watch', 'must watch', 'masterpiece', 'epic', 'stunning', 'breathtaking',
      'unmissable', 'jaw-dropping', 'mind-blowing', 'incredible', 'amazing',
      'unforgettable', 'gripping', 'riveting', 'thrilling', 'electrifying', 'iconic',
      'groundbreaking', 'blockbuster', 'phenomenal', 'spectacular', 'best ever',
      'game-changer', 'edge of your seat', 'tour de force', 'powerhouse', 'stellar',
    ],
  },

  analytics: {
    // PostHog project key (public, safe to ship). Overridden by POSTHOG_KEY.
    posthogKey: '',
    posthogHost: 'https://us.i.posthog.com',
  },

  // Weekly schedule (used by .github/workflows/weekly.yml — keep in sync).
  // Monday 06:00 UTC = 06:00 London (winter), 09:00 Nairobi, 01:00 New York.
  scheduleCron: '0 6 * * 1',
};
