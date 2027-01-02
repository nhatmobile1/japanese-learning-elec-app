# Songs Section Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A song note in the vault (`songs/*.md`) becomes a sing-along sheet in a new "Songs" section, and its word lines become words of the notes.

**Architecture:** One parser reads a song file into a page (title, artist, stanzas of sung lines with optional English), word entries and unparsed lines. The pages are held in memory in a `SongStore` beside the index, built on the code `NoteStore` already has; the word entries go into the index under the new source type `song`, where `rebuildWords` keeps them from deciding a word's main line or kind while another note has the word. The UI gains a locally filtered list (as the Grammar guide has) and a song page.

**Tech Stack:** TypeScript (NodeNext, strict), Hono 4, `node:sqlite`, React 19 + Vite 8, vitest 4. No new dependency.

**Spec:** `docs/superpowers/specs/2027-01-02-songs-section-design.md`

## Global Constraints

- The app never writes to the vault.
- Tests and hand checks never touch the real vault, the owner's index (`~/Library/Application Support/japanese-learning-app/`; `data/vocab.db` in this repository is a copy of it and is not to be read) or port 3456. Tests build their vault in a temporary folder.
- Never run `npm run dev`, `npm run app:build` or `npm run dict:build`.
- No line of a real song goes into this repository. Tests and documents use the made-up lines of `tests/songVault.ts` (Task 1).
- The sung text of a line is kept character for character: full-width and half-width spaces, several in a row, stretched syllables (`ー`), readings only where typed. Only the whitespace before the first and after the last character of the sung text is dropped.
- Every Japanese string in the interface carries `lang="ja"`.
- Colours in `ui.css` come from theme tokens only (or `color-mix` of them); text keeps a contrast of 4.5:1 in all ten palette sets; the only motion is the 120 ms `background-color` / `color` change the controls already have.
- No romaji, as input or as display, labels included.
- Any new key handler keeps the IME guard `e.isComposing || e.keyCode === 229`.
- No menu-bar item and no keyboard shortcut for the section: `electron/menu.ts`, `WINDOW_ACTIONS`, `SECTION_ACTIONS` and `SECTION_KEYS` do not change.
- Relative imports under `src/` end in `.js`; imports under `web/src/` carry no extension.
- Never committed: `.superpowers/`, `.playwright-mcp/`, `release/`, `dist-electron/`, `dict-data/`, `data/`.
- Each task ends with `npm test` and `npm run typecheck` passing; tasks 5 to 7 also with `npm run build`.

## Review Focus

1. **A line whose English contains " - ", a line without English, a sung text that ends in `）` right before the dash.** Only the first separator splits; `ー` never does; a line without English has none. (Task 1)
2. **A blank line between lyric bullets, Windows line endings, a byte-order mark.** A blank line is a stanza break like a bare `>` line; the other two change nothing. (Task 1)
3. **A song with lyrics only, with words only, an empty file, a file without a heading and with a Japanese name.** Each is read without an error; the title falls back to the file name; the page leaves out what is missing. (Tasks 1, 3, 6)
4. **Two songs with the same title, and a word line whose song has no page.** Both songs are listed and open their own page; a word page ties each line to its song by file, never by title; a line whose song has no page shows the title as plain text. (Tasks 4, 7)
5. **A song title that looks like a textbook chapter ("… L5", "… G").** It is shown as typed wherever it is a label; only textbook sources are shortened. (Task 7)

---

## File structure

| File | Responsibility |
|---|---|
| `tests/songVault.ts` (new) | The made-up song note every test uses |
| `src/songs/parseSong.ts` (new) | Song file → page parts, word entries, unparsed lines |
| `src/notes/pageStore.ts` (new) | What `NoteStore` and `SongStore` share: addresses, load, update, remove, the rename and duplicate rules |
| `src/songs/store.ts` (new) | `SongStore`: the song pages in memory |
| `src/indexer.ts`, `src/db.ts` | Route for `songs/*.md`, index layout 5, the main-line and kind rules |
| `src/app.ts`, `src/server.ts`, `src/watcher.ts` | Two routes, the word response's `songs`, wiring |
| `web/src/lib/songs.ts` (new) | Filtering the list, the count line |
| `web/src/lib/{nav,request,viewModel,prefs}.ts`, `web/src/types.ts`, `web/src/api.ts`, `web/src/ui/useLibrary.ts` | Section, open item, list request, row, preference, data loading |
| `web/src/ui/SongPage.tsx` (new) | The song page |
| `web/src/ui/{Sidebar,ListPane,AppWindow,Icons,WordDetail,Occurrence}.tsx`, `web/src/ui/ui.css` | Sidebar item, list, page switch, word page section, styles |

---

### Task 1: The song parser

**Files:**
- Create: `tests/songVault.ts`, `src/songs/parseSong.ts`
- Modify: `src/parser/types.ts` (`SourceType`), `src/parser/parseVocabLine.ts` (export `SEP_RE`)
- Test: `src/songs/parseSong.test.ts`

**Interfaces:**
- Consumes: `parseVocabLine`, `SEP_RE` (`src/parser/parseVocabLine.ts`); `stripReadings`, `extractReading` (`src/lib/japanese.ts`); `ParsedEntry`, `UnparsedLine` (`src/parser/types.ts`).
- Produces:

```ts
// src/parser/types.ts
export type SourceType = 'lesson' | 'genki' | 'quartet' | 'minna' | 'grammar-note' | 'song';

// src/songs/parseSong.ts
export interface SongLine { ja: string; en: string | null }
export interface ParsedSong {
  title: string;               // the heading without its readings; the file name without .md when there is no heading
  titleRuby: string;           // the heading as typed, readings included; equal to title when there is none
  titleReading: string | null; // the whole title in kana, when the heading gives a reading for every kanji
  artist: string | null;       // as typed; may carry readings
  stanzas: SongLine[][];
  entries: ParsedEntry[];      // sourceType 'song', sourceRef = title, section null
  unparsed: UnparsedLine[];
}
export function parseSong(text: string, fileName: string): ParsedSong;

// tests/songVault.ts
export const SONG: string;                  // the note below
export const SONG_TITLE = '雨の日';
export const SONG_FILE = 'Songs/rainy-day.md';
export function makeSongVault(dir: string): void; // writes SONG to dir/Songs/rainy-day.md
```

- [ ] **Step 1: Write `tests/songVault.ts`**

`SONG` is exactly this text: 21 lines and a final newline, the word lines being lines 15, 16, 17, 18 and 21. `雨（あま）` is a reading made up for the test: the fixture vault's Genki file has `雨（あめ）`, so the two can be told apart.

```markdown
---
tags: [japanese, song]
artist: うたう人（ひと）
---

# 雨（あめ）の日（ひ）

> [!quote]+ Lyrics
> -   雨（あめ）が　ふーうって　いるよ - The rain is falling
> -   まど の　そとを見ている - I am looking out of the window
>
> -   かさ を　わすーれた - I forgot my umbrella

> [!example]+ Vocabulary
> -   雨（あま）- rain (as sung)
> -   忘れる（わすれる）- to forget
>     -   かさを忘（わす）れた - I forgot my umbrella
> -   流れる（ながれる）- to drift

> [!tip]+ Grammar & Patterns
> -   〜ている - is doing
```

