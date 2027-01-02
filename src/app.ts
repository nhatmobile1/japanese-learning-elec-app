import { Hono, type HonoRequest } from 'hono';
import type { DatabaseSync } from 'node:sqlite';
import type { ChoiceStore } from './dict/choices.js';
import { matchWord } from './dict/match.js';
import { hasOwnExample, wordReference } from './dict/present.js';
import type { Reference } from './dict/reference.js';
import { ReviewIndex } from './dict/review.js';
import type { WordReference } from './dict/types.js';
import { search, textbookWords } from './search.js';
import { loadGrammarContent, SLUG_RE } from './grammar/load.js';
import { titleMatchesTerm } from './grammar/match.js';
import { TEXTBOOK_SOURCES_SQL, textbookOf } from './lib/textbook.js';
import { mergeNoteHits } from './notes/merge.js';
import type { NoteStore } from './notes/store.js';
import { isThisMachine } from './peer.js';
import type { SongStore } from './songs/store.js';

export interface AppOptions {
  grammarDataPath?: string | null;
  vaultPath?: string | null;
  notes?: NoteStore | null;
  songs?: SongStore | null;
  reference?: Reference | null;
  choices?: ChoiceStore | null;
  /** The configured bind address, allowed as a host for writes beside the local ones. */
  host?: string;
}

const ENTRY_COLUMNS =
  'id, term, reading, gloss, raw, kind, source_type, source_ref, section, file, line, parent_id, norm_term';

// The same columns, qualified for a self-join on entries.
const NESTED_COLUMNS = ENTRY_COLUMNS.split(', ').map((col) => `e.${col}`).join(', ');

const PAGE_SIZE = 100;

const JLPT_ORDER: Record<string, number> = { N5: 0, N4: 1, N3: 2, N2: 3, N1: 4 };

// NULLS-LAST orderings; norm_term as the final tiebreaker keeps paging stable.
const WORD_SORTS: Record<string, string> = {
  recent: 'last_seen IS NULL, last_seen DESC, occurrence_count DESC, norm_term',
  reading: 'reading_sort IS NULL, reading_sort, norm_term',
  frequency: 'lesson_count DESC, occurrence_count DESC, norm_term',
  chapter: 'chapter_sort IS NULL, chapter_sort, reading_sort IS NULL, reading_sort, norm_term',
};

interface WordRow {
  norm_term: string;
  term: string;
  reading: string | null;
  gloss: string | null;
  kind: string;
  occurrence_count: number;
  lesson_count: number;
  sources: string;
}

interface GrammarRow {
  slug: string;
  title: string;
  description: string;
  categories: string;
  source: string;
  jlpt_level: string | null;
}

function wordToResult(w: WordRow) {
  return {
    normTerm: w.norm_term,
    term: w.term,
    reading: w.reading,
    gloss: w.gloss,
    kind: w.kind,
    occurrenceCount: w.occurrence_count,
    lessonCount: w.lesson_count,
    sources: JSON.parse(w.sources) as { sourceType: string; sourceRef: string }[],
    score: 0,
  };
}

function grammarRowToResult(r: GrammarRow) {
  return {
    slug: r.slug,
    title: r.title,
    description: r.description,
    categories: JSON.parse(r.categories) as string[],
    source: r.source,
    jlptLevel: r.jlpt_level,
  };
}

