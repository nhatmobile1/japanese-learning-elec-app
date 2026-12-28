import type { GrammarContentBlock } from '../grammar/types.js';
import { extractReading, foldForSearch, hasKanji, stripReadings } from '../lib/japanese.js';
import type { SearchResultWord } from '../search.js';

/** One of the ・-separated forms a cell's first line holds. */
interface Alternative {
  term: string;
  readings: string[];
  /** The folded term, as written and without outer tildes, and readings: what exact and prefix matching compare against. */
  keys: string[];
}

export interface ChartCell {
  table: number; // among the page's tables
  row: number | null; // among body rows; null for a header cell
  col: number;
  grid: boolean;
  headword: string;
  alternatives: Alternative[];
  english: string; // the whole cell, for whole-word matching
  folded: string; // the whole cell, for substring matching
  /** Gloss of a header or grid hit; other body hits take theirs from the rest of the row. */
  context: string;
}

const BREAK_RE = /<br\s*\/?>/i;
const MARKUP_RE = /\*|`/g;
// Separators outside parentheses: inside them they divide readings, not forms.
const ALTERNATIVE_RE = /(?:・|／| \/ )(?![^（）]*）)/;
const READING_CHOICE_RE = /（([^（）]*(?:・|／| \/ )[^（）]*)）/;
const READING_SEPARATOR_RE = /・|／| \/ /;

const OUTER_TILDES_RE = /^[〜～]+|[〜～]+$/g;

const plain = (s: string) => s.replace(MARKUP_RE, '').trim();
const headwordOf = (cell: string) => stripReadings(plain(cell.split(BREAK_RE)[0])).trim();
const foldEnglish = (s: string) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

/** Every kana reading of a form; `日（にち・か）` has two. */
function readingsOf(form: string): string[] {
  const choice = form.match(READING_CHOICE_RE);
  if (choice) {
    return choice[1].split(READING_SEPARATOR_RE).flatMap((r) => readingsOf(form.replace(choice[0], `（${r}）`)));
  }
  const reading = extractReading(form);
  return reading ? [reading] : [];
}

function alternativesOf(cell: string): Alternative[] {
  return plain(cell.split(BREAK_RE)[0])
    .split(ALTERNATIVE_RE)
    .map((form) => {
      const term = stripReadings(form).trim();
      // `〜ている` is looked up as `ている`; a tilde would also stop a reading from being extracted.
      const bare = form.trim().replace(OUTER_TILDES_RE, '');
      const readings = hasKanji(term) ? readingsOf(bare) : [];
      const keys = [term, stripReadings(bare).trim(), ...readings].map(foldForSearch).filter(Boolean);
      return { term, readings, keys };
    })
    .filter((a) => a.term);
}

export function chartCells(blocks: GrammarContentBlock[]): ChartCell[] {
  const cells: ChartCell[] = [];
  let heading = '';
  let table = 0;

  for (const block of blocks) {
    if (block.type === 'heading') heading = plain(block.text ?? '');
    if (block.type !== 'table' || !block.rows?.length) continue;
    const [header, ...body] = block.rows;
    const grid = !header[0]?.trim();

    const add = (text: string, row: number | null, col: number, context: string) => {
      const full = plain(text.split(BREAK_RE).join(' '));
      if (!full) return;
      cells.push({
        table, row, col, grid, context,
        headword: headwordOf(text),
        alternatives: alternativesOf(text),
        english: foldEnglish(full),
        folded: foldForSearch(full),
      });
    };

    header.forEach((text, col) => add(text, null, col, heading));
    body.forEach((line, row) => {
      line.forEach((text, col) => {
        // A grid's first column labels its rows and is not searchable.
        if (grid && col === 0) return;
        const context = grid ? [headwordOf(header[col] ?? ''), headwordOf(line[0])].filter(Boolean).join(' · ') : '';
        add(text, row, col, context);
      });
    });
    table++;
  }
  return cells;
}

const EXACT = 1000;
const WORD = 750;
const PREFIX = 600;
const ALL_WORDS = 500;
const SUBSTRING = 300;
const MAX_HITS = 3;

const LATIN_RE = /[a-z]/;
const PUNCTUATION_RE = /^[\p{P}\p{S}]+$/u;
const JAPANESE_RE = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}々〆]/u;
const NON_WORD = '[^\\p{L}\\p{N}-]';

/** Matches `text` as a whole word or phrase, a word being a run of letters/digits/hyphens. */
function wholeWord(text: string): RegExp {
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|${NON_WORD})${escaped}($|${NON_WORD})`, 'u');
}

interface Query {
  folded: string;
  single: boolean; // one character: exact tier only
  phrase: RegExp | null; // null unless the query is English
  words: RegExp[]; // empty unless the query is two or more English words
}