- [ ] **Step 2: Write the failing tests in `src/songs/parseSong.test.ts`**

```ts
import { expect, test } from 'vitest';
import { SONG } from '../../tests/songVault.js';
import { parseSong } from './parseSong.js';

const song = (body: string) => parseSong(body, 'rainy-day.md');
const lyrics = (...lines: string[]) => song(['> [!quote]+ Lyrics', ...lines].join('\n')).stanzas;
const plain = (ja: string) => ({ ja, en: null });

test('title, its reading and the artist', () => {
  expect(song(SONG)).toMatchObject({
    title: '雨の日', titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ', artist: 'うたう人（ひと）',
  });
});

test('no heading: the file name is the title; no frontmatter: no artist (Review Focus 3)', () => {
  expect(parseSong('> [!quote]\n> - あ', '花火.md')).toMatchObject({ title: '花火', titleRuby: '花火', titleReading: null, artist: null });
  expect(song('---\nartist: "Some Band"\n---\n').artist).toBe('Some Band');
  expect(song('---\nartist:\n---\n').artist).toBeNull();
  expect(song('# 雨の日（ひ）')).toMatchObject({ title: '雨の日', titleReading: null }); // 雨 has no reading
  expect(song('# First\n\n# Second').title).toBe('First');
});

test('the sheet: lines as typed, English split off, a stanza break at the bare > line', () => {
  expect(song(SONG).stanzas).toEqual([
    [
      { ja: '雨（あめ）が　ふーうって　いるよ', en: 'The rain is falling' },
      { ja: 'まど の　そとを見ている', en: 'I am looking out of the window' },
    ],
    [{ ja: 'かさ を　わすーれた', en: 'I forgot my umbrella' }],
  ]);
});

test('sung text is kept character for character', () => {
  expect(lyrics('> -   あ  い　　う - x')[0][0]).toEqual({ ja: 'あ  い　　う', en: 'x' });
  expect(lyrics('> - *あ*　い - x')[0][0].ja).toBe('*あ*　い');
});

test('only the first separator splits, and ー never does (Review Focus 1)', () => {
  expect(lyrics('> - ふーうって　いるよ')[0][0]).toEqual(plain('ふーうって　いるよ'));
  expect(lyrics('> - かさ を - I forgot - again')[0][0]).toEqual({ ja: 'かさ を', en: 'I forgot - again' });
  expect(lyrics('> - 私（わたし）- me')[0][0]).toEqual({ ja: '私（わたし）', en: 'me' });
  expect(lyrics('> - あ - ')[0][0]).toEqual(plain('あ'));
});

test('stanza breaks (Review Focus 2)', () => {
  const two = [[plain('あ')], [plain('い')]];
  expect(lyrics('> - あ', '>', '>', '> - い')).toEqual(two);              // several bare lines: one break
  expect(lyrics('>', '> - あ', '', '> - い', '>')).toEqual(two);           // a blank line breaks too; no empty stanza
  expect(lyrics('> - あ', '', '> [!quote] Chorus', '> - い')).toEqual(two); // a further callout
  expect(song('\uFEFF> [!quote]\r\n> - あ\r\n>\r\n> - い\r\n').stanzas).toEqual(two);
});

test('what cannot be read is reported, not shown', () => {
  const r = song(['> [!quote]', '> - あ', '>     - nested', '> stray text', '', '> [!note]', '> - い', '', 'text', '> - う'].join('\n'));
  expect(r.stanzas).toEqual([[plain('あ')]]);
  expect(r.entries).toEqual([]);
  expect(r.unparsed).toEqual([
    { line: 3, text: '>     - nested', reason: 'nested bullet in lyrics' },
    { line: 4, text: '> stray text', reason: 'non-bullet line in callout' },
    { line: 7, text: '> - い', reason: 'bullet in unknown callout' },
    { line: 10, text: '> - う', reason: 'bullet outside any callout' },
  ]);
});

test('the words: vocabulary and grammar lines as in a lesson, nested examples included', () => {
  const { entries, unparsed } = song(SONG);
  expect(unparsed).toEqual([]);
  expect(entries.map((e) => [e.term, e.reading, e.gloss, e.kind, e.line])).toEqual([
    ['雨', 'あま', 'rain (as sung)', 'vocab', 15],
    ['忘れる', 'わすれる', 'to forget', 'vocab', 16],
    ['流れる', 'ながれる', 'to drift', 'vocab', 18],
    ['〜ている', null, 'is doing', 'grammar', 21],
  ]);
  const all = entries.flatMap((e) => [e, ...e.children]);
  expect(all.every((e) => e.sourceType === 'song' && e.sourceRef === '雨の日' && e.section === null)).toBe(true);
  expect(entries[1].children.map((c) => [c.raw, c.kind, c.line])).toEqual([['かさを忘（わす）れた - I forgot my umbrella', 'vocab', 17]]);
});

test('lyrics only, words only, nothing at all (Review Focus 3)', () => {
  expect(song('> [!quote]\n> - あ').entries).toEqual([]);
  expect(song('> [!example]\n> - 雨（あめ）- rain').stanzas).toEqual([]);
  expect(song('')).toMatchObject({ title: 'rainy-day', artist: null, stanzas: [], entries: [], unparsed: [] });
});
```

- [ ] **Step 3: Run them to see them fail**

Run: `npm test -- src/songs/parseSong.test.ts`
Expected: FAIL, `./parseSong.js` cannot be found.

- [ ] **Step 4: Add `'song'` to `SourceType`, export `SEP_RE`, implement `parseSong(text: string, fileName: string): ParsedSong`**

The rules the tests do not spell out in full:

- Lines are split on `/\r?\n/` after a leading byte-order mark is dropped. Line numbers count from 1.
- Frontmatter is the block between a first line `---` and the next `---`. `artist:` is trimmed and loses one pair of matching quotes; an empty value is none.
- The title is the first line matching `/^#\s+(.+?)\s*$/` after the frontmatter. `title` is `stripReadings` of it, trimmed; `titleReading` is `extractReading` of it when it contains `（`, else null. An empty `title` falls back to the file name without `.md`.
- The callout state is the lesson parser's (`src/parser/parseLessonFile.ts`), minus dates: `> [!quote]` is lyrics, `> [!example]` vocabulary, `> [!tip]` grammar, any other callout unknown; a non-blank line that does not start with `>` leaves the callout; a blank line does not. The same reasons are reported for the same faults.
- In a lyrics callout a bullet is one line of the sheet: split with `SEP_RE` at its first match, as `parseVocabLine` finds its gloss, but on the bullet's text as typed (no `*` removed, nothing replaced). A bullet indented more than 2 characters after `>` that follows a lyric line of the same callout is reported as `nested bullet in lyrics`. A bullet with no text is skipped.
- A stanza ends at a bare `>` line, at a blank line, and at any callout marker; a stanza is started by the next lyric line, so there is never an empty one.
- Vocabulary and grammar bullets become entries exactly as the lesson parser makes them (`parseVocabLine`, `raw` trimmed, children under the last top-level bullet when indented more than 2).

- [ ] **Step 5: Run the tests and the type check**

