/** Pure view models: server responses → list rows, groups and occurrence labels. */
import type {
  ChartAnchor,
  Entry,
  GrammarPointSummary,
  SearchResultWord,
  SongSummary,
  WordResponse,
} from '../types';
import { cleanGloss, formatDate, formatMonth, isIsoDate, isTextbookSource, sourceLabel, splitLine, textbookTags } from './content';
import { baseText, headword, type RubySegment } from './furigana';
import { jishoUrl, obsidianUrl } from './request';

export interface WordRef {
  normTerm: string | null;
  term: string;
  reading: string | null;
  gloss: string | null;
  kind: string;
  sources: { sourceType: string; sourceRef: string }[];
  lessonCount: number;
}
/** The reference a word page opens from: only these fields of `w`, whatever else it carries. */
export function wordRef(w: WordRef): WordRef {
  return {
    normTerm: w.normTerm,
    term: w.term,
    reading: w.reading,
    gloss: w.gloss,
    kind: w.kind,
    sources: w.sources,
    lessonCount: w.lessonCount,
  };
}

export type OpenItem =
  | { type: 'word'; word: WordRef }
  | { type: 'grammar-point'; slug: string; anchor?: ChartAnchor }
  | { type: 'song'; slug: string };

export function openKey(o: OpenItem): string {
  if (o.type === 'word') return 'w:' + (o.word.normTerm ?? o.word.term);
  if (o.type === 'song') return 's:' + o.slug;
  if (!o.anchor) return 'g:' + o.slug;
  const { table, row, col } = o.anchor;
  return `g:${o.slug}#${table}.${row ?? 'h'}.${col ?? 'x'}`;
}

export interface ListRow {
  key: string;
  open: OpenItem;
  term: string;
  reading: string | null;
  gloss: string;
  tag: string | null;
  meta: string | null;
  level: string | null;
  lesson: boolean;
  /** Marks a row that comes from the owner's notes: a chart hit or a note page. */
  noteTag: string | null;
  long: boolean;
}
export interface ListGroup {
  title: string | null;
  rows: ListRow[];
}

const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const LONG_TERM = 9;

const NOTE_PAGE_TAG = 'Your notes';

function wordMeta(r: SearchResultWord): string | null {
  if (r.lessonCount > 1) return `${r.lessonCount} lessons`;
  if (r.lessonCount === 1) {
    const d = r.sources.find((s) => s.sourceType === 'lesson' && isIsoDate(s.sourceRef));
    return d ? formatMonth(d.sourceRef) : '1 lesson';
  }
  return null;
}

/** A search hit only says it is a note page through its slug: no bundled guide slug starts with `note-`. */
function searchNoteTag(r: SearchResultWord): string | null {
  if (r.kind === 'chart-row') return 'Chart';
  return r.kind === 'grammar-point' && r.slug?.startsWith('note-') ? NOTE_PAGE_TAG : null;
}

export function wordRow(r: SearchResultWord): ListRow {
  const open: OpenItem =
    (r.kind === 'grammar-point' || r.kind === 'chart-row') && r.slug
      ? { type: 'grammar-point', slug: r.slug, ...(r.anchor && { anchor: r.anchor }) }
      : { type: 'word', word: wordRef(r) };
  const tags = textbookTags(r.sources);
  const hw = headword(r.term, r.reading, LONG_TERM);
  return {
    key: openKey(open),
    open,
    term: hw.base,
    reading: hw.reading,
    gloss: r.kind === 'chart-row' ? (r.gloss ?? '') : cleanGloss(r.gloss).text,
    tag: tags.length ? tags[0] + (tags.length > 1 ? ` +${tags.length - 1}` : '') : null,
    // A chart hit says which page it is on.
    meta: r.kind === 'chart-row' ? (r.sources[0]?.sourceRef ?? null) : wordMeta(r),
    level: null,
    lesson: false,
    noteTag: searchNoteTag(r),
    long: hw.long,
  };
}

