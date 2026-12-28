# Vault grammar notes as pages, with chart-row search

Date: 2026-12-28
Status: draft for the owner's approval

## 1. Intent

The owner keeps three reference notes in the vault's `grammar/` folder: counters
(`counters.md`), transitive and intransitive verb pairs
(`transitive-intransitive-verbs.md`) and a forms quick reference
(`grammar-quick-reference.md`). Their value is in their tables. The app reads
these files today but only picks up bullets inside callouts, so the tables are
invisible in the app.

The owner uses the app during italki lessons to look things up quickly. They
want the charts in the app, findable the way everything else is: by typing into
search. The app exists to follow the owner's own notes, so the vault stays the
only copy of this content.

## 2. Goals

1. Every note in the vault's `grammar/` folder appears as a page in the
   **Grammar guide**, rendered as written: headings, prose, callouts, lists,
   examples and tables.
2. Tables read as charts: a header row, readable cells, bold kept, sideways
   scroll when wide.
3. The main search finds a single chart row or column (typing `ひき`, `匹`,
   `閉まる` or `small animals`) and opening the hit lands on that row or column,
   highlighted.
4. A note edited in the vault shows its new content without restarting the app.

## 3. Non-goals

- Editing notes from the app. The app stays read-only on the vault.
- Any change to the SQLite layout (see §5).
- Markdown rendering for the existing Tofugu and lesson-point articles. Their
  text is left exactly as it renders today.
- Images, embeds, footnotes, nested lists deeper than one level, HTML other
  than `<br>`.
- Changing what `parseGrammarNote` indexes as words. Callout bullets in these
  notes keep becoming grammar entries as they do now.
- Romaji anywhere.

## 4. Anti-goals

- A chart hit must never take over an ordinary word lookup. Typing a word and
  getting its detail pane, as today, stays the default (§8.4).
- A malformed note must never stop the server from starting or break the
  Grammar guide list.

## 5. Approaches considered

**A. In-memory note store (chosen).** The server parses the `grammar/` notes at
startup and whenever the watcher reports a change, and keeps the pages and their
chart rows in memory. The API merges them with the database-backed grammar
points. No schema change. Three notes and a few hundred table rows make memory
and speed a non-issue.

**B. Store in SQLite.** Allow a third `source` value in `grammar_points` and add
a `chart_rows` table. Querying would match the existing pattern, but it needs a
schema version bump and a second "replace only the notes" indexing path, for
data that is small and fully derived from files.

**C. Copy the charts into the app's own `grammar-data/`.** No parsing work, but
two copies of the owner's notes that drift apart. Rejected by the owner.

A is chosen because it meets every goal without touching the database layout,
which the owner has asked not to change without a decision.

## 6. Server

### 6.1 Note parser

New module `src/notes/parseNote.ts`, a pure function from file text and file
name to a page:

```ts
interface NotePage {
  slug: string;              // see 6.2
  file: string;              // vault-relative, e.g. "grammar/counters.md"
  title: string;             // first "# " heading, else the file name without .md
  description: string;       // see below
  blocks: GrammarContentBlock[];
  cells: ChartCell[];        // searchable cells, see §7
}
```

`GrammarContentBlock` gains three things, all optional and unused by existing
articles: block types `callout` (`title?`, `text`) and `list` (`items`,
`ordered?`), `header?: boolean` on `table`, and headings keep their `level`
(2 or 3).

Mapping, in source order:

| In the note | Becomes |
|---|---|
| YAML frontmatter | dropped, except `description:` |
| `# Title` | page title, not a block |
| `## ` / `### ` | `heading` with level 2 / 3 |
| A `## Contents` section whose list items are all in-page links | dropped |
| A line that is only a wikilink (`[[note\|label]]`) | dropped |
| `---` rule | dropped |
| Paragraph | `paragraph` |
| `> [!type] Title` and its `>` lines | `callout` (title may be empty; lines joined with `\n`; a leading `- ` on a line is kept as a bullet) |
| Plain `>` quote of two lines where the second is all italic | `example` (`japanese`, `english`) |
| Other plain `>` quote | `callout` with no title |
| List item of the form `日本語。*→ English*` | `example` |
| Other list (bulleted or numbered) | `list` |
| Fenced code block | `formula`, one line per source line |
| Markdown table | `table` with `header: true`; the alignment row is dropped; `\|` in a cell is a literal pipe; short rows are padded with empty cells |

Inline text is passed through unchanged (`**bold**`, `*italic*`, `` `code` ``,
`<br>`, `漢字（かな）`), except that an inline wikilink becomes its label text.
Rendering inline markup is the UI's job (§8.2).

