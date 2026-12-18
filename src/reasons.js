// One-line "reason to watch" for each title: under 15 words, plain, no hype.
import path from 'node:path';
import { config, DATA, readJson, writeJson, mapLimit } from './util.js';

const CACHE_FILE = path.join(DATA, 'reasons-cache.json');
const MAX_AGE_DAYS = 150; // stay inside TMDB's 6-month caching limit

const banned = config.reasons.bannedWords.map((w) => w.toLowerCase());
const bannedRe = new RegExp(`\\b(${banned.map(escapeRe).join('|')})\\b`, 'i');

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function wordCount(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function isValidReason(text) {
  if (!text) return false;
  const n = wordCount(text);
  return n >= 4 && n <= config.reasons.maxWords && !bannedRe.test(text);
}

// ── Rules (default, no AI) ───────────────────────────────────────────────────

const TRAILING_FILLER = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'of', 'to', 'in', 'on', 'at', 'for', 'with', 'by', 'from',
  'as', 'his', 'her', 'their', 'its', 'who', 'that', 'which', 'when', 'while', 'into', 'is', 'are', 'was',
]);
const CLAUSE_BREAK = /,|;|:|\s[-–—]\s|\s(?:but|while|until|when|as|after|before|so|only to)\s/gi;

function firstSentence(text) {
  const clean = text.replace(/\s+/g, ' ').trim();
  const m = clean.match(/^(.+?[.!?])(\s|$)/);
  return (m ? m[1] : clean).replace(/[.!?]+$/, '');
}

function trimTrailing(words) {
  while (words.length && TRAILING_FILLER.has(words.at(-1).toLowerCase().replace(/[^a-z]/g, ''))) words.pop();
  return words;
}

export function ruleReason(overview) {
  const max = config.reasons.maxWords;
  let s = firstSentence(overview);
  // Strip hype words the overview itself may use.
  // "A stunning and gripping story" → "A story": drop the word plus a joining "and"/comma.
  if (bannedRe.test(s)) {
    s = s
      .replace(new RegExp(`${bannedRe.source}(\\s*,|\\s+and)?\\s*`, 'gi'), '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\b(a|an) (?=\w)/gi, (m, art, offset, str) => {
        const vowel = /^[aeiou]/i.test(str.slice(offset + m.length));
        const word = vowel ? 'an' : 'a';
        return (art[0] === 'A' ? word[0].toUpperCase() + word.slice(1) : word) + ' ';
      })
      .trim();
  }
  let words = s.split(' ');
  if (words.length > max) {
    // Cut at the last clause boundary that keeps us within the limit.
    let cutAt = -1;
    for (const m of s.matchAll(CLAUSE_BREAK)) {
      const n = wordCount(s.slice(0, m.index));
      if (n >= 5 && n <= max) cutAt = m.index;
    }
    words = cutAt > 0 ? s.slice(0, cutAt).split(' ') : words.slice(0, max);
  }
  words = trimTrailing(words);
  let line = words.join(' ').replace(/[,;:\s]+$/, '');
  if (!line) return '';
  line = line[0].toUpperCase() + line.slice(1);
  return line + '.';
}

// ── Claude (opt-in; see config.reasons.provider) ─────────────────────────────

const SYSTEM = `You write one-line reasons to watch a film or TV show for a recommendation site.
Rules:
- One sentence, at most ${config.reasons.maxWords} words, ending with a full stop.
- Plain, specific language: say what the viewer gets (the premise, the tone, who it suits).
- No hype or marketing words (for example: ${config.reasons.bannedWords.slice(0, 12).join(', ')}).
- No spoilers, no star ratings, don't start with the title, sentence case.
Reply with the sentence only.`;

let client = null;
async function claudeReason(t) {
  if (!client) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    client = new Anthropic();
  }
  const prompt = `${t.type === 'tv' ? 'TV series' : 'Film'}: ${t.title} (${t.year ?? 'n/a'})\nGenres: ${t.genres.join(', ') || 'n/a'}\nOverview: ${t.overview}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await client.beta.messages.create({
      model: config.reasons.claudeModel,
      max_tokens: 2000,
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: SYSTEM,
      messages: [
        {
          role: 'user',
          content: attempt === 0 ? prompt : `${prompt}\n\nYour last answer broke a rule. Keep it under ${config.reasons.maxWords} words and plain.`,
        },
      ],
    });
    if (response.stop_reason === 'refusal') return null;
    const text = response.content
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join(' ')
      .replace(/^["'\s]+|["'\s]+$/g, '')
      .trim();
    if (isValidReason(text)) return text;
  }
  return null;
}

// ── Public ───────────────────────────────────────────────────────────────────

export async function addReasons(titles) {
  const cache = readJson(CACHE_FILE, {});
  const now = Date.now();
  const useClaude = config.reasons.provider === 'claude';
  if (useClaude && !process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) {
    console.warn('reasons.provider is "claude" but no Anthropic credentials were found; using rules.');
  }

  await mapLimit(titles, 4, async (t) => {
    const key = `${t.type}:${t.id}:${config.reasons.provider}`;
    const hit = cache[key];
    if (hit && now - hit.savedAt < MAX_AGE_DAYS * 864e5) {
      t.reason = hit.text;
      return;
    }
    let text = null;
    if (useClaude) {
      try {
        text = await claudeReason(t);
      } catch (err) {
        console.warn(`Claude reason failed for ${t.title}: ${err.message}`);
      }
    }
    if (!text) text = ruleReason(t.overview);
    t.reason = text;
    cache[key] = { text, savedAt: now };
  });

  for (const [k, v] of Object.entries(cache)) if (now - v.savedAt > MAX_AGE_DAYS * 864e5) delete cache[k];
  writeJson(CACHE_FILE, cache);
  return titles;
}
