# Vault Grammar Notes as Pages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show every note in the vault's `grammar/` folder as a Grammar guide page with its tables rendered as charts, and let the All search land on a single chart row, column or cell.

**Architecture:** The server parses `grammar/*.md` into the existing grammar content-block format and keeps pages and their searchable chart cells in an in-memory `NoteStore`, refreshed by the existing file watcher. The API merges store data with the database-backed grammar points. The UI renders note pages with a Markdown-aware inline renderer and a table renderer with header rows, and opens chart hits at an anchor.

**Tech Stack:** TypeScript, Hono 4, `node:sqlite` (unchanged), React 19 + Vite 8, vitest 4. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-vault-grammar-notes-design.md`

## Global Constraints

- No SQLite change: `SCHEMA_VERSION` in `src/db.ts` stays `3`; no table, column or CHECK is added or altered. Notes are never written to `grammar_points`.
- Existing Tofugu and lesson-point articles render exactly as today: `visibleBlocks` still applies to them, and their text is not parsed for `**`, `*`, `` ` `` or `<br>`.
- The app never writes to the vault.
- Note slug: `note-` + file name without `.md`, lowercased, when that matches `^[a-z0-9-]+$`; otherwise `note-` + first 8 hex chars of the SHA-1 of the file name.
- Chart-row hits: at most 3 per search, only for `kind === 'all'` with no textbook, added after the 50-result cap.
- Tier scores: exact 1000, word 750, prefix 600, all words 500, substring 300.
- Charts are never opened automatically unless the Charts group is the whole list.
- Colours in `web/src/ui/ui.css` come only from theme tokens or `color-mix` of theme tokens. Text contrast is at least 4.5:1 in all ten palette sets.
- Motion: only `background-color` and `color`, 120 ms. Scroll-to-anchor is instant.
- Every Japanese string is inside an element with `lang="ja"`. No romaji in any UI text or test fixture shown to users.
- IME guards (`e.isComposing || e.keyCode === 229`) are not touched.
- Never commit anything under `.superpowers/`, `.playwright-mcp/`, `release/` or `dist-electron/`.
- Commit messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Checks that must pass after every task: `npm test` and `npm run typecheck`.

## Review Focus

- **CRLF or trailing spaces in a note:** a note saved with `\r\n` parses to the same blocks as its `\n` twin. (Task 1)
- **Markup wrapped around furigana and `<br>` variants:** `**三本（さんぼん）**` renders bold with ruby, and `<br>`, `<br/>` and `<br />` all break the line. (Task 5)
- **Queries made only of separators or punctuation:** `・`, `/`, `(`, `〜` and a whitespace-only query return no chart hits and never throw. (Task 2)
- **Stale anchors:** opening a chart hit whose row no longer exists (the note was shortened) shows the page from the top with no tint and no error; a hit on a deleted note shows the existing not-found state. (Tasks 4 and 7)
- **Files the store must ignore:** `grammar/_draft.md`, `grammar/.hidden.md`, `grammar/notes.txt` and `grammar/sub/deep.md` never become pages, at load or through the watcher. (Task 3)

---

### Task 1: Note parser

**Files:**
- Modify: `src/grammar/types.ts`
- Create: `src/notes/parseNote.ts`
- Test: `src/notes/parseNote.test.ts`

**Interfaces:**
- Produces, in `src/grammar/types.ts`: `GrammarContentBlock.type` gains `'callout' | 'list'`; new optional fields `title?: string`, `items?: string[]`, `ordered?: boolean`, `header?: boolean`. `GrammarPoint.source` becomes `'tofugu' | 'lessons' | 'notes'`.
- Produces: `parseNote(text: string, fileName: string): ParsedNote` with `interface ParsedNote { title: string; description: string; blocks: GrammarContentBlock[] }`.

- [ ] **Step 1: Write the failing tests** in `src/notes/parseNote.test.ts`, one per row of the mapping table in spec §6.1. Exact expectations:

```ts
const p = (s: string) => parseNote(s, 'sample.md');
expect(p('---\ntags: [a]\ndescription: One line\n---\n# 題 — Title\n').title).toBe('題 — Title');
expect(p('---\ndescription: One line\n---\n# T\n').description).toBe('One line');
expect(p('# T\n\n*Core forms*\n\n## A\ntext').description).toBe('Core forms');
expect(p('# T\n\n*Core forms*\n\n## A\ntext').blocks[0]).toEqual({ type: 'heading', level: 2, text: 'A' }); // the subtitle is not repeated as a block
expect(p('# T\n\nplain intro\n\n## A\nx').description).toBe('');
expect(p('---\ndescription: One line\n---\n# T\n\n*Sub*\n').blocks).toEqual([{ type: 'paragraph', text: '*Sub*' }]); // frontmatter wins; the italic line stays
expect(p('> [!tip]+ Folded\n> x').blocks).toEqual([{ type: 'callout', title: 'Folded', text: 'x' }]);
expect(p('no heading here').title).toBe('sample');
expect(p('# T\n## A\n### B\nx').blocks.slice(0, 2)).toEqual([
  { type: 'heading', level: 2, text: 'A' }, { type: 'heading', level: 3, text: 'B' }]);
expect(p('# T\n## Contents\n1. [[#A]]\n2. [[#B]]\n## A\nx').blocks[0]).toEqual({ type: 'heading', level: 2, text: 'A' });
expect(p('# T\n[[home|← Back]]\n\n---\n\npara [[x|label]] end').blocks).toEqual([{ type: 'paragraph', text: 'para label end' }]);
expect(p('> [!info] The Rule\n> line one\n> - bullet').blocks).toEqual([{ type: 'callout', title: 'The Rule', text: 'line one\n- bullet' }]);
expect(p('> 猫（ねこ）です。\n> *It is a cat.*').blocks).toEqual([{ type: 'example', japanese: '猫（ねこ）です。', english: 'It is a cat.' }]);
expect(p('> just a quote').blocks).toEqual([{ type: 'callout', title: '', text: 'just a quote' }]);
expect(p('- 雨（あめ）だ。*→ It is rain.*').blocks).toEqual([{ type: 'example', japanese: '雨（あめ）だ。', english: 'It is rain.' }]);
expect(p('- one\n- two').blocks).toEqual([{ type: 'list', items: ['one', 'two'], ordered: false }]);
expect(p('1. one\n2. two').blocks).toEqual([{ type: 'list', items: ['one', 'two'], ordered: true }]);
expect(p('```\na\nb\n```').blocks).toEqual([{ type: 'formula', text: 'a\nb' }]);
expect(p('| A | B |\n|---|:-:|\n| 1 | x \\| y |\n| 2 |').blocks).toEqual([
  { type: 'table', header: true, rows: [['A', 'B'], ['1', 'x | y'], ['2', '']] }]);
expect(p('# T\n## A\r\ntext\r\n')).toEqual(p('# T\n## A\ntext\n'));
expect(p('').blocks).toEqual([]);
expect(p('---\ntags: [a]\n---\n').blocks).toEqual([]);
```

- [ ] **Step 2: Run** `npx vitest run src/notes/parseNote.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Extend the types** in `src/grammar/types.ts` as listed under Interfaces.
- [ ] **Step 4: Implement `parseNote`** as a line scanner (no Markdown library). Inline text is kept verbatim except that `[[target|label]]` becomes `label` and `[[target]]` becomes `target`. It never throws; unrecognised lines become paragraphs. Consecutive non-blank prose lines join into one paragraph with a space.
- [ ] **Step 5: Run** `npx vitest run src/notes/parseNote.test.ts`, then `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(notes): parse vault grammar notes into content blocks`.

### Task 2: Chart cells and row search

**Files:**
- Modify: `src/search.ts` (type only)
- Create: `src/notes/chart.ts`
- Test: `src/notes/chart.test.ts`

**Interfaces:**
- Consumes: `GrammarContentBlock` from Task 1; `foldForSearch` from `src/lib/japanese.ts`; `SearchResultWord` from `src/search.ts`.
- Produces, in `src/search.ts`: `export interface ChartAnchor { table: number; row: number | null; col: number | null }` and `SearchResultWord.anchor?: ChartAnchor`.
- Produces, in `src/notes/chart.ts`: `chartCells(blocks: GrammarContentBlock[]): ChartCell[]` and `searchChartRows(pages: { slug: string; title: string; cells: ChartCell[] }[], q: string): SearchResultWord[]`. `ChartCell`'s shape is the implementer's, but it must record `table` (0-based among table blocks), `row` (0-based among body rows, `null` for a header cell) and `col`.

- [ ] **Step 1: Write the failing tests.** Build one fixture page with three tables through `parseNote`: an overview table under `## The essential counters` (`Counter | Counts | Examples`, row `匹（ひき） | small and medium animals | cats, dogs`), a grid under `## Reading charts` (`| | 本（ほん） | 匹（ひき） | 羽（わ） |`, rows `1 | **いっぽん** | **いっぴき** | いちわ` and `3 | **さんぼん** | **さんびき** | さんわ・**さんば**`), and a pairs table under `## Pairs` (`English | Transitive | Intransitive`, row `Close | 閉める（しめる）<br>*窓を閉めた。 — I closed it.* | 閉まる（しまる）<br>*店が閉まった。 — It closed.*`). Assertions:

```ts
const hit = (q: string) => searchChartRows([page], q);
expect(hit('さんぼん')[0]).toMatchObject({ kind: 'chart-row', slug: page.slug, term: 'さんぼん', gloss: '本 · 3', score: 1000, anchor: { table: 1, row: 1, col: 1 } });
expect(hit('ひき').map((h) => h.anchor)).toEqual([{ table: 0, row: 0, col: null }, { table: 1, row: null, col: 2 }]); // exact hits only: にひき-style substrings dropped
expect(hit('匹')[1]).toMatchObject({ term: '匹', reading: 'ひき', gloss: 'Reading charts' }); // the section heading above the grid
expect(hit('さんば')[0]).toMatchObject({ score: 1000, anchor: { table: 1, row: 1, col: 3 } });
expect(hit('しまる')[0]).toMatchObject({ term: '閉まる', reading: 'しまる', gloss: 'Close · 閉める', anchor: { table: 2, row: 0, col: null } });
expect(hit('close')[0]).toMatchObject({ term: '閉める', score: 1000 }); // the cell is exactly "Close"
expect(hit('dogs')[0]).toMatchObject({ term: '匹', reading: 'ひき', score: 750, anchor: { table: 0, row: 0, col: null } });
expect(hit('small animals')[0]).toMatchObject({ score: 500, anchor: { table: 0, row: 0, col: null } });
expect(hit('さん').every((h) => h.score === 600)).toBe(true);
expect(hit('い')).toEqual([]); // one character: exact tier only
for (const q of ['・', '/', '(', '〜', '   ', '']) expect(hit(q)).toEqual([]);
expect(hit('a.*')).toEqual([]);
```

Also: with five pages each holding an exact hit, `searchChartRows` returns 3 results ordered by page title; every result has `normTerm: null`, `occurrenceCount: 0`, `lessonCount: 0` and `sources: [{ sourceType: 'reference', sourceRef: <page title> }]`.

- [ ] **Step 2: Run** `npx vitest run src/notes/chart.test.ts`. Expected: FAIL.
- [ ] **Step 3: Add `ChartAnchor` and `anchor?`** to `src/search.ts`.
- [ ] **Step 4: Implement `chartCells` and `searchChartRows`** per spec §7: strip `**`, `*`, `` ` `` before indexing; headword is the text before the first `<br>` with furigana groups removed; reading replaces each `漢字（かな）` by the kana; alternatives split on `・`, `／` and ` / `; a table is a grid when its header's first cell is empty; English matching uses whole-word tests built with escaped query text.
- [ ] **Step 5: Run** the test file, `npm test`, `npm run typecheck`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(notes): index chart cells and search them`.

### Task 3: Note store

**Files:**
- Create: `src/notes/store.ts`
- Test: `src/notes/store.test.ts`

**Interfaces:**
- Consumes: `parseNote`, `chartCells`, `searchChartRows`.
- Produces: `noteSlug(fileName: string): string`; `interface NotePage { slug: string; file: string; title: string; description: string; blocks: GrammarContentBlock[]; cells: ChartCell[] }`; `class NoteStore` with `load(vaultPath: string): void`, `update(vaultPath: string, relPath: string): void`, `remove(relPath: string): void`, `list(): GrammarPoint[]`, `get(slug: string): NotePage | null`, `searchPages(q: string): SearchResultWord[]`, `searchRows(q: string): SearchResultWord[]`.

- [ ] **Step 1: Write the failing tests** using a temp directory:

```ts
expect(noteSlug('counters.md')).toBe('note-counters');
expect(noteSlug('Verb Pairs.md')).toMatch(/^note-[0-9a-f]{8}$/);
expect(noteSlug('助数詞.md')).toMatch(/^note-[0-9a-f]{8}$/);
// vault/grammar: counters.md, pairs.md, _draft.md, .hidden.md, notes.txt, sub/deep.md
store.load(vault);
expect(store.list().map((p) => p.slug)).toEqual(['note-counters', 'note-pairs']);
expect(store.list()[0]).toMatchObject({ source: 'notes', jlptLevel: null, categories: [] });
expect(store.get('note-counters')!.file).toBe('grammar/counters.md');
store.update(vault, 'grammar/_draft.md'); store.update(vault, 'grammar/sub/deep.md'); store.update(vault, 'lessons/2026/2026-01.md');
expect(store.list()).toHaveLength(2);
// rewrite counters.md with a new title, then:
store.update(vault, 'grammar/counters.md'); expect(store.get('note-counters')!.title).toBe('New title');
store.remove('grammar/pairs.md'); expect(store.get('note-pairs')).toBeNull();
store.update(vault, 'grammar/missing.md'); // file does not exist: no throw, nothing added
new NoteStore().load('/no/such/vault'); // no throw
```

`searchPages('counter')` returns one result with `kind: 'grammar-point'`, `slug: 'note-counters'`, `sources: [{ sourceType: 'reference', sourceRef: 'Notes' }]` and score 400 (title substring); an exact title match scores 1000 and a title prefix 600, matching the grammar-point tiers in `src/search.ts`. No bundled slug starts with `note-`: assert it over `loadGrammarPoints('./grammar-data')`.

- [ ] **Step 2: Run** `npx vitest run src/notes/store.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `noteSlug` and `NoteStore`. `list()` is sorted by title with `localeCompare(…, 'ja')`. The `grammar` folder name is matched case-insensitively and only direct children count. Read errors log one `console.warn` line and skip the file.
- [ ] **Step 4: Run** the test file, `npm test`, `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(notes): in-memory store for vault grammar notes`.

### Task 4: Server wiring and API

**Files:**
- Modify: `src/server.ts`, `src/watcher.ts`, `src/app.ts`, `src/search.ts`
- Create: `src/notes/merge.ts`
- Test: `src/app.test.ts`, `src/notes/merge.test.ts`, `tests/fixture.ts`

**Interfaces:**
- Consumes: `NoteStore`.
- Produces: `AppOptions.notes?: NoteStore | null`; `startWatcher(db, vaultPath, notes?: NoteStore)`; `export function compareResults(a: SearchResultWord, b: SearchResultWord): number` in `src/search.ts` (the existing sort, extracted unchanged); `mergeNoteHits(base: SearchResultWord[], pages: SearchResultWord[], rows: SearchResultWord[]): SearchResultWord[]` returning `[...base, ...pages]` sorted with `compareResults` and cut to 50, followed by `rows`.
- Produces, HTTP: `GET /api/grammar-points` lists notes first; `GET /api/grammar-points/:slug` for a note returns `{ point: { …, file }, content: { content: blocks }, lessonNotes: [] }`; `GET /api/search` includes page hits for `all` and `grammar` scope and chart-row hits for `all` scope, both only with no textbook.

- [ ] **Step 1: Extend `tests/fixture.ts`** so `makeFixtureVault` also writes `grammar/counters.md` (title `助数詞 — Counters`, one overview table with a `匹（ひき）` row and one grid). If an existing assertion counts vault files or grammar entries, update that number in the same step and say so in the report.
- [ ] **Step 2: Write the failing tests** in `src/app.test.ts`, creating the app with `notes: store` after `store.load(vault)`:

```ts
const list = await (await app.request('/api/grammar-points')).json();
expect(list.results[0]).toMatchObject({ slug: 'note-counters', source: 'notes', jlptLevel: null });
expect(list.total).toBe(5); // 4 fixture points + 1 note
expect((await (await app.request('/api/grammar-points?level=N5')).json()).results.some((r) => r.source === 'notes')).toBe(false);
const page = await (await app.request('/api/grammar-points/note-counters')).json();
expect(page.point.file).toBe('grammar/counters.md');
expect(page.content.content.some((b) => b.type === 'table' && b.header)).toBe(true);
expect(page.lessonNotes).toEqual([]);
expect((await app.request('/api/grammar-points/note-gone')).status).toBe(404);
const s = await (await app.request('/api/search?q=' + encodeURIComponent('ひき'))).json();
expect(s.results.at(-1)).toMatchObject({ kind: 'chart-row', slug: 'note-counters' });
for (const extra of ['&kind=vocab', '&kind=sentence', '&kind=grammar', '&textbook=Genki'])
  expect((await (await app.request('/api/search?q=' + encodeURIComponent('ひき') + extra)).json()).results.some((r) => r.kind === 'chart-row')).toBe(false);