export function sentenceRow(e: Entry): ListRow {
  const parts = splitLine(e.raw);
  const term = e.term ?? parts.ja;
  const open: OpenItem = {
    type: 'word',
    word: {
      normTerm: e.norm_term,
      term,
      reading: e.reading,
      gloss: e.gloss,
      kind: e.kind,
      sources: [{ sourceType: e.source_type, sourceRef: e.source_ref }],
      lessonCount: e.source_type === 'lesson' ? 1 : 0,
    },
  };
  return {
    key: 'e' + e.id,
    open,
    term,
    reading: e.reading && e.reading !== term ? e.reading : null,
    gloss: cleanGloss(e.gloss ?? parts.en).text,
    tag: null,
    meta: isIsoDate(e.source_ref) ? formatDate(e.source_ref) : null,
    level: null,
    lesson: false,
    noteTag: null,
    long: term.length > LONG_TERM,
  };
}

export function grammarRow(p: GrammarPointSummary): ListRow {
  const open: OpenItem = { type: 'grammar-point', slug: p.slug };
  return {
    key: openKey(open),
    open,
    term: p.title,
    reading: null,
    gloss: p.description,
    tag: null,
    meta: null,
    level: p.jlptLevel,
    lesson: p.source === 'lessons',
    noteTag: p.source === 'notes' ? NOTE_PAGE_TAG : null,
    long: p.title.length > LONG_TERM,
  };
}

export function songRow(s: SongSummary): ListRow {
  const open: OpenItem = { type: 'song', slug: s.slug };
  return {
    key: openKey(open),
    open,
    term: s.title,
    reading: s.titleReading !== s.title ? s.titleReading : null,
    gloss: s.artist === null ? '' : baseText(s.artist),
    tag: null,
    meta: s.wordCount === 0 ? null : s.wordCount === 1 ? '1 word' : `${s.wordCount} words`,
    level: null,
    lesson: false,
    noteTag: null,
    long: s.title.length > LONG_TERM,
  };
}

export const CHARTS_GROUP = 'Charts';

const SEARCH_GROUPS: { title: string; kinds: string[] }[] = [
  { title: CHARTS_GROUP, kinds: ['chart-row'] },
  { title: 'Words', kinds: ['vocab', 'grammar'] },
  { title: 'Grammar guide', kinds: ['grammar-point'] },
  { title: 'Sentences', kinds: ['sentence'] },
];

export function groupSearch(results: SearchResultWord[]): ListGroup[] {
  return SEARCH_GROUPS.map((g) => ({
    title: g.title,
    rows: results.filter((r) => g.kinds.includes(r.kind)).map(wordRow),
  })).filter((g) => g.rows.length > 0);
}

/** The row that opens when results arrive. Charts never open by themselves unless there is nothing else. */
export function defaultOpen(groups: ListGroup[]): OpenItem | null {
  const group = groups.find((g) => g.title !== CHARTS_GROUP) ?? groups[0];
  return group?.rows[0]?.open ?? null;
}

/** Split "Genki L07" into textbook "Genki" and chapter order (G = 0, L7 = 7). */
function parseChapter(ref: string): { book: string; chapter: number } | null {
  const m = /^(.*\S)\s+(?:L0*(\d+)|(G))$/.exec(ref);
  if (!m) return null;
  return { book: m[1], chapter: m[3] ? 0 : Number(m[2]) };
}

function chapterTitle(n: number): string {
  return n === 0 ? 'Greetings' : `Lesson ${n}`;
}

function pushGrouped(groups: ListGroup[], title: string, row: ListRow): void {
  const last = groups[groups.length - 1];
  if (last && last.title === title) last.rows.push(row);
  else groups.push({ title, rows: [row] });
}

