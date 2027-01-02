import type { DatabaseSync } from 'node:sqlite';
import { foldForSearch } from './lib/japanese.js';
import { chapterOf, TEXTBOOK_SOURCES_SQL, textbookOf } from './lib/textbook.js';

/** Where in a page's tables a chart-row hit landed. */
export interface ChartAnchor {
  table: number;
  row: number | null;
  col: number | null;
}

export interface SearchResultWord {
  normTerm: string | null;
  term: string;
  reading: string | null;
  gloss: string | null;
  kind: string;
  occurrenceCount: number;
  lessonCount: number;
  sources: { sourceType: string; sourceRef: string }[];
  score: number;
  slug?: string;
  anchor?: ChartAnchor;
}

interface Row {
  id: number;
  term: string | null;
  reading: string | null;
  gloss: string | null;
  raw: string;
  kind: string;
  source_type: string;
  source_ref: string;
  norm_term: string | null;
  term_f: string | null;
  reading_f: string | null;
  gloss_f: string | null;
  w_term: string | null;
  w_reading: string | null;
  w_gloss: string | null;
  occurrence_count: number | null;
  lesson_count: number | null;
  sources: string | null;
  last_seen: string | null;
}

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * English matcher for one query. A "word" is a run of letters/digits/hyphens,
 * so "mom" is a whole word in "my mom's house" and a prefix in "moment", but
 * only a substring in "thermometer". Multi-word queries match as a phrase.
 */
interface EnMatcher {
  q: string;
  word: RegExp; // whole word / phrase
  prefix: RegExp; // starts a word
}
const NON_WORD = '[^\\p{L}\\p{N}-]';
export function enMatcher(qEn: string): EnMatcher {
  const q = escapeRe(qEn);
  return {
    q: qEn,
    word: new RegExp(`(^|${NON_WORD})${q}($|${NON_WORD})`, 'u'),
    prefix: new RegExp(`(^|${NON_WORD})${q}`, 'u'),
  };
}

/**
 * Everyday English words the notes often gloss differently. Applies only when
 * the whole query is one of these words; a synonym hit ranks 10 under the
 * literal word in the same band and never gets prefix/substring credit.
 */
const SYNONYM_GROUPS: string[][] = [
  ['mom', 'mother', 'mum', 'mama'],
  ['dad', 'father', 'papa'],
  ['grandma', 'grandmother'],
  ['grandpa', 'grandfather'],
  ['kid', 'child'],
  ['kids', 'children'],
];
const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const w of group) SYNONYMS.set(w, group.filter((x) => x !== w));
}
function synonymMatcher(qEn: string): (EnMatcher & { words: string[] }) | null {
  const words = SYNONYMS.get(qEn);
  if (!words) return null;
  const alt = `(?:${words.map(escapeRe).join('|')})`;
  return {
    q: qEn,
    words,
    word: new RegExp(`(^|${NON_WORD})${alt}($|${NON_WORD})`, 'u'),
    prefix: new RegExp(`(^|${NON_WORD})${alt}`, 'u'),
  };
}

/** Where the best match came from; decides which gloss the row displays. */
type Via = 'ja' | 'gloss' | 'raw';

// Literal bands are ≥ 100 apart, so the within-band adjustments below
// (sentence penalty, brevity, occurrences, recency: at most 100) never lift a
// row past the band above it. Synonym bands sit 10 under their literal band.
const SENTENCE_PENALTY = 100;

// Dotted part-of-speech tags the textbook notes use (n., u-v., exp., …).
// A whitelist, so a real word ending a gloss ("Thank you. exp.") survives.
const POS_TAGS = [
  'n', 'v', 'u-v', 'ru-v', 'irr-v', 'adv', 'adj', 'i-adj', 'na-adj', 'exp', 'suf',
  'pre', 'pref', 'part', 'pron', 'conj', 'int', 'num', 'ctr',
];
const POS_TAG_RE = new RegExp(`(^|\\s)(?:${POS_TAGS.join('|')})\\.(?=\\s|$)`, 'g');

/**
 * The gloss minus textbook annotations: "(my) mother n. ◎" → "mother".
 * Parentheticals, part-of-speech tags and marker symbols are not meaning,
 * so they count for neither exactness nor length.
 */
function glossCore(glossF: string): string {
  return glossF
    .replace(/\([^)]*\)/g, ' ')
    .replace(POS_TAG_RE, ' ')
    .replace(/[◎○●★☆]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?]+$/, ''); // a closing sentence period ("Thank you.") is not meaning either
}