expect((await (await app.request('/api/search?q=counters&kind=grammar')).json()).results.some((r) => r.slug === 'note-counters')).toBe(true);
```

Also: with no `notes` option every existing test still passes unchanged, and after `store.remove('grammar/counters.md')` the detail route answers 404. In `src/notes/merge.test.ts`: 60 base results plus 2 pages plus 3 rows returns 53 items whose last three are the rows.

- [ ] **Step 3: Run** `npx vitest run src/app.test.ts src/notes/merge.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement.** In `server.ts` create one `NoteStore`, call `load` after `indexVault` (also on the branch that keeps a stale index), pass it to `startWatcher` and `createApp`. In `watcher.ts` call `notes.update` on `add`/`change` and `notes.remove` on `unlink`, inside the existing debounce, for every `.md` path (the store decides relevance). In `app.ts` merge as specified; note slugs are looked up in the store before the database.
- [ ] **Step 5: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(notes): serve vault grammar notes and chart hits over the API`.

### Task 5: Inline Markdown parser (UI library)

**Files:**
- Create: `web/src/lib/inline.ts`
- Test: `web/src/lib/inline.test.ts`

**Interfaces:**
- Produces: `type InlineNode = { type: 'text'; text: string } | { type: 'bold' | 'italic'; children: InlineNode[] } | { type: 'code'; text: string } | { type: 'br' }` and `parseInline(text: string): InlineNode[]`.

- [ ] **Step 1: Write the failing tests:**

```ts
expect(parseInline('plain')).toEqual([{ type: 'text', text: 'plain' }]);
expect(parseInline('a **b** c')).toEqual([{ type: 'text', text: 'a ' }, { type: 'bold', children: [{ type: 'text', text: 'b' }] }, { type: 'text', text: ' c' }]);
expect(parseInline('*窓を閉めた。 — I closed it.*')).toEqual([{ type: 'italic', children: [{ type: 'text', text: '窓を閉めた。 — I closed it.' }] }]);
expect(parseInline('**三本（さんぼん）**')).toEqual([{ type: 'bold', children: [{ type: 'text', text: '三本（さんぼん）' }] }]);
expect(parseInline('**a *b* c**')[0]).toMatchObject({ type: 'bold', children: [{ type: 'text', text: 'a ' }, { type: 'italic' }, { type: 'text', text: ' c' }] });
expect(parseInline('`を + 他動詞`')).toEqual([{ type: 'code', text: 'を + 他動詞' }]);
for (const br of ['<br>', '<br/>', '<br />', '<BR>']) expect(parseInline('a' + br + 'b')).toEqual([{ type: 'text', text: 'a' }, { type: 'br' }, { type: 'text', text: 'b' }]);
expect(parseInline('2 * 3 * 4')).toEqual([{ type: 'text', text: '2 * 3 * 4' }]); // spaced asterisks are literal
expect(parseInline('**open')).toEqual([{ type: 'text', text: '**open' }]); // unclosed markers are literal
expect(parseInline('')).toEqual([]);
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/inline.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `parseInline`.** Emphasis opens only when the marker is followed by a non-space and closes only when preceded by a non-space. No HTML other than the `br` variants is recognised; any other `<…>` stays literal text.
- [ ] **Step 4: Run** the test file, `npm test`, `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): inline Markdown parser for note pages`.

### Task 6: View model and navigation

**Files:**
- Modify: `web/src/types.ts`, `web/src/lib/viewModel.ts`, `web/src/lib/nav.ts`
- Test: `web/src/lib/viewModel.test.ts`, `web/src/lib/nav.test.ts`