export function groupByChapter(results: SearchResultWord[], textbook: string | null): ListGroup[] {
  const groups: ListGroup[] = [];
  for (const r of results) {
    const row = wordRow(r);
    let title: string;
    if (textbook) {
      const chapters = r.sources
        .filter((s) => s.sourceType !== 'lesson')
        .map((s) => parseChapter(s.sourceRef))
        .filter((c): c is { book: string; chapter: number } => c !== null && c.book === textbook)
        .map((c) => c.chapter);
      title = chapters.length ? chapterTitle(Math.min(...chapters)) : 'Other';
    } else {
      title = textbookTags(r.sources)[0] ?? 'Not in a textbook';
    }
    pushGrouped(groups, title, row);
  }
  return groups;
}

export function groupByMonth(entries: Entry[]): ListGroup[] {
  const groups: ListGroup[] = [];
  for (const e of entries) {
    const m = /^(\d{4})-(\d{2})/.exec(e.source_ref);
    const title = m ? `${FULL_MONTHS[Number(m[2]) - 1]} ${m[1]}` : 'Undated';
    pushGrouped(groups, title, sentenceRow(e));
  }
  return groups;
}

export type OccurrenceRef =
  | { kind: 'date'; text: string }
  | { kind: 'tag'; text: string; section: string | null };

export function occurrenceRef(e: Pick<Entry, 'source_type' | 'source_ref' | 'section'>): OccurrenceRef {
  if (e.source_type === 'lesson' && isIsoDate(e.source_ref)) {
    return { kind: 'date', text: formatDate(e.source_ref) };
  }
  const section = e.section ? e.section.split(' (')[0].trim() || null : null;
  // Only a textbook's chapter is shortened: a song or note title is shown as typed.
  const text = isTextbookSource(e.source_type) ? sourceLabel(e.source_ref) : e.source_ref;
  return { kind: 'tag', text, section };
}

function isPlain(e: Entry, term: string): boolean {
  if ((e.children && e.children.length > 0) || e.parent) return false;
  const ja = splitLine(e.raw).ja.replace(/（[^）]*）/g, '').replace(/\s+/g, '');
  return ja === term;
}

export function foldLessons(term: string, lessons: Entry[]): { folded: boolean; dates: string[]; notes: Entry[] } {
  const plain = lessons.filter((e) => isPlain(e, term));
  if (plain.length <= 2) return { folded: false, dates: [], notes: lessons };
  return {
    folded: true,
    dates: plain.map((e) => e.source_ref),
    notes: lessons.filter((e) => !isPlain(e, term)),
  };
}

/**
 * Textbook lines for a word page: one per label and meaning, so a lesson that lists a word twice with different meanings shows both.
 * Textbooks stay in the order first met; within one, lessons go by number, after any chapter without one (Greetings).
 * Lines of one chapter stay as they came.
 */
export function distinctTextbook(occurrences: Entry[]): Entry[] {
  const seen = new Set<string>();
  const books: string[] = [];
  const out: { e: Entry; book: number; chapter: number }[] = [];
  for (const e of occurrences) {
    if (!isTextbookSource(e.source_type)) continue;
    const key = JSON.stringify([sourceLabel(e.source_ref), cleanGloss(e.gloss).text]);
    if (seen.has(key)) continue;
    seen.add(key);
    const parsed = parseChapter(e.source_ref);
    const name = parsed?.book ?? e.source_ref;
    if (!books.includes(name)) books.push(name);
    out.push({ e, book: books.indexOf(name), chapter: parsed?.chapter ?? 0 });
  }
  return out.sort((a, b) => a.book - b.book || a.chapter - b.chapter).map((line) => line.e);
}