function textbookCounts(db: DatabaseSync): { name: string; count: number }[] {
  const rows = db
    .prepare(
      `SELECT DISTINCT e.norm_term AS norm_term, e.source_ref AS source_ref
       FROM entries e JOIN words w ON w.norm_term = e.norm_term AND w.kind = 'vocab'
       WHERE e.source_type IN (${TEXTBOOK_SOURCES_SQL})`,
    )
    .all() as { norm_term: string; source_ref: string }[];
  const byBook = new Map<string, Set<string>>();
  for (const r of rows) {
    const name = textbookOf(r.source_ref);
    if (!byBook.has(name)) byBook.set(name, new Set());
    byBook.get(name)!.add(r.norm_term);
  }
  return [...byBook]
    .map(([name, terms]) => ({ name, count: terms.size }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** Clamped so page * PAGE_SIZE stays a safe SQLite integer (bounded OFFSET). */
function pageNumber(value: string | undefined): number {
  return Math.min(1_000_000, Math.max(0, Math.trunc(Number(value) || 0)));
}

/** What the notes hold about a word: its lines, and the other lines that mention it. */
function wordNotes(db: DatabaseSync, normTerm: string) {
  const word = db.prepare('SELECT * FROM words WHERE norm_term = ?').get(normTerm) as unknown as WordRow | undefined;
  const parents = db
    .prepare(
      `SELECT ${ENTRY_COLUMNS} FROM entries WHERE norm_term = ? AND parent_id IS NULL
       ORDER BY source_type, source_ref DESC`,
    )
    .all(normTerm) as { id: number }[];
  // Nested lines (an example phrase under a vocab bullet) are searchable too,
  // so they must resolve here; each carries its parent line for context.
  const nested = db
    .prepare(
      `SELECT ${NESTED_COLUMNS}, p.id AS parent_row_id, p.raw AS parent_raw, p.source_ref AS parent_source_ref
       FROM entries e JOIN entries p ON p.id = e.parent_id
       WHERE e.norm_term = ? ORDER BY e.source_type, e.source_ref DESC`,
    )
    .all(normTerm) as (Record<string, unknown> & {
      parent_row_id: number; parent_raw: string; parent_source_ref: string;
    })[];

  const childStmt = db.prepare(
    `SELECT ${ENTRY_COLUMNS} FROM entries WHERE parent_id = ? ORDER BY line`,
  );
  const occurrences = [
    ...parents.map((p) => ({ ...p, children: childStmt.all(p.id), parent: null })),
    ...nested.map(({ parent_row_id, parent_raw, parent_source_ref, ...e }) => ({
      ...e,
      children: [],
      parent: { id: parent_row_id, raw: parent_raw, source_ref: parent_source_ref },
    })),
  ];
  const mentions = db
    .prepare(
      `SELECT ${ENTRY_COLUMNS} FROM entries
       WHERE raw_f LIKE ? ESCAPE '\\' AND (norm_term IS NULL OR norm_term != ?)
       ORDER BY source_ref DESC LIMIT 100`,
    )
    .all(`%${normTerm.replace(/[\\%_]/g, (ch) => '\\' + ch)}%`, normTerm) as { kind: string; parent_id: number | null }[];
  return { word: word ?? null, occurrences, mentions };
}

/** The songs a word is in, by file: two songs can share a title. A file without a page is left out. */
function songsOf(db: DatabaseSync, songs: SongStore, normTerm: string) {
  const rows = db
    .prepare("SELECT DISTINCT file FROM entries WHERE norm_term = ? AND source_type = 'song' ORDER BY file")
    .all(normTerm) as { file: string }[];
  return rows.flatMap(({ file }) => {
    const page = songs.byFile(file);
    return page ? [{ file, slug: page.slug, title: page.title }] : [];
  });
}

/** A song's top-level word lines in line order, each with its word as list rows carry it. */
function songWords(db: DatabaseSync, file: string) {
  const lines = db
    .prepare(
      `SELECT id, raw, gloss, kind, norm_term FROM entries
       WHERE file = ? AND parent_id IS NULL AND kind IN ('vocab', 'grammar') ORDER BY line`,
    )
    .all(file) as { id: number; raw: string; gloss: string | null; kind: string; norm_term: string | null }[];
  const wordStmt = db.prepare('SELECT * FROM words WHERE norm_term = ?');
  return lines.map(({ norm_term, ...line }) => {
    const word = norm_term === null ? undefined : (wordStmt.get(norm_term) as unknown as WordRow | undefined);
    return { ...line, word: word ? wordToResult(word) : null };
  });
}

/**
 * True when a write comes from the app's own page. The host check stops a site whose name was
 * pointed at this machine; the origin check stops any other site's page.
 */
function isOwnRequest(req: HonoRequest, bindHost: string): boolean {
  const host = (req.header('host') ?? new URL(req.url).host).toLowerCase();
  const machine = host.replace(/:\d+$/, '');
  // A Host header writes an IPv6 address in brackets; the configured address may lack them.
  const bound = bindHost.includes(':') && !bindHost.startsWith('[') ? `[${bindHost}]` : bindHost;
  if (!['localhost', '127.0.0.1', '[::1]', bound.toLowerCase()].includes(machine)) return false;
  const origin = req.header('origin');
  if (origin === undefined) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * The address at the other end of the connection. `@hono/node-server` puts Node's own request in the
 * env; without one the sender is not known.
 */
function peerAddress(env: unknown): string | undefined {
  return (env as { incoming?: { socket?: { remoteAddress?: string } } } | undefined)?.incoming?.socket?.remoteAddress;
}

/** The `entry` of a body that is exactly `{ entry }`; undefined for any other body. */
function entryOf(body: unknown): unknown {
  if (typeof body !== 'object' || body === null || Object.keys(body).join() !== 'entry') return undefined;
  return (body as { entry: unknown }).entry;
}

export function createApp(db: DatabaseSync, opts: AppOptions = {}): Hono {
  const app = new Hono();
  const reviewIndex = opts.reference
    ? new ReviewIndex(db, opts.reference, opts.choices ?? null, WORD_SORTS.recent)
    : null;

  /** The vocabulary words written with a kanji, most studied first, without the page's own word (design §5). */
  const wordsWith = (own: string) => (kanji: string) =>
    (db
      .prepare(`SELECT * FROM words WHERE kind = 'vocab' AND instr(term, ?) > 0 AND norm_term <> ? ORDER BY ${WORD_SORTS.frequency}`)
      .all(kanji, own) as unknown as WordRow[]).map(wordToResult);

  /** The dictionary details of a word; null for a word that is not vocabulary, or without a reference file. */
  function referenceFor({ word, occurrences, mentions }: ReturnType<typeof wordNotes>): WordReference | null {
    if (!opts.reference || word?.kind !== 'vocab') return null;
    const choice = opts.choices?.get(word.norm_term);
    return wordReference(opts.reference, word, choice, hasOwnExample(occurrences, mentions), wordsWith(word.norm_term));
  }

  let warnedUnreadable = false;

  /** As `referenceFor`, but a fault in the reference file gives null: it never takes the notes down with it. */
  function readableReferenceFor(notes: ReturnType<typeof wordNotes>): WordReference | null {
    try {
      return referenceFor(notes);
    } catch (err) {
      if (!warnedUnreadable) {
        console.warn(`[server] dictionary data could not be read (${(err as Error).message}): word pages show notes only`);
      }
      warnedUnreadable = true;
      return null;
    }
  }

  app.get('/api/search', (c) => {
    const q = c.req.query('q')?.trim() ?? '';
    const kind = c.req.query('kind') || 'all';
    if (!q) return c.json({ query: q, results: [] });
    const textbook = c.req.query('textbook') || null;
    let results = search(db, q, kind, new Date(), textbook);
    if (opts.notes && textbook === null && (kind === 'all' || kind === 'grammar')) {
      const rows = kind === 'all' ? opts.notes.searchRows(q) : [];
      results = mergeNoteHits(results, opts.notes.searchPages(q), rows);
    }
    return c.json({ query: q, results });
  });

  app.get('/api/word/:normTerm', (c) => {
    const normTerm = c.req.param('normTerm');
    const notes = wordNotes(db, normTerm);
    const { word, occurrences, mentions } = notes;
    if (!word && occurrences.length === 0) {
      return c.json({ error: 'not found' }, 404);
    }

    const allPoints = db
      .prepare('SELECT slug, title, jlpt_level FROM grammar_points')
      .all() as { slug: string; title: string; jlpt_level: string | null }[];
    const grammarRefs = allPoints
      .filter((p) => titleMatchesTerm(p.title, normTerm))
      .map((p) => ({ slug: p.slug, title: p.title, jlptLevel: p.jlpt_level }));

    const songs = opts.songs ? songsOf(db, opts.songs, normTerm) : [];

    return c.json({ word, occurrences, mentions, grammarRefs, reference: readableReferenceFor(notes), songs });
  });

  app.put('/api/word/:normTerm/dictionary-choice', async (c) => {
    // The headers stop web pages; the address stops a program on another device, which writes its own headers.
    if (!isOwnRequest(c.req, opts.host ?? '127.0.0.1') || !isThisMachine(peerAddress(c.env))) {
      return c.json({ error: 'forbidden' }, 403);
    }

    const normTerm = c.req.param('normTerm');
    const word = db
      .prepare("SELECT * FROM words WHERE norm_term = ? AND kind = 'vocab'")
      .get(normTerm) as unknown as WordRow | undefined;
    if (!word) return c.json({ error: 'not found' }, 404);

    const candidates = opts.reference ? matchWord(opts.reference, word).candidates : [];
    if (candidates.length < 2) return c.json({ error: 'no choice to make' }, 409);

    const entry = entryOf(await c.req.json().catch(() => undefined));
    if (entry !== null && !candidates.some((candidate) => candidate.entry.seq === entry)) {
      return c.json({ error: 'invalid entry' }, 400);
    }

    if (!opts.choices?.writable) return c.json({ error: 'choices cannot be saved' }, 500);
    try {
      opts.choices.set(normTerm, entry as number | null);
    } catch (err) {
      console.warn('[server] dictionary choice not saved: ' + (err as Error).message);
      return c.json({ error: 'choice not saved' }, 500);
    }
    return c.json(referenceFor(wordNotes(db, normTerm)));
  });

  app.get('/api/dictionary-review', (c) => {
    if (!reviewIndex) return c.json({ total: 0, page: 0, results: [] });
    const page = pageNumber(c.req.query('page'));
    const terms = reviewIndex.terms();
    const wordStmt = db.prepare('SELECT * FROM words WHERE norm_term = ?');
    const results = terms
      .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
      .map((term) => wordToResult(wordStmt.get(term) as unknown as WordRow));
    return c.json({ total: terms.length, page, results });
  });

  app.get('/api/browse', (c) => {
    const kind = c.req.query('kind') ?? '';
    const sort = c.req.query('sort') || 'recent';
    const page = pageNumber(c.req.query('page'));

    const textbook = c.req.query('textbook') || null;

    if (kind !== 'all' && kind !== 'vocab' && kind !== 'grammar' && kind !== 'sentence') {
      return c.json({ error: 'invalid kind' }, 400);
    }

    if (textbook !== null && kind !== 'vocab') {
      return c.json({ error: 'textbook filter is vocab-only' }, 400);
    }

    if (kind === 'sentence') {
      const total = (
        db.prepare(`SELECT COUNT(*) AS n FROM entries WHERE kind = 'sentence' AND parent_id IS NULL`).get() as { n: number }
      ).n;
      const results = db
        .prepare(
          `SELECT ${ENTRY_COLUMNS} FROM entries WHERE kind = 'sentence' AND parent_id IS NULL
           ORDER BY source_ref DESC, file, line LIMIT ? OFFSET ?`,
        )
        .all(PAGE_SIZE, page * PAGE_SIZE);
      return c.json({ total, page, results });
    }

    if (!Object.hasOwn(WORD_SORTS, sort)) return c.json({ error: 'invalid sort' }, 400);
    if (sort === 'chapter' && kind !== 'vocab') {
      return c.json({ error: 'chapter sort is vocab-only' }, 400);
    }

    if (textbook !== null) {
      // Chapter order comes from this textbook's own entries, not words.chapter_sort.
      // The member list drives the join (primary-key lookups into words), so cost
      // scales with the textbook, not with the whole table.
      const members = [...textbookWords(db, textbook)];
      if (members.length === 0) return c.json({ total: 0, page, results: [] });
      const cte = `WITH m(k, c) AS (VALUES ${members.map(() => '(?, ?)').join(', ')})`;
      const params = members.flat() as (string | number | null)[];
      const order =
        sort === 'chapter'
          ? 'tb_chapter IS NULL, tb_chapter, reading_sort IS NULL, reading_sort, norm_term'
          : WORD_SORTS[sort];
      const total = (
        db
          .prepare(
            `${cte} SELECT COUNT(*) AS n FROM m JOIN words w ON w.norm_term = m.k WHERE w.kind = 'vocab'`,
          )
          .get(...params) as { n: number }
      ).n;
      const rows = db
        .prepare(
          `${cte} SELECT * FROM (SELECT w.*, m.c AS tb_chapter FROM m
             JOIN words w ON w.norm_term = m.k WHERE w.kind = 'vocab')
           ORDER BY ${order} LIMIT ? OFFSET ?`,
        )
        .all(...params, PAGE_SIZE, page * PAGE_SIZE) as unknown as WordRow[];
      return c.json({ total, page, results: rows.map(wordToResult) });
    }

    const kinds = kind === 'all' ? ['vocab', 'grammar'] : [kind];
    const total = (
      db
        .prepare(`SELECT COUNT(*) AS n FROM words WHERE kind IN (SELECT value FROM json_each(?))`)
        .get(JSON.stringify(kinds)) as { n: number }
    ).n;
    const rows = db
      .prepare(
        `SELECT * FROM words WHERE kind IN (SELECT value FROM json_each(?))
         ORDER BY ${WORD_SORTS[sort]} LIMIT ? OFFSET ?`,
      )
      .all(JSON.stringify(kinds), PAGE_SIZE, page * PAGE_SIZE) as unknown as WordRow[];
    return c.json({ total, page, results: rows.map(wordToResult) });
  });

  app.get('/api/status', (c) => {
    const n = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
    return c.json({
      entryCount: n('SELECT COUNT(*) AS n FROM entries'),
      wordCount: n('SELECT COUNT(*) AS n FROM words'),
      unparsedCount: n('SELECT COUNT(*) AS n FROM unparsed'),
      fileCount: n('SELECT COUNT(DISTINCT file) AS n FROM entries'),
      counts: {
        vocab: n(`SELECT COUNT(*) AS n FROM words WHERE kind = 'vocab'`),
        grammar: n(`SELECT COUNT(*) AS n FROM words WHERE kind = 'grammar'`),
        sentence: n(`SELECT COUNT(*) AS n FROM entries WHERE kind = 'sentence' AND parent_id IS NULL`),
      },
      textbooks: textbookCounts(db),
      vaultPath: opts.vaultPath ?? null,
      reference: opts.reference?.info ?? null,
    });
  });

  app.get('/api/unparsed', (c) => {
    return c.json({ rows: db.prepare('SELECT * FROM unparsed ORDER BY file, line').all() });
  });

  app.get('/api/grammar-points', (c) => {
    const level = c.req.query('level');
    const category = c.req.query('category');
    let rows = db
      .prepare('SELECT slug, title, description, categories, source, jlpt_level FROM grammar_points')
      .all() as unknown as GrammarRow[];
    if (level) rows = rows.filter((r) => r.jlpt_level === level);
    if (category)
      rows = rows.filter((r) => (JSON.parse(r.categories) as string[]).includes(category));
    rows.sort(
      (a, b) =>
        (JLPT_ORDER[a.jlpt_level ?? ''] ?? 9) - (JLPT_ORDER[b.jlpt_level ?? ''] ?? 9) ||
        a.title.localeCompare(b.title, 'ja'),
    );
    // Notes have no level or category, and lead the unfiltered list.
    const notes = level || category ? [] : (opts.notes?.list() ?? []);
    const results = [...notes, ...rows.map(grammarRowToResult)];
    return c.json({ total: results.length, results });
  });

  app.get('/api/grammar-points/:slug', (c) => {
    const slug = c.req.param('slug');
    if (!SLUG_RE.test(slug)) return c.json({ error: 'bad slug' }, 400);
    const note = opts.notes?.get(slug);
    if (note) {
      const { title, description, file, blocks } = note;
      const point = { slug, title, description, categories: [], source: 'notes', jlptLevel: null, file };
      return c.json({ point, content: { content: blocks }, lessonNotes: [] });
    }
    const row = db
      .prepare('SELECT slug, title, description, categories, source, jlpt_level FROM grammar_points WHERE slug = ?')
      .get(slug) as GrammarRow | undefined;
    if (!row) return c.json({ error: 'not found' }, 404);
    const content = opts.grammarDataPath
      ? loadGrammarContent(opts.grammarDataPath, slug)
      : null;
    const vaultGrammar = db
      .prepare(
        "SELECT norm_term, term, reading, gloss, kind, lesson_count, sources FROM words WHERE kind = 'grammar'",
      )
      .all() as {
      norm_term: string; term: string; reading: string | null; gloss: string | null; kind: string;
      lesson_count: number; sources: string;
    }[];
    const lessonNotes = vaultGrammar
      .filter((w) => titleMatchesTerm(row.title, w.norm_term))
      .map((w) => ({
        normTerm: w.norm_term, term: w.term, reading: w.reading, gloss: w.gloss, kind: w.kind,
        sources: JSON.parse(w.sources) as { sourceType: string; sourceRef: string }[],
        lessonCount: w.lesson_count,
      }));
    return c.json({ point: grammarRowToResult(row), content, lessonNotes });
  });

  app.get('/api/songs', (c) => {
    const results = opts.songs?.list() ?? [];
    return c.json({ total: results.length, results });
  });

  app.get('/api/songs/:slug', (c) => {
    const slug = c.req.param('slug');
    if (!SLUG_RE.test(slug)) return c.json({ error: 'bad slug' }, 400);
    const page = opts.songs?.get(slug);
    if (!page) return c.json({ error: 'not found' }, 404);
    const { stanzas, ...song } = page;
    return c.json({ song, stanzas, words: songWords(db, page.file) });
  });

  return app;
}