function parseQuery(q: string): Query | null {
  const folded = foldForSearch(q);
  if (!folded || PUNCTUATION_RE.test(folded)) return null;
  const english = foldEnglish(q);
  const words = english.split(' ');
  return {
    folded,
    single: [...folded].length === 1,
    phrase: LATIN_RE.test(english) ? wholeWord(english) : null,
    words: words.length > 1 && words.every((w) => LATIN_RE.test(w)) ? words.map(wholeWord) : [],
  };
}

function cellScore(cell: ChartCell, query: Query): number {
  const keys = cell.alternatives.flatMap((a) => a.keys);
  if (keys.includes(query.folded)) return EXACT;
  if (query.single) return 0;
  if (query.phrase?.test(cell.english)) return WORD;
  if (keys.some((k) => k.startsWith(query.folded))) return PREFIX;
  return cell.folded.includes(query.folded) ? SUBSTRING : 0;
}

interface Hit {
  cell: ChartCell;
  score: number;
}

/** Best hit of each header cell and each body row; `rows` maps a row to its cells in column order. */
function pageHits(rows: ChartCell[][], query: Query): Hit[] {
  const hits: Hit[] = [];
  for (const cells of rows) {
    if (cells[0].row === null) {
      hits.push(...cells.map((cell) => ({ cell, score: cellScore(cell, query) })).filter((h) => h.score));
      continue;
    }
    let best: Hit | null = null;
    for (const cell of cells) {
      const score = cellScore(cell, query);
      if (score > (best?.score ?? 0)) best = { cell, score };
    }
    const spread =
      !query.single && query.words.length > 0 && query.words.every((w) => cells.some((c) => w.test(c.english)));
    if (spread && (best?.score ?? 0) < ALL_WORDS) {
      best = { cell: cells.find((c) => query.words.some((w) => w.test(c.english)))!, score: ALL_WORDS };
    }
    if (best) hits.push(best);
  }
  // An exact answer on the page makes its looser matches noise; whole words stay.
  return hits.some((h) => h.score === EXACT) ? hits.filter((h) => h.score >= WORD) : hits;
}

function groupRows(cells: ChartCell[]): Map<string, ChartCell[]> {
  const rows = new Map<string, ChartCell[]>();
  for (const cell of cells) {
    const key = `${cell.table}:${cell.row}`;
    const row = rows.get(key);
    if (row) row.push(cell);
    else rows.set(key, [cell]);
  }
  return rows;
}

function toResult(
  page: { slug: string; title: string },
  { cell, score }: Hit,
  row: ChartCell[],
  query: Query,
): SearchResultWord {
  const header = cell.row === null;
  const plainRow = !header && !cell.grid;
  const shown =
    plainRow && !JAPANESE_RE.test(cell.headword) ? (row.find((c) => JAPANESE_RE.test(c.headword)) ?? cell) : cell;
  const matched =
    shown.alternatives.find((a) => a.keys.includes(query.folded)) ??
    shown.alternatives.find((a) => a.keys.some((k) => k.includes(query.folded))) ??
    shown.alternatives[0];
  const gloss = plainRow
    ? row.filter((c) => c !== shown).map((c) => c.headword).filter(Boolean).join(' · ')
    : cell.context;

  return {
    normTerm: null,
    term: matched?.term ?? shown.headword,
    reading: matched?.readings.find((r) => foldForSearch(r) === query.folded) ?? matched?.readings[0] ?? null,
    gloss: gloss || null,
    kind: 'chart-row',
    occurrenceCount: 0,
    lessonCount: 0,
    sources: [{ sourceType: 'reference', sourceRef: page.title }],
    score,
    slug: page.slug,
    anchor: { table: cell.table, row: cell.row, col: plainRow ? null : cell.col },
  };
}

export function searchChartRows(
  pages: { slug: string; title: string; cells: ChartCell[] }[],
  q: string,
): SearchResultWord[] {
  const query = parseQuery(q);
  if (!query) return [];

  return pages
    .flatMap((page) => {
      const rows = groupRows(page.cells);
      return pageHits([...rows.values()], query).map((hit) => ({
        page,
        hit,
        row: rows.get(`${hit.cell.table}:${hit.cell.row}`)!,
      }));
    })
    .sort(
      (a, b) =>
        b.hit.score - a.hit.score ||
        a.page.title.localeCompare(b.page.title, 'ja') ||
        a.hit.cell.table - b.hit.cell.table ||
        (a.hit.cell.row ?? -1) - (b.hit.cell.row ?? -1) ||
        a.hit.cell.col - b.hit.cell.col,
    )
    .slice(0, MAX_HITS)
    .map(({ page, hit, row }) => toResult(page, hit, row, query));
}