/** 0–40: a hit in a 1–2 word gloss is a word match; in a 20-word one, incidental. */
function brevityBonus(core: string): number {
  const words = core.split(' ').filter(Boolean).length;
  return Math.min(40, 80 / (1 + words));
}

function scoreRow(
  r: Row,
  qJa: string,
  en: EnMatcher,
  syn: (EnMatcher & { words: string[] }) | null,
  now: Date,
): { score: number; via: Via } {
  const g = r.gloss_f ?? '';
  const core = g ? glossCore(g) : '';
  let s: number;
  let via: Via;
  if (r.term_f === qJa || r.reading_f === qJa) [s, via] = [1000, 'ja'];
  else if (g && (g === en.q || core === en.q)) [s, via] = [900, 'gloss'];
  else if (g && syn?.words.includes(core)) [s, via] = [890, 'gloss'];
  else if (g && en.word.test(g)) [s, via] = [750, 'gloss'];
  else if (g && syn?.word.test(g)) [s, via] = [740, 'gloss'];
  else if (r.term_f?.startsWith(qJa) || r.reading_f?.startsWith(qJa)) [s, via] = [600, 'ja'];
  else if (g && en.prefix.test(g)) [s, via] = [500, 'gloss'];
  else if (r.term_f?.includes(qJa) || r.reading_f?.includes(qJa)) [s, via] = [300, 'ja'];
  else if (g && g.includes(en.q)) [s, via] = [200, 'gloss'];
  else [s, via] = [100, 'raw']; // matched only in raw text

  if (r.kind === 'sentence') s -= SENTENCE_PENALTY;
  if (via === 'gloss') s += brevityBonus(core);
  s += Math.min(r.occurrence_count ?? 1, 10);
  if (r.last_seen && now.getTime() - Date.parse(r.last_seen) < 90 * 86400e3) s += 5;
  return { score: s, via };
}

interface GrammarPointRow {
  slug: string; title: string; description: string;
  source: string; title_f: string; desc_f: string;
}

/** The page tiers, shared with vault notes (src/notes/store.ts). */
export function scoreGrammarPoint(
  r: Pick<GrammarPointRow, 'slug' | 'title_f' | 'desc_f'>,
  qJa: string,
  en: EnMatcher,
): number {
  if (r.title_f === qJa) return 1000;
  if (r.title_f.startsWith(qJa) || r.title_f.startsWith('〜' + qJa)) return 600;
  if (r.slug === en.q) return 600;
  if (r.slug.includes(en.q)) return 450;
  if (r.title_f.includes(qJa)) return 400;
  if (en.word.test(r.desc_f)) return 300; // whole word in the description
  return 150; // substring of a description word ("mom" in "moment")
}

function searchGrammarPoints(
  db: DatabaseSync,
  qJa: string,
  en: EnMatcher,
): SearchResultWord[] {
  const likeJa = `%${escapeLike(qJa)}%`;
  const likeEn = `%${escapeLike(en.q)}%`;
  const rows = db
    .prepare(
      `SELECT slug, title, description, source, title_f, desc_f FROM grammar_points
       WHERE title_f LIKE @ja ESCAPE '\\'
          OR slug LIKE @en ESCAPE '\\'
          OR desc_f LIKE @en ESCAPE '\\'`,
    )
    .all({ ja: likeJa, en: likeEn }) as unknown as GrammarPointRow[];
  return rows.map((r) => ({
    normTerm: null,
    term: r.title,
    reading: null,
    gloss: r.description,
    kind: 'grammar-point',
    occurrenceCount: 0,
    lessonCount: 0,
    sources: [
      { sourceType: 'reference', sourceRef: r.source === 'lessons' ? 'Custom' : 'Tofugu' },
    ],
    score: scoreGrammarPoint(r, qJa, en),
    slug: r.slug,
  }));
}

/**
 * Words with a textbook entry in the named textbook, mapped to
 * their lowest chapter within that textbook (null when no chapter is known).
 * LIKE only narrows the rows; textbookOf is the authority on membership.
 */