Run: `npm test -- src/songs/parseSong.test.ts && npm test && npm run typecheck`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add tests/songVault.ts src/songs/parseSong.ts src/songs/parseSong.test.ts src/parser/types.ts src/parser/parseVocabLine.ts
git commit -m "feat(songs): read a song note into a sheet and its word lines"
```

---

### Task 2: The index

**Files:**
- Modify: `src/indexer.ts` (`Route`, `routeFile`, `parseByRoute`, `rebuildWords`), `src/db.ts` (`SCHEMA_VERSION`, the `source_type` check)
- Test: `src/indexer.test.ts`, `src/db.test.ts`

**Interfaces:**
- Consumes: `parseSong` (Task 1); `SONG_TITLE`, `SONG_FILE`, `makeSongVault` (`tests/songVault.ts`); `makeFixtureVault` (`tests/fixture.ts`: a lesson with `流れる（ながれる）- flowing`, Quartet with `流れる`, Genki with `雨（あめ）`).
- Produces: `export type Route = 'lesson' | 'textbook' | 'grammar' | 'song'`; `routeFile(relPath): Route | null` answers `'song'` for a `.md` file directly in `songs/` (any letter case); entries with `source_type = 'song'`; index layout version 5.

- [ ] **Step 1: Write the failing tests**

In `src/db.test.ts`: change the expected version in the two existing tests from 4 to 5, and add (with `V4_ENTRIES` = `V3_ENTRIES` whose check also lists `'minna'`):

```ts
test('a version 4 database has its entries table rebuilt, so it accepts song', () => {
  const file = path.join(dir, 'index.db');
  const old = new DatabaseSync(file);
  old.exec(V4_ENTRIES);
  insert(old, 'x', 'minna', 'Minna no Nihongo L6');
  old.exec('PRAGMA user_version = 4');
  old.close();

  const db = openDb(file);
  try {
    expect(version(db)).toBe(5);
    expect((db.prepare('SELECT COUNT(*) AS n FROM entries').get() as { n: number }).n).toBe(0);
    insert(db, 'y', 'song', '雨の日');
    expect(() => insert(db, 'z', 'tobira', 'Tobira L1')).toThrow(/CHECK constraint/);
  } finally {
    db.close();
  }
});
```

In `src/indexer.test.ts`, a new `describe('songs')` with its own vault and database (`makeFixtureVault(dir); makeSongVault(dir); d = openDb(':memory:'); indexVault(d, dir);`), a `count(sql)` helper that reads `n` from `d`, and:

```ts
const word = (t: string) => d.prepare('SELECT * FROM words WHERE norm_term = ?').get(t) as Record<string, unknown> | undefined;
const sources = (t: string) => JSON.parse(word(t)!.sources as string) as { sourceType: string; sourceRef: string }[];

test('routeFile: a .md file directly in songs/, in any letter case', () => {
  expect(routeFile('songs/rainy-day.md')).toBe('song');
  expect(routeFile('Songs/花火.md')).toBe('song');
  expect(routeFile('songs/live/rainy-day.md')).toBe(null);
  expect(routeFile('songs/notes.txt')).toBe(null);
});

test('word lines are indexed under the source type song; the sheet is not', () => {
  const rows = d
    .prepare(`SELECT term, kind, source_ref, parent_id IS NOT NULL AS nested FROM entries WHERE source_type = 'song' ORDER BY line`)
    .all() as { term: string; kind: string; source_ref: string; nested: number }[];
  expect(rows.map((r) => [r.term, r.kind, r.nested])).toEqual([
    ['雨', 'vocab', 0], ['忘れる', 'vocab', 0], ['かさを忘れた', 'vocab', 1], ['流れる', 'vocab', 0], ['〜ている', 'grammar', 0],
  ]);
  expect(rows.every((r) => r.source_ref === SONG_TITLE)).toBe(true);
  expect(count(`SELECT COUNT(*) AS n FROM entries WHERE file = '${SONG_FILE}' AND kind = 'sentence'`)).toBe(0);
  expect(count(`SELECT COUNT(*) AS n FROM unparsed WHERE file = '${SONG_FILE}'`)).toBe(0);
});

test('a song line is never the main line of a word the other notes have', () => {
  // Songs/ sorts before Vocabulary/, so the song's 雨（あま） is met before Genki's 雨（あめ）.
  const genki = d.prepare(`SELECT term, reading, gloss FROM entries WHERE source_type = 'genki'`).get() as Record<string, unknown>;
  expect(word('雨')).toMatchObject({ ...genki, reading: 'あめ', kind: 'vocab', occurrence_count: 2, lesson_count: 0, reading_sort: 'あめ' });
  expect(word('流れる')).toMatchObject({ gloss: 'flowing', occurrence_count: 3, lesson_count: 1 });
});

test('songs come last in a word\'s sources, after textbooks and lessons', () => {
  expect(sources('流れる').map((s) => s.sourceType)).toEqual(['quartet', 'lesson', 'song']);
  expect(sources('雨').map((s) => s.sourceType)).toEqual(['genki', 'song']);
  expect(sources('雨').at(-1)).toEqual({ sourceType: 'song', sourceRef: SONG_TITLE });
});

test('a word that is only in a song takes its line and its kind from the song', () => {
  expect(word('忘れる')).toMatchObject({
    term: '忘れる', reading: 'わすれる', gloss: 'to forget', kind: 'vocab',
    occurrence_count: 1, lesson_count: 0, first_seen: null, last_seen: null, chapter_sort: null,
  });
  expect(sources('忘れる')).toEqual([{ sourceType: 'song', sourceRef: SONG_TITLE }]);
  expect(word('ている')).toMatchObject({ term: '〜ている', kind: 'grammar' });
});

test('an index left at version 4 is rebuilt in full at the next start', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'vocab-old-')), 'index.db');
  const old = openDb(file);
  indexVault(old, dir);
  old.exec('PRAGMA user_version = 4');
  old.close();
  const again = openDb(file);
  const n = (sql: string) => (again.prepare(sql).get() as { n: number }).n;
  expect(n('SELECT COUNT(*) AS n FROM entries')).toBe(0);
  indexVault(again, dir);
  expect(n('SELECT COUNT(*) AS n FROM entries')).toBe(count('SELECT COUNT(*) AS n FROM entries'));
  expect(n('SELECT COUNT(*) AS n FROM words')).toBe(count('SELECT COUNT(*) AS n FROM words'));
  again.close();
});

// The next two change the vault: keep them last.
test('song lines never decide the kind of a word the other notes have', () => {
  fs.writeFileSync(path.join(dir, 'Songs/second.md'), '# Second\n\n> [!tip]\n> - 雨 - one\n> - 雨 - two\n> - 雨 - three\n');
  reindexFile(d, dir, 'Songs/second.md');
  // Five lines, two of them vocabulary: the majority over all lines would say grammar.
  expect(word('雨')).toMatchObject({ kind: 'vocab', occurrence_count: 5 });
});