**Interfaces:**
- Produces, in `web/src/types.ts`: `ChartAnchor` (same shape as the server's); `SearchResultWord.anchor?: ChartAnchor`; `GrammarContentBlock` gains the Task 1 fields and types; `GrammarPointSummary.file?: string`.
- Produces, in `viewModel.ts`: `OpenItem`'s grammar-point member becomes `{ type: 'grammar-point'; slug: string; anchor?: ChartAnchor }`; `openKey` returns `'g:' + slug` with no anchor and `'g:' + slug + '#' + table + '.' + (row ?? 'h') + '.' + (col ?? 'x')` with one; `ListRow` gains `noteTag: string | null`; `SEARCH_GROUPS` starts with `{ title: 'Charts', kinds: ['chart-row'] }`; `export const CHARTS_GROUP = 'Charts'`; `defaultOpen(groups: ListGroup[]): OpenItem | null`.

- [ ] **Step 1: Write the failing tests:**

```ts
const chart = { ...base, kind: 'chart-row', slug: 'note-counters', term: '匹', reading: 'ひき', gloss: 'small and medium animals', sources: [{ sourceType: 'reference', sourceRef: '助数詞 — Counters' }], anchor: { table: 0, row: 4, col: null } };
const row = wordRow(chart);
expect(row.open).toEqual({ type: 'grammar-point', slug: 'note-counters', anchor: { table: 0, row: 4, col: null } });
expect(row).toMatchObject({ key: 'g:note-counters#0.4.x', noteTag: 'Chart', meta: '助数詞 — Counters', term: '匹', reading: 'ひき' });
expect(openKey({ type: 'grammar-point', slug: 's', anchor: { table: 1, row: null, col: 2 } })).toBe('g:s#1.h.2');
expect(grammarRow({ ...point, source: 'notes', jlptLevel: null })).toMatchObject({ noteTag: 'Your notes', lesson: false, level: null });
expect(grammarRow({ ...point, source: 'lessons' }).noteTag).toBeNull();
const groups = groupSearch([word, chart, sentence]);
expect(groups.map((g) => g.title)).toEqual(['Charts', 'Words', 'Sentences']);
expect(defaultOpen(groups)).toEqual(groups[1].rows[0].open); // first row outside Charts
expect(defaultOpen(groupSearch([chart]))).toEqual(groupSearch([chart])[0].rows[0].open);
expect(defaultOpen([])).toBeNull();
```

In `nav.test.ts`: with a grammar point open at anchor A, a `select` of the same slug at anchor B changes `open`; a `select` of the same slug and same anchor returns the same state object.

- [ ] **Step 2: Run** `npx vitest run web/src/lib/viewModel.test.ts web/src/lib/nav.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Every existing `ListRow` builder sets `noteTag: null`. `wordRow` treats `kind === 'chart-row'` like a grammar point and passes `r.anchor` through.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass (typecheck may flag `ui/` files that build `ListRow`s; fix them by setting `noteTag: null`).
- [ ] **Step 5: Commit** `feat(ui): chart rows, anchors and the default-open rule in the view model`.

### Task 7: Rendering, list rows and anchor behaviour

**Files:**
- Modify: `web/src/ui/GrammarArticle.tsx`, `web/src/ui/ListPane.tsx`, `web/src/ui/useLibrary.ts`, `web/src/ui/AppWindow.tsx`, `web/src/ui/ui.css`
- Create: `web/src/ui/NoteBlocks.tsx`
- Test: `web/src/lib/theme.test.ts`

**Interfaces:**
- Consumes: `parseInline`, `InlineNode`, `defaultOpen`, `CHARTS_GROUP`, `ChartAnchor`, `ListRow.noteTag`, the note detail response from Task 4.
- Produces: `NoteBlocks({ blocks, anchor }: { blocks: GrammarContentBlock[]; anchor: ChartAnchor | null })`, the renderer used when `point.source === 'notes'`.

- [ ] **Step 1: Extend the contrast test** in `web/src/lib/theme.test.ts`. Add the two blends this task introduces as named constants exported from `web/src/lib/theme.ts` (`CALLOUT_TINT` and `ANCHOR_TINT`, each `{ token, percent }` mixed over the detail background) and assert, for all ten palette sets, that ink on each blend is at least 4.5:1 and that accent on the page background is at least 4.5:1. Assert accent on `ANCHOR_TINT` too; if it fails in any set, the CSS in Step 4 uses ink for bold inside a tinted cell and the test asserts ink there instead. Run `npx vitest run web/src/lib/theme.test.ts`. Expected: FAIL (constants missing).
- [ ] **Step 2: Implement `NoteBlocks`.** Headings: level 2 as `h3.ga-h`, level 3 as `h4.ga-h.sub`. `paragraph`, `callout` (box with optional bold title; `\n` separates lines; a line starting `- ` shows as a bullet), `list`, `example` (existing `.ga-ex` markup), `formula`, `table`. Inline text goes through `parseInline`; each text node goes through the existing furigana handling (`Ruby`/`parseFurigana`), and any run containing kana or kanji is wrapped in `<span lang="ja">`. Tables with `header: true` render `<thead>` with `<th scope="col">`; a table whose first header cell is empty gets class `grid` and its first body column renders as `<th scope="row">`. Table `n` (0-based among table blocks) gives its header row `id="ct-n-h"` and body row `r` `id="ct-n-r"`; every cell has `data-col`.
- [ ] **Step 3: Anchor behaviour** inside `NoteBlocks`: after the blocks are in the DOM, when `anchor` is non-null and its row (or header) element exists, call `scrollIntoView({ block: 'center' })` with no smooth behaviour and add class `hit` to the cell (`row` and `col` set), to every cell of the column (`row` null), or to the row (`col` null). When the element does not exist, do nothing. `AppWindow` already resets scroll on `detailKey` change; make sure the anchor scroll runs after that reset.
- [ ] **Step 4: Styles** in `ui.css`: `thead th` and grid row headers with a tinted background and weight 600; `.ga-table.grid td, .ga-table.grid th { white-space: nowrap }`; `.ga-table strong` weight 700 in the accent colour; `.hit` background using `ANCHOR_TINT`'s token and percent; `.ga-callout` using `CALLOUT_TINT` with a 3px accent left border; `h4.ga-h.sub` one step smaller than `.ga-h`. Transitions limited to `background-color`/`color` 120 ms.
- [ ] **Step 5: `GrammarArticle.tsx`:** when `point.source === 'notes'`, skip `visibleBlocks`, render `NoteBlocks` with the open item's anchor, show the meta line as a `Your notes` tag plus `point.file`, and omit the "From your lessons" section. Every other source follows the existing path untouched.
- [ ] **Step 6: `ListPane.tsx`:** render `row.noteTag` as `<span className="tag lesson">`. `useLibrary.ts`: both `auto` dispatches use `defaultOpen(groups)` in place of the first flattened row; the guide list is fetched again whenever the section changes to `guide` (keep showing the previous list until the new one arrives).
- [ ] **Step 7: Run** `npm test`, `npm run typecheck` and `npm run build`. Expected: all pass.
- [ ] **Step 8: Check in a real window.** Start the server from source on a spare port with a scratch database (`PORT=3470 DB_PATH=<scratch>/check.db npx tsx src/server.ts`), open `http://127.0.0.1:3470`, and confirm: the three notes are first in Grammar guide with a `Your notes` tag; the Counters page shows header rows and bold accent readings; searching `ひき` in All shows a Charts group above Words while the first word is the open item; opening the chart row scrolls to and tints the 匹 column; searching `さんぼん` tints one cell; a Tofugu article (`Numbers and Counters`) looks as it did. Stop the server by its pid. Record what was seen in the task report.
- [ ] **Step 9: Commit** `feat(ui): render vault grammar notes and open chart hits at their row`.

### Task 8: Documentation and the vault

**Files:**
- Modify: `README.md`, `docs/superpowers/manual-checklist.md`
- Outside the repository, done by the controller and not by a subagent: the vault's `grammar/counters.md`, `grammar/transitive-intransitive-verbs.md` and `_claude-formatting-guide.md`

- [ ] **Step 1: README.** Add a short "Grammar notes from the vault" section: where the notes live, that they appear in Grammar guide, how the slug and description are derived, which Markdown is supported, and that chart rows are searchable from All.
- [ ] **Step 2: Manual checklist.** Add unticked items: the three real notes in light and dark; a wide grid scrolling sideways with no wrapped cells; a column hit, a cell hit and a row hit each landing and tinting correctly; a word lookup still opening the word when a chart row is listed above it; a vault edit appearing after re-entering Grammar guide.
- [ ] **Step 3: Commit** `docs: vault grammar notes in README and the manual checklist`.
- [ ] **Step 4 (controller, in the vault):** add `description:` to the frontmatter of the two notes named in spec §9 and extend "File type 3" in `_claude-formatting-guide.md`. Check `curl -s localhost:3456/api/unparsed` if the owner's app is running. Do not commit or push the vault without the owner's say-so, and leave any change already staged there untouched.