`description` is the frontmatter `description:` value if present. Otherwise, if
the first paragraph between the title and the first heading is wholly italic (a
subtitle line such as `*Core verb forms…*`), it is the description with the
italic markers removed, and that paragraph is left out of the blocks so it is
not shown twice. Otherwise the description is an empty string.

The parser never throws. Anything it does not recognise becomes a `paragraph`.

### 6.2 Slugs

A note's slug is `note-` plus its file name without `.md`, lowercased, when that
matches the existing `SLUG_RE` (`^[a-z0-9-]+$`). Otherwise it is `note-` plus
the first 8 hex characters of the SHA-1 of the file name. No bundled grammar
slug starts with `note-`; a test pins that.

### 6.3 Note store

New module `src/notes/store.ts`:

```ts
class NoteStore {
  load(vaultPath: string): void;                 // read every grammar/*.md
  update(vaultPath: string, relPath: string): void;
  remove(relPath: string): void;
  list(): GrammarPoint[];                        // source: 'notes', jlptLevel: null, categories: []
  get(slug: string): NotePage | null;
  searchPages(q: string): SearchResultWord[];    // kind 'grammar-point'
  searchRows(q: string): SearchResultWord[];     // kind 'chart-row', see §7
}
```

It follows the indexer's rules for which files count: `.md` files directly in
`grammar/` (case-insensitive), skipping names that start with `_` or `.`. A file
that cannot be read is skipped with a logged warning.

`GrammarPoint.source` gains the value `'notes'` in TypeScript only. Notes are
never written to the `grammar_points` table.

Wiring: `server.ts` creates one store, calls `load` after `indexVault`, passes
it to `createApp` and to `startWatcher`. The watcher calls `update` or `remove`
for files routed as `grammar`, alongside what it already does.

### 6.4 API

- `GET /api/grammar-points`: notes are included and sort **before** all other
  points, by title. With a `level` or `category` filter they are excluded.
- `GET /api/grammar-points/:slug`: for a note slug the response is
  `{ point, content: { content: blocks }, lessonNotes: [] }`, and `point` also
  carries `file`. An unknown `note-` slug is a 404, as for any slug.
- `GET /api/search`: when the scope is `all` or `grammar` with no textbook,
  results also include note pages matched by title or description (scored like
  other grammar points). Chart-row hits (§7) are added only in the `all` scope
  with no textbook.

## 7. Chart-row search

Each body cell and each header cell of every table is a searchable `ChartCell`:
its page, table number, row and column, the section heading above the table,
and three kinds of folded string built with the existing `foldForSearch`: the
**headword** (the cell's text before the first `<br>`, markup and furigana
removed), its **reading** (the same with each `漢字（かな）` replaced by the
kana) and the **full text** of the cell.

A cell often holds alternatives: `さんわ・さんば`, `ななにん・しちにん`,
`飲まされる / 飲ませられる`, or a header such as `日（にち・か）`. Headwords and
readings are split on `・`, `／` and ` / `, and each part counts as a headword
or reading of its own. So `さんば`, `しちにん` and `か` are exact matches.

Matching tiers, highest first:

| Tier | Condition | Score |
|---|---|---|
| exact | query equals a headword or reading | 1000 |
| word | query is a whole English word or phrase in the cell | 750 |
| prefix | headword or reading starts with the query | 600 |
| all words | query has two or more English words and each is a whole word somewhere in the row | 500 |
| substring | query appears anywhere in the cell's full text | 300 |

Rules:

- A one-character query matches the exact tier only.
- One hit per table row (its best cell). A header-cell hit stands for its
  column and is one hit per column.
- If a page has any exact-tier hit for a query, its prefix, all-words and
  substring hits are dropped.
- At most 3 chart-row hits are returned, best score first, ties by page title
  then position. They are added after the existing 50-result cap, not counted
  in it.

A hit is a `SearchResultWord` with `kind: 'chart-row'`, the page `slug`, and a
new optional field `anchor: { table: number; row: number | null; col: number | null }`
and how it is presented depends on where it landed:

| Hit | Anchor | Term and reading | Gloss |
|---|---|---|---|
| Header cell (a column) | `row: null`, `col` set | the header cell | the section heading above the table |
| Body cell of a grid table (§8.2) | `row` and `col` set | the matched cell | the column's header headword and the row's label, e.g. `本 · 3` |
| Body cell of any other table | `row` set, `col: null` | the matched cell if it contains Japanese, else the first cell in the row that does | the headwords of the row's other cells joined with ` · ` |

`sources` is `[{ sourceType: 'reference', sourceRef: <page title> }]`.

## 8. UI

### 8.1 Grammar guide list and page header

Note rows carry a **Your notes** tag (styled like the existing Lesson tag) and
no JLPT tag. The page header shows the title, the description, and a meta line:
the **Your notes** tag and the vault-relative file path.