test('removing a song file takes its words away', () => {
  removeFile(d, SONG_FILE);
  expect(word('忘れる')).toBeUndefined();
  expect(sources('流れる').map((s) => s.sourceType)).toEqual(['quartet', 'lesson']);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -- src/indexer.test.ts src/db.test.ts`
Expected: FAIL: `routeFile` answers null for `songs/…`, the version is 4.

- [ ] **Step 3: Implement**

- `src/db.ts`: `SCHEMA_VERSION = 5`, a comment line `// v5: entries accepts the source type 'song'.`, and `'song'` in the `source_type` check.
- `src/indexer.ts`: export `Route` with `'song'`; `routeFile` answers `'song'` when the lower-cased path matches `/^songs\/[^/]+\.md$/`; `parseByRoute` calls `parseSong(content, path.basename(relPath))` for it.
- `rebuildWords`, for each word's group of lines: let `basis` be the lines whose `source_type` is not `'song'`, or the whole group when there is none. The main line (`display`) and the vocabulary-or-grammar majority are taken over `basis` by today's rules. The reading for `reading_sort` is the first in `basis`, else the first in the group. `occurrence_count` stays the whole group. Sources are ordered: everything that is neither a lesson nor a song first (as today), lessons newest first, songs last in the order met.

- [ ] **Step 4: Run the tests and the type check**

Run: `npm test && npm run typecheck`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/indexer.ts src/db.ts src/indexer.test.ts src/db.test.ts
git commit -m "feat(songs): index a song's word lines; songs never lead a word"
```

---

### Task 3: The song store

**Files:**
- Create: `src/notes/pageStore.ts`, `src/songs/store.ts`
- Modify: `src/notes/store.ts` (build on the shared class), `src/watcher.ts`, `src/server.ts`
- Test: `src/songs/store.test.ts`; `src/notes/store.test.ts` must pass unchanged

**Interfaces:**
- Consumes: `parseSong`, `SongLine` (Task 1); `routeFile`, `Route` (Task 2); `SLUG_RE` (`src/grammar/load.ts`).
- Produces:

```ts
// src/notes/pageStore.ts
export interface VaultPages { update(vaultPath: string, relPath: string): void; remove(relPath: string): void }
/** `${prefix}-` + the lower-cased file name without .md when SLUG_RE fits it, else + the first 8 hex digits of sha1(fileName). */
export function pageSlug(prefix: string, fileName: string): string;
export abstract class PageStore<P extends { slug: string; file: string }> implements VaultPages {
  protected readonly pages: Map<string, P>; // by slug
  protected constructor(route: Route, prefix: string, tag: string); // tag: '[notes]' / '[songs]' in warnings
  load(vaultPath: string): void;
  update(vaultPath: string, relPath: string): void;
  remove(relPath: string): void;
  get(slug: string): P | null;
  protected abstract build(text: string, file: string, slug: string): P;
}

// src/songs/store.ts
export interface SongPage {
  slug: string; file: string; // vault-relative, forward slashes, letter case as on disk
  title: string; titleRuby: string; titleReading: string | null; artist: string | null;
  stanzas: SongLine[][];
  lineCount: number; // lines of the sheet
  wordCount: number; // top-level word lines
}
export type SongSummary = Omit<SongPage, 'stanzas'>;
export const songSlug: (fileName: string) => string; // pageSlug('song', fileName)
export class SongStore extends PageStore<SongPage> {
  constructor();
  list(): SongSummary[];                  // by title in Japanese order (localeCompare 'ja'), then by file
  byFile(file: string): SongPage | null;  // exact path
}

// src/watcher.ts
export function startWatcher(db: DatabaseSync, vaultPath: string, ...pages: VaultPages[]): FSWatcher;
```

`PageStore` holds what `NoteStore.load`, `update`, `remove` and `get` do today, with the folder taken from the route (`'grammar'` → `grammar/`, `'song'` → `songs/`): only `.md` files directly in the folder, not starting with `_` or `.`; the folder matched in any letter case; a path differing only in letter case is the same file renamed; of two files that would share a slug the one whose name sorts first keeps it and the other is skipped with a warning; an unreadable file warns and adds nothing; a missing folder is silence. `NoteStore` keeps `noteSlug`, `list`, `searchPages` and `searchRows` and its behaviour, warnings included.

- [ ] **Step 1: Write the failing tests in `src/songs/store.test.ts`**

Set up as `src/notes/store.test.ts` does (`write(rel, text)` into a temporary vault, `loaded()` returning a loaded `SongStore`). `beforeEach` writes: `songs/rainy-day.md` (`SONG`), `songs/花火.md` (`'# はなび\n\n> [!quote]\n> - あ\n'`), `songs/_draft.md`, `songs/.hidden.md`, `songs/notes.txt`, `songs/live/deep.md`, `grammar/counters.md` (`'# Counters\n'`).

```ts
it('gives an address from the file name, hashed when the name is not a-z 0-9 -', () => {
  expect(songSlug('rainy-day.md')).toBe('song-rainy-day');
  expect(songSlug('Rainy-Day.md')).toBe('song-rainy-day');
  expect(songSlug('花火.md')).toMatch(/^song-[0-9a-f]{8}$/);
});

it('loads only the .md files directly in songs/', () => {
  expect(loaded().list().map((s) => s.file).sort()).toEqual(['songs/rainy-day.md', 'songs/花火.md']);
});

it('holds a page with its sheet and its counts; the list leaves the sheet out', () => {
  const store = loaded();
  expect(store.get('song-rainy-day')).toMatchObject({
    file: 'songs/rainy-day.md', title: '雨の日', titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ',
    artist: 'うたう人（ひと）', lineCount: 3, wordCount: 4,
  });
  expect(store.get('song-rainy-day')!.stanzas).toHaveLength(2);
  expect(store.list()[0]).not.toHaveProperty('stanzas');
  expect(store.get('song-none')).toBeNull();
});

it('sorts the list by title, then by file', () => {
  write('songs/b.md', '# さくら\n'); write('songs/a.md', '# あめ\n'); write('songs/c.md', '# あめ\n');
  const titled = loaded().list().filter((s) => ['さくら', 'あめ'].includes(s.title));
  expect(titled.map((s) => s.file)).toEqual(['songs/a.md', 'songs/c.md', 'songs/b.md']);
});

it('finds a page by its file, with a Japanese name too (Review Focus 3)', () => {
  const store = loaded();
  expect(store.byFile('songs/花火.md')).toMatchObject({ slug: songSlug('花火.md'), title: 'はなび' });
  expect(store.byFile('songs/none.md')).toBeNull();
});

it('matches the folder in any letter case and keeps the path as on disk', () => {
  fs.renameSync(path.join(vault, 'songs'), path.join(vault, 'Songs'));
  expect(loaded().get('song-rainy-day')!.file).toBe('Songs/rainy-day.md');
});

it('updates and removes single files, and ignores files that are not songs', () => {
  const store = loaded();
  write('songs/rainy-day.md', '# New title\n');
  store.update(vault, 'songs/rainy-day.md');
  expect(store.get('song-rainy-day')).toMatchObject({ title: 'New title', lineCount: 0, wordCount: 0 });
  for (const rel of ['grammar/counters.md', 'songs/live/deep.md', 'songs/_draft.md', 'songs/notes.txt']) store.update(vault, rel);
  expect(store.list()).toHaveLength(2);
  store.remove('songs/rainy-day.md');
  expect(store.get('song-rainy-day')).toBeNull();
});

it('loads nothing, quietly, from a vault without songs', () => {
  const store = new SongStore();
  store.load(path.join(vault, 'grammar'));
  expect(store.list()).toEqual([]);
});

it('leaves the grammar notes to the note store', () => {
  const notes = new NoteStore();
  notes.load(vault);
  expect(notes.list().map((p) => p.title)).toEqual(['Counters']);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -- src/songs/store.test.ts`
Expected: FAIL, `./store.js` cannot be found.

- [ ] **Step 3: Move the shared code into `PageStore`, rebuild `NoteStore` on it, write `SongStore`**

- [ ] **Step 4: Run both stores' tests**

Run: `npm test -- src/songs/store.test.ts src/notes/store.test.ts`
Expected: all pass, with `src/notes/store.test.ts` unedited.

- [ ] **Step 5: Wire the watcher and the server**

`startWatcher` takes any number of `VaultPages` and calls each one's `update` after `reindexFile` and `remove` after `removeFile`. `src/server.ts` creates one `SongStore`, loads it wherever the note store is loaded, and passes both to `startWatcher`. (Passing it to `createApp` is Task 4.)

- [ ] **Step 6: Run everything**

Run: `npm test && npm run typecheck`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add src/notes/pageStore.ts src/notes/store.ts src/songs/store.ts src/songs/store.test.ts src/watcher.ts src/server.ts
git commit -m "feat(songs): hold song pages in memory beside the index"
```

---

### Task 4: The routes

**Files:**
- Modify: `src/app.ts` (`AppOptions`, two routes, the word response), `src/server.ts` (pass the store)
- Test: `src/app.test.ts`

**Interfaces:**
- Consumes: `SongStore`, `SongSummary` (Task 3); `wordToResult`, `SLUG_RE` (already in `src/app.ts`).
- Produces:

```ts
// AppOptions gains
songs?: SongStore | null;

// GET /api/songs            → { total: number; results: SongSummary[] }
// GET /api/songs/:slug      → { song: SongSummary; stanzas: SongLine[][]; words: SongWordLine[] }
//                             400 { error: 'bad slug' } when the slug is not SLUG_RE; 404 { error: 'not found' }
// GET /api/word/:normTerm   → gains  songs: { file: string; slug: string; title: string }[]
interface SongWordLine {
  id: number; raw: string; gloss: string | null; kind: string;
  word: ReturnType<typeof wordToResult> | null; // the word as list rows carry it; null when the line has no word
}
```

`words` are the top-level entries of the song's file of kind `vocab` or `grammar`, in line order. `songs` on a word response lists, in file order, each song file among the word's lines that has a page in the store, found by file.

- [ ] **Step 1: Write the failing tests**

A new `describe('songs')` in `src/app.test.ts` with its own vault: `makeFixtureVault(dir); makeSongVault(dir);` plus `Songs/second.md` = `'# 雨の日\n\n> [!quote]\n> - あ\n\n> [!example]\n> - 忘れる（わすれる）- to leave behind\n'`; then `indexVault`, a loaded `SongStore`, `sapp = createApp(d, { vaultPath: dir, songs: store })` and `const get = async <T>(url: string) => (await (await sapp.request(url)).json()) as T`.

```ts
test('GET /api/songs lists every song, two with one title included (Review Focus 4)', async () => {
  const body = await get<{ total: number; results: Record<string, unknown>[] }>('/api/songs');
  expect(body.total).toBe(2);
  expect(body.results.map((s) => [s.slug, s.title, s.file, s.lineCount, s.wordCount])).toEqual([
    ['song-rainy-day', '雨の日', 'Songs/rainy-day.md', 3, 4],
    ['song-second', '雨の日', 'Songs/second.md', 1, 1],
  ]);
  expect(body.results[0]).toMatchObject({ titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ', artist: 'うたう人（ひと）' });
  expect(body.results[0]).not.toHaveProperty('stanzas');
});

test('GET /api/songs/:slug gives the sheet and the word lines in file order', async () => {
  const body = await get<{ song: unknown; stanzas: unknown; words: { raw: string; gloss: string; kind: string; word: Record<string, unknown> | null }[] }>('/api/songs/song-rainy-day');
  expect(body.song).toMatchObject({ slug: 'song-rainy-day', title: '雨の日', file: 'Songs/rainy-day.md', wordCount: 4 });
  expect(body.stanzas).toEqual(parseSong(SONG, 'rainy-day.md').stanzas);
  expect(body.words.map((w) => [w.raw, w.gloss, w.kind, w.word?.normTerm])).toEqual([
    ['雨（あま）- rain (as sung)', 'rain (as sung)', 'vocab', '雨'],
    ['忘れる（わすれる）- to forget', 'to forget', 'vocab', '忘れる'],
    ['流れる（ながれる）- to drift', 'to drift', 'vocab', '流れる'],
    ['〜ている - is doing', 'is doing', 'grammar', 'ている'],
  ]);
  // The row opens the word as the lists carry it: the notes' main line, not the song's.
  expect(body.words[0].word).toMatchObject({ term: '雨', reading: 'あめ', kind: 'vocab' });
});

test('a bad address is refused, an unknown one is not found, and no store means no songs', async () => {
  expect((await sapp.request('/api/songs/Song_1')).status).toBe(400);
  expect((await sapp.request('/api/songs/song-none')).status).toBe(404);
  expect((await createApp(d).request('/api/songs/song-rainy-day')).status).toBe(404);
  expect(await (await createApp(d).request('/api/songs')).json()).toEqual({ total: 0, results: [] });
});

test('a word names each of its songs by file (Review Focus 4)', async () => {
  const url = '/api/word/' + encodeURIComponent('忘れる');
  const body = await get<{ songs: unknown; occurrences: { source_type: string }[] }>(url);
  expect(body.songs).toEqual([
    { file: 'Songs/rainy-day.md', slug: 'song-rainy-day', title: '雨の日' },
    { file: 'Songs/second.md', slug: 'song-second', title: '雨の日' },
  ]);
  expect(body.occurrences.filter((o) => o.source_type === 'song')).toHaveLength(2);
  expect((await get<{ songs: unknown }>('/api/word/' + encodeURIComponent('還付'))).songs).toEqual([]);
  expect(((await (await createApp(d).request(url)).json()) as { songs: unknown }).songs).toEqual([]);
});

// The next two change the store and the vault: keep them last.
test('a line whose song has no page names no song (Review Focus 4)', async () => {
  store.remove('Songs/second.md');
  const body = await get<{ songs: { file: string }[] }>('/api/word/' + encodeURIComponent('忘れる'));
  expect(body.songs.map((s) => s.file)).toEqual(['Songs/rainy-day.md']);
});

test('/api/unparsed covers song files', async () => {
  fs.writeFileSync(path.join(dir, 'Songs/bad.md'), '> [!quote]\n> - あ\n>     - nested\n');
  reindexFile(d, dir, 'Songs/bad.md');
  const body = await get<{ rows: { file: string; line: number; reason: string }[] }>('/api/unparsed');
  expect(body.rows.filter((r) => r.file === 'Songs/bad.md')).toMatchObject([{ line: 3, reason: 'nested bullet in lyrics' }]);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -- src/app.test.ts`
Expected: FAIL: `/api/songs` answers 404 for every request, `songs` is undefined on a word.

- [ ] **Step 3: Implement the two routes and the `songs` field; pass the store from `src/server.ts` to `createApp`**

- [ ] **Step 4: Run everything**

Run: `npm test && npm run typecheck`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/app.ts src/app.test.ts src/server.ts
git commit -m "feat(songs): routes for the list of songs and one song"
```

---

### Task 5: The web data layer

**Files:**
- Create: `web/src/lib/songs.ts`
- Modify: `web/src/types.ts`, `web/src/api.ts`, `web/src/lib/nav.ts`, `web/src/lib/request.ts`, `web/src/lib/viewModel.ts`, `web/src/lib/prefs.ts`, `web/src/ui/useLibrary.ts`
- Test: `web/src/lib/songs.test.ts` (new), `web/src/lib/nav.test.ts`, `web/src/lib/request.test.ts`, `web/src/lib/viewModel.test.ts`, `web/src/lib/prefs.test.ts`

**Interfaces:**
- Consumes: the responses of Task 4.
- Produces:

```ts
// web/src/types.ts
export interface SongSummary {
  slug: string; file: string; title: string; titleRuby: string; titleReading: string | null;
  artist: string | null; lineCount: number; wordCount: number;
}
export interface SongLine { ja: string; en: string | null }
export interface SongWordLine { id: number; raw: string; gloss: string | null; kind: string; word: SearchResultWord | null }
export interface SongResponse { song: SongSummary; stanzas: SongLine[][]; words: SongWordLine[] }
// WordResponse gains:  songs?: { file: string; slug: string; title: string }[];

// web/src/api.ts
export async function songsApi(signal?: AbortSignal): Promise<SongSummary[]>; // the results of GET /api/songs
export async function songApi(slug: string, signal?: AbortSignal): Promise<SongResponse>;

// web/src/lib/nav.ts:        Section gains 'songs' (no sorts: allowedSorts answers [])
// web/src/lib/request.ts:    ListRequest gains { type: 'songs'; q: string }
// web/src/lib/viewModel.ts:  OpenItem gains { type: 'song'; slug: string }; openKey answers 's:' + slug
export function songRow(s: SongSummary): ListRow;

// web/src/lib/songs.ts
export function filterSongs(songs: SongSummary[], q: string): SongSummary[];
export function songsCount(total: number, shown: number, searching: boolean): string;

// web/src/lib/prefs.ts:      Prefs gains songEnglish: boolean (default true), stored under 'songs.english' as '1' / '0'

// web/src/ui/useLibrary.ts
// Library gains          songCount: number | null;   // null until the list has loaded
// Library.detail gains   song: SongResponse | null;
```

- [ ] **Step 1: Write the failing tests**

`web/src/lib/songs.test.ts`:

```ts
import { expect, test } from 'vitest';
import type { SongSummary } from '../types';
import { filterSongs, songsCount } from './songs';

const song = (p: Partial<SongSummary> = {}): SongSummary => ({
  slug: 'song-a', file: 'songs/a.md', title: '雨の日', titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ',
  artist: 'うたう人（ひと）', lineCount: 3, wordCount: 4, ...p,
});

test('filterSongs: by title, title reading or artist; kana and letter case folded', () => {
  const list = [song(), song({ slug: 'song-b', title: 'Blue Sky', titleRuby: 'Blue Sky', titleReading: null, artist: 'ソラ' })];
  const f = (q: string) => filterSongs(list, q).map((s) => s.slug);
  expect(f('')).toEqual(['song-a', 'song-b']);
  expect(f('  ')).toEqual(['song-a', 'song-b']);
  expect(f('雨')).toEqual(['song-a']);
  expect(f('あめの')).toEqual(['song-a']);
  expect(f('アメ')).toEqual(['song-a']);
  expect(f('うたう人')).toEqual(['song-a']); // the artist without its readings
  expect(f('blue sky')).toEqual(['song-b']);
  expect(f('そら')).toEqual(['song-b']);
  expect(f('zzz')).toEqual([]);
});

test('songsCount', () => {
  expect(songsCount(1, 1, false)).toBe('1 song');
  expect(songsCount(3, 3, false)).toBe('3 songs');
  expect(songsCount(0, 0, false)).toBe('0 songs');
  expect(songsCount(3, 2, true)).toBe('2 of 3');
});
```

Added to `web/src/lib/viewModel.test.ts` (import `songRow` and `SongSummary`; `song()` as above):

```ts
test('songRow: title with its reading, the artist without readings, the number of words', () => {
  expect(songRow(song())).toMatchObject({
    key: 's:song-a', open: { type: 'song', slug: 'song-a' }, term: '雨の日', reading: 'あめのひ', gloss: 'うたう人',
    meta: '4 words', tag: null, level: null, lesson: false, noteTag: null, long: false,
  });
  expect(songRow(song({ title: 'あめ', titleReading: 'あめ', artist: null, wordCount: 1 }))).toMatchObject({ reading: null, gloss: '', meta: '1 word' });
  expect(songRow(song({ wordCount: 0 })).meta).toBeNull();
});
test('an open song has its own key and neither external link', () => {
  expect(openKey({ type: 'song', slug: 'song-a' })).toBe('s:song-a');
  expect(itemLinks({ type: 'song', slug: 'song-a' }, null, '/vault')).toEqual({ jisho: null, note: null });
});
```

Added to `web/src/lib/request.test.ts`:

```ts
test('the songs section is one local list, narrowed by the query', () => {
  expect(listRequest(loc({ section: 'songs' }))).toEqual({ type: 'songs', q: '' });
  expect(listRequest(loc({ section: 'songs', query: ' 雨 ' }))).toEqual({ type: 'songs', q: '雨' });
});
```

Added to `web/src/lib/nav.test.ts`:

```ts
test('songs: no sorts, and entering the section opens nothing by itself', () => {
  expect(allowedSorts('songs')).toEqual([]);
  const s = navReducer(initialNav, { type: 'section', section: 'songs' });
  expect(current(s)).toMatchObject({ section: 'songs', open: null });
});
```

Added to `web/src/lib/prefs.test.ts`:

```ts
test('the English of a song is shown by default, and the choice round-trips', () => {
  expect(DEFAULT_PREFS.songEnglish).toBe(true);
  expect(readPrefs(store({ 'songs.english': serializePref('songEnglish', false) })).songEnglish).toBe(false);
  expect(readPrefs(store({ 'songs.english': 'maybe' })).songEnglish).toBe(true);
});
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -- web/src/lib`
Expected: FAIL: `./songs` cannot be found; `songRow` is not exported.

- [ ] **Step 3: Implement the types, the two API calls and the `lib` functions**

- `songRow`: `term` the title; `reading` the title reading unless it equals the title; `gloss` the artist through `baseText` (empty when there is none); `meta` `'1 word'` / `'N words'`, null for none; `long` by the rule the other rows use.
- `filterSongs`: a song matches when the folded query is part of its folded title, title reading or artist (`baseText`). Folding: NFKC, lower case, katakana to hiragana, all whitespace removed. An empty query keeps every song.
- `serializePref` writes any boolean preference as `'1'` / `'0'`.

- [ ] **Step 4: Teach `useLibrary` about songs**

- The list of songs is loaded on mount and again each time the section is entered, exactly as the grammar points are (`createLatest`, the previous list stays until the new one arrives, a failure sets the list's error line).
- A `songs` request is built like a `guide` request: filtered locally with `filterSongs`, one group of `songRow`s, never sent to the server, and its first row opens by itself when the request or the list changes (`defaultOpen`). Its count line is `songsCount(all, shown, q !== '')`. Its loading and error flags follow the list of songs as the guide's follow the points.
- An open song is fetched with `songApi` through the detail loader that fetches words and grammar points; `detail.song` holds it, and `detail.loading` / `detail.error` work as for the other two.
- `songCount` is the length of the loaded list.

- [ ] **Step 5: Run everything**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add web/src/types.ts web/src/api.ts web/src/lib web/src/ui/useLibrary.ts
git commit -m "feat(songs): the songs list and an open song in the library state"
```

---

### Task 6: The Songs section and the song page

**Files:**
- Create: `web/src/ui/SongPage.tsx`
- Modify: `web/src/ui/Icons.tsx`, `web/src/ui/Sidebar.tsx`, `web/src/ui/ListPane.tsx`, `web/src/ui/AppWindow.tsx`, `web/src/ui/ui.css`

**Interfaces:**
- Consumes: `lib.songCount`, `lib.detail.song`, `lib.detail.error`, `lib.dispatch` (Task 5); `usePrefs`, `setPref` (`web/src/ui/appearance.ts`) with `songEnglish`; `Ruby`, `MixedRuby`, `JapaneseRuns` (`web/src/ui/Ruby.tsx`); `splitLine`, `cleanGloss` (`web/src/lib/content.ts`).
- Produces: `export function SongIcon({ size }: { size?: number }): JSX.Element`; `export default function SongPage({ lib }: { lib: Library }): JSX.Element`; the CSS classes below.

There are no component tests in this project; this task is checked by the type check, the build, and the hand check at the end of the plan.

- [ ] **Step 1: The sidebar item**

- `SongIcon` on the 16 grid, drawn as the mock-up's note: `<path d="M6 12V3.9l7-1.5v8" />`, `<circle cx="4.3" cy="12" r="1.7" />`, `<circle cx="11.3" cy="10.4" r="1.7" />`.
- In `Sidebar.tsx`, "Songs" is the last item of the Library group with `lib.songCount` as its number, present only while `(lib.songCount ?? 0) > 0` or the open section is `songs`. `sectionLabel('songs')` answers `'Songs'`, which gives the toolbar its title; the toolbar's second line is already the list's count.

- [ ] **Step 2: The list pane**

In `ListPane.tsx`, while the section is `songs`: the search field's placeholder is `Search songs`; the list header's left side is the plain label `All songs`, with or without a query; there is no level switch. A song row's second line (the artist) is rendered through `JapaneseRuns`, so a Japanese name carries `lang="ja"`.

- [ ] **Step 3: The song page**

`SongPage` shows `lib.detail.song`. Until it has loaded the pane is an empty `<div className="detail-in">`, with `<p className="wd-error">` holding `lib.detail.error` when the load failed (Review Focus 3). Loaded:

```tsx
<div className={english ? 'detail-in sg-page' : 'detail-in sg-page no-en'}>
  <div className="sg-cols" data-words={words.length > 0}>
    <header className="wd-head">
      <h1 className="ga-title"><Ruby text={song.titleRuby} /></h1>
      {song.artist && <p className="sg-artist"><MixedRuby text={song.artist} /></p>}
      <div className="sg-bar">
        <span className="tag lesson">Your notes</span>
        <span className="wd-dot" aria-hidden="true">·</span>
        <span><JapaneseRuns text={song.file} /></span>
        <div className="seg" role="group" aria-label="Translation">
          <button type="button" aria-pressed={english} onClick={() => setPref('songEnglish', true)}>With English</button>
          <button type="button" aria-pressed={!english} onClick={() => setPref('songEnglish', false)}>Japanese only</button>
        </div>
      </div>
    </header>
    <div className="sg-lines">
      {/* one .sg-stanza per stanza; in it one .sg-line per line: */}
      <div className="sg-line">
        <p className="sg-ja"><Ruby text={line.ja} /></p>
        {line.en !== null && <p className="sg-en">{line.en}</p>}
      </div>
    </div>
    {/* left out when the song has no word lines */}
    <section className="wd-sec sg-words">
      <h2>Words in this song <span className="count">{words.length}</span></h2>
      <ul className="ga-notes">{/* one <li> per word line */}</ul>
    </section>
  </div>
</div>
```

- `english` is `usePrefs().songEnglish`.
- `.sg-lines` is left out when the song has no lines.
- A word row is the button the Grammar guide's "From your lessons" rows are (`ga-note`, `ga-note-term`, `ga-note-gloss`): the term is `<Ruby text={splitLine(w.raw).ja} />`, the meaning `cleanGloss(w.gloss).text`. Clicking it dispatches `{ type: 'link', open: { type: 'word', word } }` with a `WordRef` made from `w.word` (as `noteRef` does in `GrammarArticle.tsx`). A line whose `word` is null is the same row as a plain `<div className="ga-note">`, not a button.
- `AppWindow.tsx` renders `<SongPage key={detailKey} lib={lib} />` when the open item is a song.

- [ ] **Step 4: The styles, in `web/src/ui/ui.css` after the grammar-article rules**

```css
/* ===== Detail pane: song page ===== */

.sg-artist { margin: 8px 0 0; font-size: 16px; line-height: 1.5; color: var(--ink2); }

.sg-bar {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px;
  margin: 14px 0 0; font-size: 12px; color: var(--muted);
}
.sg-bar .seg { margin-left: auto; }
.sg-bar .seg button { font-size: 12px; color: var(--ink2); }

.sg-lines { margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--line2); }
.sg-stanza + .sg-stanza { margin-top: 36px; }
.sg-line + .sg-line { margin-top: 16px; }
/* Spaces are the singer's breaks: shown exactly as typed. */
.sg-ja { margin: 0; font-size: 23px; line-height: 2; color: var(--ink); white-space: pre-wrap; overflow-wrap: anywhere; }
/* Closer to its own line than to the next one's readings. */
.sg-en { margin: -7px 0 0; font: 14px/1.4 var(--gloss); color: var(--ink2); }
.sg-page.no-en .sg-en { display: none; }
.sg-page.no-en .sg-line + .sg-line { margin-top: 4px; }
```

The `.sg-bar` text colour must match what `.wd-meta` uses on a grammar-note page (read its rule and use the same token). The pressed segment keeps `.seg`'s own colour rule. The title needs the rule `h1.ga-title [lang='ja'] { font-family: inherit; }` already gives it; check the `<rt>` inside the title is sized and coloured by the app's existing `rt` rule and does not inherit the 34 px.

The wide layout, where the word page shows two columns or more:

```css
.detail-in.sg-page { max-width: none; }
.sg-cols { max-width: 640px; }

@container style(--cols: 2) or style(--cols: 3) {
  .sg-cols[data-words='true'] {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 760px));
    column-gap: 56px;
    align-items: start;
    max-width: none;
  }
  .sg-cols[data-words='true'] > .wd-head { grid-column: 1; grid-row: 1; }
  .sg-cols[data-words='true'] > .sg-lines { grid-column: 1; grid-row: 2; }
  /* Beside the sheet from its top, and in view while the sheet scrolls. */
  .sg-cols[data-words='true'] > .sg-words {
    grid-column: 2; grid-row: 1 / span 2;
    position: sticky; top: 30px;
    max-height: calc(100vh - 110px); overflow-y: auto;
    margin-top: 0;
  }
}
```

A song without word lines stays one column at any width. Check `.wd-sec`'s own top margin and the `max-height` against the real toolbar height when the page is on screen, and adjust those two numbers only.

- [ ] **Step 5: Run everything**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 6: Commit**

```bash
git add web/src/ui
git commit -m "feat(songs): the Songs section and the song page"
```

---

### Task 7: The word page's Songs section

**Files:**
- Modify: `web/src/lib/viewModel.ts` (`songLines`, `occurrenceRef`, `notePlaces`), `web/src/ui/Occurrence.tsx`, `web/src/ui/WordDetail.tsx`, `web/src/ui/ui.css`, `README.md`
- Test: `web/src/lib/viewModel.test.ts`

**Interfaces:**
- Consumes: `WordResponse.songs`, `OpenItem` of type `song` (Task 5); `isTextbookSource` (`web/src/lib/content.ts`).
- Produces:

```ts
// web/src/lib/viewModel.ts
export interface SongOccurrence { entry: Entry; slug: string | null }
/** A word's lines from songs: by song title in Japanese order, then file, then line; each with its song's address, null when that song has no page. */
export function songLines(occurrences: Entry[], songs: WordResponse['songs']): SongOccurrence[];

// web/src/ui/Occurrence.tsx: a new optional prop
song?: { title: string; onOpen: (() => void) | null };
```

- [ ] **Step 1: Write the failing tests in `web/src/lib/viewModel.test.ts`**

```ts
test('songLines: each line with its own song, found by file (Review Focus 4)', () => {
  const occ = [
    entry({ id: 1, source_type: 'song', source_ref: 'よる', file: 'songs/b.md', line: 9 }),
    entry({ id: 2, source_type: 'lesson' }),
    entry({ id: 3, source_type: 'song', source_ref: 'よる', file: 'songs/a.md', line: 4 }),
    entry({ id: 4, source_type: 'song', source_ref: 'あさ', file: 'songs/c.md', line: 2 }),
    entry({ id: 5, source_type: 'song', source_ref: 'よる', file: 'songs/a.md', line: 1 }),
  ];
  const songs = [{ file: 'songs/a.md', slug: 'song-a', title: 'よる' }, { file: 'songs/c.md', slug: 'song-c', title: 'あさ' }];
  expect(songLines(occ, songs).map((l) => [l.entry.id, l.slug])).toEqual([[4, 'song-c'], [5, 'song-a'], [3, 'song-a'], [1, null]]);
  expect(songLines(occ, undefined).map((l) => l.slug)).toEqual([null, null, null, null]);
  expect(songLines([entry({ source_type: 'lesson' })], songs)).toEqual([]);
});

test('a song title is a label as typed, even when it looks like a chapter (Review Focus 5)', () => {
  expect(occurrenceRef({ source_type: 'song', source_ref: 'Vitamin G', section: null })).toEqual({ kind: 'tag', text: 'Vitamin G', section: null });
  expect(occurrenceRef({ source_type: 'genki', source_ref: 'Genki G', section: null })).toMatchObject({ text: 'Genki Greetings' });
  expect(notePlaces([entry({ source_type: 'song', source_ref: 'Route L5', file: 'songs/r.md' })])).toEqual([{ label: 'Route L5', file: 'songs/r.md' }]);
});

// Passes before this task too; it pins the spec's "a word that is only in a song opens the song note".
test('the note of a word that is only in a song is the song note', () =>
  expect(sourceFile([entry({ source_type: 'song', source_ref: 'よる', file: 'songs/a.md' })])).toBe('songs/a.md'));
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test -- web/src/lib/viewModel.test.ts`
Expected: FAIL: `songLines` is not exported; `Vitamin G` comes back as `Vitamin Greetings`.

- [ ] **Step 3: Implement `songLines`; shorten labels with `sourceLabel` only for textbook sources in `occurrenceRef` and `notePlaces`**

- [ ] **Step 4: The section on the word page**

- `Occurrence.tsx`: with the `song` prop, the left cell shows `song.title` through `JapaneseRuns`: as a button (`className="occ-open occ-song"`, `aria-label` and `title` "Open this song") that calls `onOpen` when it is set, as plain text when it is null. Without the prop the row is as today, except that a tag's text also goes through `JapaneseRuns`, so a Japanese song title in "Mentioned in" carries `lang="ja"`.
- `WordDetail.tsx`: `otherNotes` no longer includes lines whose `source_type` is `'song'`. A section titled `Songs`, with the number of lines, comes after the Lessons / Lesson notes section and before "Mentioned in": one `Occurrence` per `songLines(occ, data.songs)` item, its `song.onOpen` dispatching `{ type: 'link', open: { type: 'song', slug } }` when the slug is known. The `notes` flag given to `pageGroups` counts these lines too.
- `ui.css`: `.occ-song` is the accent colour, wraps inside the 104 px cell (`white-space: normal; overflow-wrap: anywhere`) and is underlined on hover, as `.wd-ref` is.

- [ ] **Step 5: A "Songs" section in `README.md`, after "Grammar notes from the vault"**

It says: a song is a `.md` file directly in the vault's `songs/` folder; shows the made-up note of `tests/songVault.ts` as the format (title heading, optional `artist:`, `[!quote]` lyrics with `sung text - English`, a bare `>` line between stanzas, `[!example]` and `[!tip]` for its words); the sung text is shown exactly as typed; the word lines become words of the notes but never replace the main line or the kind of a word a lesson or textbook has; the lyric lines are shown on the song's page only; the index is rebuilt once at the first start after this change; lyrics are kept for private study, so the vault's remote stays private.

- [ ] **Step 6: Run everything**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add web/src/lib/viewModel.ts web/src/lib/viewModel.test.ts web/src/ui/Occurrence.tsx web/src/ui/WordDetail.tsx web/src/ui/ui.css README.md
git commit -m "feat(songs): a word page names the songs it is in"
```

---

## After the last task: the hand check

Done by whoever runs the plan, not by a task's implementer. A scratch copy of the vault with the made-up note of `tests/songVault.ts` added as `songs/rainy-day.md`; after `npm run build`, the server on port 3470 with `PORT`, `VAULT_PATH`, `DB_PATH`, `DICT_CHOICES_PATH` and `APP_DATA_DIR` all in the scratch folder. Never port 3456, never the real vault. Links that would open Obsidian or a website are not clicked.

- `/api/unparsed` is empty; `/api/status` has the entries and words of before plus the song's.
- The sidebar shows "Songs 1"; the list row shows title, reading, artist and "4 words"; the first row opens by itself; "Search songs" narrows by title, reading and artist.
- The page shows every line with its spaces as typed, readings above the kanji, English under each line; "Japanese only" hides the English and is still chosen after a reload.
- Every word row opens its word; 雨 keeps the textbook's line; 忘れる has its own page with a "Songs" section whose title opens the song; Back returns.
- In a wide window the word list sits at the right of the sheet and stays in view.
- In a light and a dark theme: contrast of the sung text, the readings, the English and the facts line measured, each at least 4.5:1.
- With the `songs/` folder removed from the scratch vault and the server started again: no Songs item, everything else as before.
- Editing the song file while the server runs: the list and the page show the change when the section is entered again.