/** Where a word is in the notes: lessons newest first, then other notes, then textbook chapters, each place once. */
export function notePlaces(occurrences: Entry[]): { label: string; file: string }[] {
  const lessons = occurrences
    .filter((e) => e.source_type === 'lesson')
    .sort((a, b) => (a.source_ref < b.source_ref ? 1 : a.source_ref > b.source_ref ? -1 : 0));
  const others = occurrences.filter((e) => e.source_type !== 'lesson' && !isTextbookSource(e.source_type));
  const textbook = occurrences.filter((e) => isTextbookSource(e.source_type));
  const seen = new Set<string>();
  const places: { label: string; file: string }[] = [];
  for (const { source_type: type, source_ref: ref, file } of [...lessons, ...others, ...textbook]) {
    const key = JSON.stringify([file, ref]);
    if (seen.has(key)) continue;
    seen.add(key);
    const label = isIsoDate(ref) ? formatDate(ref) : isTextbookSource(type) ? sourceLabel(ref) : ref;
    places.push({ label, file });
  }
  return places;
}

export interface SongOccurrence {
  entry: Entry;
  slug: string | null;
}

/** A word's lines from songs: by song title in Japanese order, then file, then line; each with its song's address, null when that song has no page. */
export function songLines(occurrences: Entry[], songs: WordResponse['songs']): SongOccurrence[] {
  return occurrences
    .filter((e) => e.source_type === 'song')
    .sort((a, b) => a.source_ref.localeCompare(b.source_ref, 'ja') || a.file.localeCompare(b.file) || a.line - b.line)
    .map((entry) => ({ entry, slug: songs?.find((s) => s.file === entry.file)?.slug ?? null }));
}

export interface MarkGroup {
  hit: boolean;
  segs: RubySegment[];
}

/**
 * Highlight literal occurrences of `term` in a furigana line. Matching runs over the
 * concatenated base text, so a term split across ruby segments (食 / べ / 物) is still found.
 * Plain segments are cut at the match edges; a ruby segment the match touches is marked whole,
 * ruby included. Consecutive pieces with the same state form one group.
 */
export function markRuby(segs: RubySegment[], term: string): MarkGroup[] {
  const text = segs.map((s) => s.base).join('');
  const hits: [number, number][] = [];
  if (term) {
    for (let j = text.indexOf(term); j >= 0; j = text.indexOf(term, j + term.length)) hits.push([j, j + term.length]);
  }
  const hitAt = (i: number): boolean => hits.some(([a, b]) => i >= a && i < b);
  const groups: MarkGroup[] = [];
  const add = (seg: RubySegment, hit: boolean): void => {
    const last = groups[groups.length - 1];
    if (last && last.hit === hit) last.segs.push(seg);
    else groups.push({ hit, segs: [seg] });
  };
  let pos = 0;
  for (const seg of segs) {
    const start = pos;
    const end = pos + seg.base.length;
    pos = end;
    if (seg.ruby !== undefined) {
      add(seg, hits.some(([a, b]) => a < end && b > start));
      continue;
    }
    let i = start;
    while (i < end) {
      const hit = hitAt(i);
      let k = i + 1;
      while (k < end && hitAt(k) === hit) k++;
      add({ base: text.slice(i, k) }, hit);
      i = k;
    }
  }
  return groups;
}

export function sourceFile(occurrences: Entry[]): string | null {
  const lessons = occurrences
    .filter((e) => e.source_type === 'lesson')
    .sort((a, b) => (a.source_ref < b.source_ref ? 1 : a.source_ref > b.source_ref ? -1 : 0));
  if (lessons.length) return lessons[0].file;
  const tb = occurrences.find((e) => e.source_type !== 'lesson');
  return tb ? tb.file : null;
}

/**
 * The open item's external links (design §7.1), null where the action cannot apply: only an open
 * word has them, and its note needs the loaded word, a vault path and a source file. The toolbar
 * buttons are disabled, and the Word menu items do nothing, exactly when these are null.
 */
export function itemLinks(
  open: OpenItem | null,
  word: WordResponse | null,
  vaultPath: string | null,
): { jisho: string | null; note: string | null } {
  if (open?.type !== 'word') return { jisho: null, note: null };
  const lookup = baseText(open.word.term);
  const file = word ? sourceFile(word.occurrences) : null;
  return { jisho: lookup ? jishoUrl(lookup) : null, note: vaultPath && file ? obsidianUrl(vaultPath, file) : null };
}