The guide list is fetched again each time the Grammar guide section is entered,
so a note added or renamed in the vault appears without a restart. An open page
picks up edits the next time it is opened.

### 8.2 Rendering

Note pages (`point.source === 'notes'`) differ from existing articles in three
ways. Existing articles are untouched.

- **No heading filter.** `visibleBlocks` is not applied. Level-2 headings use
  the existing heading style; level-3 headings are one step smaller.
- **Inline markup.** A new pure function `parseInline(text)` in
  `web/src/lib/inline.ts` turns bold, italic, code and `<br>` into nodes; each
  text node then goes through the existing furigana handling. Runs of Japanese
  get `lang="ja"`.
- **New blocks.** `callout` renders as a tinted box with an accent left border
  and an optional bold title. `list` renders as a normal bulleted or numbered
  list.

Tables with `header: true` render the first row as `<thead>` with `<th>`
cells. When the header's first cell is empty the table is a **grid**: its first
column renders as row headers, and its cells do not wrap. Other tables wrap as
they do today. Every table row gets a DOM id from its table and row number.

Bold inside a table cell is weight 700 in the accent colour.

All colours come from theme tokens or `color-mix` of theme tokens. Text on the
callout tint and on a highlighted cell (§8.3) must keep 4.5:1 in all ten palette
sets; the existing contrast test is extended to cover those blends. If accent
text fails on the highlight tint in any set, bold in highlighted cells falls
back to the ink colour.

### 8.3 Opening a chart hit

`OpenItem` for a grammar point gains the optional `anchor`. `openKey` includes
it, so two hits on one page are distinct rows and selecting a second hit on the
same page works. When the page content has rendered, the anchored row (or the
column's header cell) is scrolled to the middle of the pane without animation,
and the target is tinted: the whole column for a column hit, the single cell
for a grid hit, the whole row otherwise. Opening the page from the guide list
has no anchor and no tint.

### 8.4 Search results

In the **All** section, a new **Charts** group shows chart-row hits above
**Words**. Each row shows the term and reading, the gloss, a **Chart** tag and
the page title.

The Grammar guide's own search box is unchanged: it filters the list of pages
by title and description, so typing `counter` there finds the Counters page but
typing `ひき` finds nothing. Finding a single row is the job of the All
section's search.

**Charts are never opened automatically.** When results arrive, the row that
opens by default is the first row outside the Charts group, as today; the chart
rows sit above it, one arrow-key press or click away. Only when the Charts
group is the whole result list does its first row open by default.

## 9. Changes in the vault

Two small edits, both by hand rather than by the app:

1. Add a `description:` line to the frontmatter of `counters.md` and
   `transitive-intransitive-verbs.md`, so their list rows and headers have a
   one-line summary. `grammar-quick-reference.md` already has an italic line
   under its title that serves.
2. Extend the "File type 3: Grammar notes" section of
   `_claude-formatting-guide.md` to say that these notes are shown as pages,
   that table rows are searchable, how the slug and description are derived,
   and which Markdown is supported.

## 10. Testing

- **Parser:** one test per row of the mapping table, plus: no title, empty
  file, table with uneven rows, escaped pipes, a callout containing bullets, a
  note that is only frontmatter.
- **Store:** load, update and remove; slug rules including a non-ASCII file
  name; an unreadable file is skipped.
- **Chart search:** each tier, split alternatives, the three presentations in
  the hit table, the one-character rule, per-row and per-column
  de-duplication, the exact-suppresses-weaker rule, the cap of 3, kana and
  kanji and English queries, a query containing regex characters.
- **API:** notes listed first; excluded under level and category filters;
  detail for a note; 404 for a removed note; search returns page hits in `all` and `grammar` scope,
  chart-row hits in `all` scope only, and neither in `vocab`, `sentence` or
  textbook scope.
- **UI logic:** `parseInline`; grouping with the Charts group; unique row keys
  for two hits on one page; the default-open rule in §8.4; the reducer treats
  two anchors on one slug as different items.
- **Hands-on checklist:** new items for the three real notes in light and dark,
  a wide grid scrolling sideways, a chart hit landing on its row, and a vault
  edit appearing after re-entering the guide.

## 11. Left to the builder

- Exact class names, spacing and the tint percentages, within the token and
  contrast rules above.
- How the scroll-to-anchor waits for content (effect timing).
- Internal shape of `ChartCell` and of `parseInline`'s node type.
- File layout of tests.

## 12. Constraints carried over

IME guards stay as they are. Every Japanese string has `lang="ja"`. Motion is
limited to `background-color` and `color` at 120 ms. The vault is never written
by the app. No romaji.