export function textbookWords(db: DatabaseSync, name: string): Map<string, number | null> {
  const rows = db
    .prepare(
      `SELECT norm_term, source_ref FROM entries
       WHERE source_type IN (${TEXTBOOK_SOURCES_SQL}) AND norm_term IS NOT NULL
         AND (source_ref = @name OR source_ref LIKE @prefix ESCAPE '\\')`,
    )
    .all({ name, prefix: `${escapeLike(name)} %` }) as { norm_term: string; source_ref: string }[];
  const words = new Map<string, number | null>();
  for (const r of rows) {
    if (textbookOf(r.source_ref) !== name) continue;
    const ch = chapterOf(r.source_ref);
    const cur = words.get(r.norm_term);
    if (cur === undefined) words.set(r.norm_term, ch);
    else if (ch !== null && (cur === null || ch < cur)) words.set(r.norm_term, ch);
  }
  return words;
}

/** Result order: best score, then the word seen in more lessons, then the shorter term. */
export function compareResults(a: SearchResultWord, b: SearchResultWord): number {
  return b.score - a.score || b.lessonCount - a.lessonCount || a.term.length - b.term.length;
}

export function search(
  db: DatabaseSync,
  q: string,
  kind = 'all',
  now = new Date(),
  textbook: string | null = null,
): SearchResultWord[] {
  const qJa = foldForSearch(q);
  const qEn = q.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
  if (!qJa) return [];
  const en = enMatcher(qEn);
  const syn = synonymMatcher(qEn);

  const likeJa = `%${escapeLike(qJa)}%`;
  const likeEn = `%${escapeLike(qEn)}%`;
  // Synonym rows must come back from SQL too; one LIKE per synonym word.
  const synParams: Record<string, string> = {};
  (syn?.words ?? []).forEach((w, i) => (synParams[`syn${i}`] = `%${escapeLike(w)}%`));
  const synClauses = Object.keys(synParams)
    .map((k) => `OR e.gloss_f LIKE @${k} ESCAPE '\\'`)
    .join('\n           ');
  const rows = db
    .prepare(
      `SELECT e.id, e.term, e.reading, e.gloss, e.raw, e.kind, e.source_type, e.source_ref,
              e.norm_term, e.term_f, e.reading_f, e.gloss_f,
              w.term AS w_term, w.reading AS w_reading, w.gloss AS w_gloss,
              w.occurrence_count, w.lesson_count, w.sources, w.last_seen
       FROM entries e
       LEFT JOIN words w ON w.norm_term = e.norm_term
       WHERE (@kind = 'all' OR e.kind = @kind)
         AND (e.term_f LIKE @ja ESCAPE '\\'
           OR e.reading_f LIKE @ja ESCAPE '\\'
           OR e.gloss_f LIKE @en ESCAPE '\\'
           OR e.raw_f LIKE @ja ESCAPE '\\'
           ${synClauses})`,
    )
    .all({ kind, ja: likeJa, en: likeEn, ...synParams }) as unknown as Row[];

  const inBook = textbook === null ? null : textbookWords(db, textbook);
  const best = new Map<string, { row: Row; score: number; via: Via }>();
  for (const r of rows) {
    if (inBook && !(r.norm_term !== null && inBook.has(r.norm_term))) continue;
    const key = r.norm_term ?? `#${r.id}`;
    const { score, via } = scoreRow(r, qJa, en, syn, now);
    const cur = best.get(key);
    if (!cur || score > cur.score) best.set(key, { row: r, score, via });
  }

  const wordResults = [...best.values()].map(({ row, score, via }) => ({
    normTerm: row.norm_term,
    term: row.w_term ?? row.term ?? row.raw,
    reading: row.w_reading ?? row.reading,
    // When the hit was in this occurrence's gloss, show that gloss: the
    // canonical one (from another occurrence) may not contain the query at all.
    gloss: via === 'gloss' ? (row.gloss ?? row.w_gloss) : (row.w_gloss ?? row.gloss),
    kind: row.kind,
    occurrenceCount: row.occurrence_count ?? 1,
    lessonCount: row.lesson_count ?? (row.source_type === 'lesson' ? 1 : 0),
    sources: row.sources
      ? (JSON.parse(row.sources) as { sourceType: string; sourceRef: string }[])
      : [{ sourceType: row.source_type, sourceRef: row.source_ref }],
    score,
  }));

  const grammarResults =
    textbook === null && (kind === 'all' || kind === 'grammar')
      ? searchGrammarPoints(db, qJa, en) : [];

  return [...wordResults, ...grammarResults].sort(compareResults).slice(0, 50);
}
