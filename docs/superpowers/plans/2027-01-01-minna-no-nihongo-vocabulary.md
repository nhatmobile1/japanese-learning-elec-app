# Minna no Nihongo Vocabulary Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The app lists a third textbook, Minna no Nihongo, and a development tool turns the MinnaNoDS data file into 50 vault lesson files whose words join the owner's existing words.

**Architecture:** The server learns a third textbook source type (`minna`) in the parser, the index and the textbook queries; the interface learns its tag and shows two different lines of one lesson. A separate tool in `src/minna/` (not part of the app) reads the source, applies rules plus the decisions table `src/minna/decisions.json`, matches spelling to the notes through the dictionary, writes the files to an output folder and proves each line by reading it back with the app's own parser.

**Tech Stack:** TypeScript, Node 25 (`node:sqlite`), Hono, React 19, vitest 4, tsx. One new development dependency: `js-yaml`.

**Spec:** `docs/superpowers/specs/2027-01-01-minna-no-nihongo-vocabulary-design.md`

## Global Constraints

- Nothing in this plan reads or writes the owner's vault, `~/Library/Application Support/japanese-learning-app/`, or port 3456. Do not open anything under `data/` (it holds a private index). Do not run `npm run dev`, `npm run app:build` or `npm run dict:build`.
- The tool never writes into a vault: it writes only into its `--out` folder. The app never writes to the vault.
- The MinnaNoDS source file is not added to the repository. Tests use small invented entries, never a copy of the source.
- No romaji for Japanese words, as input or display. "Minna no Nihongo" is the book's title and is the one exception (design 7.4).
- Every Japanese string in the interface carries `lang="ja"`; colours in `ui.css` come only from theme tokens. (No interface markup or CSS change is expected in this plan.)
- `tests/fixture.ts` and `tests/dictFixture.ts` are shared by many tests that count their entries: do not add, remove or change entries in them. New tests build their own small vault or reference in a temporary folder.
- Source type names, exactly: `genki`, `quartet`, `minna`. Label, exactly: `Minna no Nihongo`. Source reference of lesson 6: `Minna no Nihongo L6`. Row tag: `Minna 6`.
- `SCHEMA_VERSION` becomes `4`.
- A dictionary form is never guessed: it is proven (design 5.4.1) or comes from the decisions table; otherwise the tool stops.
- `npm test`, `npm run typecheck` and `npm run build` pass at the end of every task.
- Commit at the end of each task with the message given. Never commit anything under `.superpowers/`, `.playwright-mcp/`, `release/`, `dist-electron/`, `dict-data/` or `data/`.

## Review Focus

1. A `textbook:` line written another way (`MINNA NO NIHONGO II`, `Minna no Nihongo 2nd edition`) is still Minna no Nihongo, and its lesson comes from `chapter:` alone. Test in Task 1.
2. An index file made by the previous build (version 3, old check on `source_type`) opened by this build must accept a `minna` entry. Test in Task 1.
3. A decisions row whose `source` no longer equals the entry's Japanese (a newer source file) must stop the tool and name the row, not be applied. Test in Task 3.
4. A line the app's parser reads differently from what was intended (a reading with digits, an English meaning that contains a separator dash) must fail the read-back, not reach the vault. Test in Task 5.
5. A word of the notes, or a Minna no Nihongo word, that the matcher cannot decide between dictionary entries must leave the spelling unchanged. Test in Task 4.

---

### Task 1: The server recognises Minna no Nihongo

**Files:**
- Modify: `src/parser/types.ts`, `src/parser/parseTextbookFile.ts`, `src/lib/textbook.ts`, `src/db.ts`, `src/indexer.ts`, `src/search.ts`, `src/app.ts`
- Test: `src/parser/parseTextbookFile.test.ts`, `src/lib/textbook.test.ts`, `src/db.test.ts` (new), `src/indexer.test.ts`, `src/search.test.ts`, `src/app.test.ts`

**Interfaces:**
- Produces: `SourceType` includes `'minna'`. In `src/lib/textbook.ts`: `export const TEXTBOOK_SOURCE_TYPES = ['genki', 'quartet', 'minna'] as const;` and `export const TEXTBOOK_SOURCES_SQL: string` (the three names quoted and comma-joined, for `IN (…)`). `parseTextbookFile` gives `sourceType: 'minna'`, `sourceRef: 'Minna no Nihongo L<n>'`.

- [ ] **Step 1: Write the failing tests**

`src/parser/parseTextbookFile.test.ts`:

```ts
const MINNA = `---
tags: [japanese, vocabulary, minna, minna-l06]
textbook: Minna no Nihongo
chapter: L6
entry_count: 2
---

# Minna no Nihongo Lesson 6 — Vocabulary

> [!example]+ Vocabulary (2)
> -   食べる（たべる） - eat
> -   吸う（［たばこを～］すう） - smoke [a cigarette]

> [!note]- Left out of the app (1)
> -   大阪デパート（おおさかデパート） - a fictitious department store
`;

test('Minna no Nihongo: its own source type, one label, the folded callout ignored', () => {
  const r = parseTextbookFile(MINNA);
  expect(r.unparsed).toEqual([]);
  expect(r.entries.map((e) => [e.term, e.reading, e.gloss, e.sourceType, e.sourceRef, e.section])).toEqual([
    ['食べる', 'たべる', 'eat', 'minna', 'Minna no Nihongo L6', null],
    ['吸う', 'すう', 'smoke [a cigarette]', 'minna', 'Minna no Nihongo L6', null],
  ]);
});

test.each(['MINNA NO NIHONGO II', 'Minna no Nihongo 2nd edition', 'minna no nihongo'])('"%s" is Minna no Nihongo', (name) => {
  const r = parseTextbookFile(MINNA.replace('textbook: Minna no Nihongo', `textbook: ${name}`).replace('chapter: L6', 'chapter: L31'));
  expect(r.entries[0]).toMatchObject({ sourceType: 'minna', sourceRef: 'Minna no Nihongo L31' });
});

test('another textbook name still falls to Quartet, as before', () =>
  expect(parseTextbookFile(MINNA.replace('Minna no Nihongo\n', 'Tobira\n')).entries[0]).toMatchObject({ sourceType: 'quartet', sourceRef: 'Quartet I L6' }));
```

`src/lib/textbook.test.ts`:

```ts
test('the textbook source types, and their SQL list', () => {
  expect([...TEXTBOOK_SOURCE_TYPES]).toEqual(['genki', 'quartet', 'minna']);
  expect(TEXTBOOK_SOURCES_SQL).toBe("'genki','quartet','minna'");
});
test('textbookOf and chapterOf read a Minna no Nihongo source', () => {
  expect(textbookOf('Minna no Nihongo L31')).toBe('Minna no Nihongo');
  expect(chapterOf('Minna no Nihongo L31')).toBe(31);
});
```

`src/db.test.ts` (new): create a database file by hand with the version-3 `entries` table (copy its `CREATE TABLE` from `src/db.ts` as it is before this task, with the old check), insert one `genki` row, set `PRAGMA user_version = 3`, close it. Then:

```ts
const db = openDb(file);
expect((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version).toBe(4);
expect((db.prepare('SELECT COUNT(*) AS n FROM entries').get() as { n: number }).n).toBe(0);
db.prepare(`INSERT INTO entries (raw, kind, source_type, source_ref, file, line, raw_f)
            VALUES ('y', 'vocab', 'minna', 'Minna no Nihongo L6', 'm.md', 1, 'y')`).run();
expect(() => db.prepare(`INSERT INTO entries (raw, kind, source_type, source_ref, file, line, raw_f)
            VALUES ('z', 'vocab', 'tobira', 'Tobira L1', 't.md', 1, 'z')`).run()).toThrow();
```

and a second test: a fresh database is version 4 and accepts a `minna` row.

`src/indexer.test.ts`, `src/search.test.ts`, `src/app.test.ts`: each builds a temporary vault of four files (do not touch `tests/fixture.ts`; built as one shared helper, `tests/minnaVault.ts`, by a ruling in review): `vocabulary/genki/genki-l08.md` (Genki 3rd Edition, L8: `雨（あめ） - rain`, `食べる（たべる） - to eat`), `vocabulary/minna/minna-l06.md` (Minna no Nihongo, L6: `食べる（たべる） - eat`, `ナイフ - knife`), `vocabulary/minna/minna-l31.md` (Minna no Nihongo, L31: `続ける（つづける） - continue`), `vocabulary/quartet-1/quartet-l05.md` (QUARTET I, L5: `流れる（ながれる） - to flow`, `続ける（つづける） - to continue`). After `indexVault`:

```ts
// indexer: chapter_sort of the words table
expect(sortOf('ないふ')).toBe('3-06');        // Minna only (norm_term folds katakana)
expect(sortOf('食べる')).toBe('1-08');        // Genki comes first
expect(sortOf('続ける')).toBe('3-31');        // Minna is read before Quartet
expect(sortOf('流れる')).toBe('2-05');
// search.textbookWords
expect(textbookWords(db, 'Minna no Nihongo')).toEqual(new Map([['食べる', 6], ['ないふ', 6], ['続ける', 31]]));
expect(textbookWords(db, 'Quartet I')).toEqual(new Map([['流れる', 5], ['続ける', 5]]));
// app: GET /api/status
expect(body.textbooks).toEqual([{ name: 'Genki', count: 2 }, { name: 'Minna no Nihongo', count: 3 }, { name: 'Quartet I', count: 2 }]);
// app: GET /api/browse?kind=vocab&textbook=Minna%20no%20Nihongo&sort=chapter → norm terms in order
expect(terms).toEqual(['食べる', 'ないふ', '続ける']);   // lesson 6 (by reading: たべる, ないふ), then lesson 31
// app: GET /api/word/食べる → sources
expect(word.sources).toEqual([{ sourceType: 'genki', sourceRef: 'Genki L8' }, { sourceType: 'minna', sourceRef: 'Minna no Nihongo L6' }]);
```

(Use the response field names the existing tests of those routes use; the values above are the requirement.)

- [ ] **Step 2: Run them and see them fail**

Run: `npm test -- src/parser/parseTextbookFile.test.ts src/lib/textbook.test.ts src/db.test.ts src/indexer.test.ts src/search.test.ts src/app.test.ts`
Expected: the new tests FAIL (`'quartet'` where `'minna'` is expected; `TEXTBOOK_SOURCE_TYPES` not exported; the check constraint failing on `minna`).

- [ ] **Step 3: Implement**

- `src/parser/types.ts`: add `'minna'` to `SourceType`.
- `src/parser/parseTextbookFile.ts`: `textbook:` containing `genki` → Genki as now; else containing `minna` → `sourceType 'minna'`, label `Minna no Nihongo`; else Quartet as now.
- `src/lib/textbook.ts`: the two exports above.
- `src/db.ts`: the check on `source_type` allows `minna`; `SCHEMA_VERSION = 4`; on an older version also `DROP TABLE IF EXISTS entries` (its indexes go with it) before the tables are created. Update the comment that describes the versions.
- `src/indexer.ts` `chapterSortKey`: a source counts when its type is in `TEXTBOOK_SOURCE_TYPES`; prefix `1` Genki, `2` Quartet, `3` Minna no Nihongo.
- `src/search.ts` `textbookWords` and `src/app.ts` `textbookCounts`: `source_type IN (${TEXTBOOK_SOURCES_SQL})`. Search `src/` for any other `'genki'` / `'quartet'` comparison and route it through the list.

- [ ] **Step 4: Run all checks**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass; no existing test changed except to import the new names.

- [ ] **Step 5: Commit**

```bash
git add src/parser src/lib/textbook.ts src/lib/textbook.test.ts src/db.ts src/db.test.ts src/indexer.ts src/indexer.test.ts src/search.ts src/search.test.ts src/app.ts src/app.test.ts
git commit -m "feat: Minna no Nihongo as a third textbook source"
```

---

### Task 2: The interface shows the new textbook

**Files:**
- Modify: `web/src/lib/content.ts`, `web/src/lib/viewModel.ts`, `README.md`, `docs/superpowers/manual-checklist.md`
- Test: `web/src/lib/content.test.ts`, `web/src/lib/viewModel.test.ts`

**Interfaces:**
- Consumes: sources `{ sourceType: 'minna', sourceRef: 'Minna no Nihongo L6' }` from Task 1.
- Produces: `isTextbookSource('minna') === true`; `sourceLabel('Minna no Nihongo L6') === 'Minna 6'`; `distinctTextbook` as below.

- [ ] **Step 1: Write the failing tests**

`web/src/lib/content.test.ts` (add to the existing `sourceLabel` table and beside it):

```ts
['Minna no Nihongo L6', 'Minna 6'], ['Minna no Nihongo L06', 'Minna 6'], ['Minna no Nihongo L31', 'Minna 31'],
// unchanged rows must stay: 'Genki L07' → 'Genki 7', 'Genki G' → 'Genki Greetings', 'Quartet I L5' → 'Quartet I 5'

test('minna is a textbook source', () => {
  expect(isTextbookSource('minna')).toBe(true);
  expect(isTextbookSource('lesson')).toBe(false);
  expect(textbookTags([{ sourceType: 'genki', sourceRef: 'Genki L8' }, { sourceType: 'minna', sourceRef: 'Minna no Nihongo L6' }, { sourceType: 'lesson', sourceRef: '2026-06-01' }]))
    .toEqual(['Genki 8', 'Minna 6']);
});
```

`web/src/lib/viewModel.test.ts` (with the file's `entry(...)` helper):

```ts
test('distinctTextbook shows a second line of one lesson when its meaning differs', () =>
  expect(distinctTextbook([
    entry({ id: 1, source_type: 'minna', source_ref: 'Minna no Nihongo L11', gloss: 'have [a child]' }),
    entry({ id: 2, source_type: 'minna', source_ref: 'Minna no Nihongo L11', gloss: 'stay, be [in Japan]' }),
    entry({ id: 3, source_type: 'minna', source_ref: 'Minna no Nihongo L11', gloss: 'have [a child]' }),
  ]).map((e) => e.id)).toEqual([1, 2]));

test('distinctTextbook still folds two lines of one label whose meaning is the same once cleaned', () =>
  expect(distinctTextbook([
    entry({ id: 1, source_type: 'genki', source_ref: 'Genki L07', gloss: 'rain *n.*' }),
    entry({ id: 2, source_type: 'genki', source_ref: 'Genki L7', gloss: '◎ rain *n.*' }),
  ]).map((e) => e.id)).toEqual([1]));

test('a Minna no Nihongo word is grouped by lesson in its textbook list', () =>
  expect(groupByChapter([result({ sources: [{ sourceType: 'minna', sourceRef: 'Minna no Nihongo L31' }] })], 'Minna no Nihongo').map((g) => g.title)).toEqual(['Lesson 31']));
```

(`result(...)` stands for the file's existing helper that makes a `SearchResultWord`; use whatever it is called there. Update the existing test named "distinctTextbook keeps only genki and quartet occurrences" so that a `minna` occurrence is kept and a `lesson` one is not.)

- [ ] **Step 2: Run them and see them fail**

Run: `npm test -- web/src/lib/content.test.ts web/src/lib/viewModel.test.ts`
Expected: FAIL (`'Minna no Nihongo 6'` where `'Minna 6'` is expected; `isTextbookSource('minna')` false; ids `[1]` where `[1, 2]` is expected).

- [ ] **Step 3: Implement**

- `isTextbookSource`: `genki`, `quartet`, `minna`.
- `sourceLabel`: as now, with the one book name `Minna no Nihongo` shortened to `Minna`. Update its comment.
- `distinctTextbook`: an occurrence is dropped only when an occurrence already kept has the same `sourceLabel` **and** the same `cleanGloss(gloss).text`. Update its comment.
- `README.md`: where it names the textbooks (lines near "Genki/Quartet vocabulary" and "one entry per textbook"), add Minna no Nihongo. `docs/superpowers/manual-checklist.md`: in the item "Click Genki, then Quartet I…", add Minna no Nihongo; add one item: a word that is in Genki and Minna no Nihongo shows both tags, and its page lists a line for each.

- [ ] **Step 4: Run all checks**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib README.md docs/superpowers/manual-checklist.md
git commit -m "feat(ui): the Minna no Nihongo tag, and two lines of one lesson on a word page"
```

---

### Task 3: The import tool: reading the source and placing every entry

**Files:**
- Create: `src/minna/types.ts`, `src/minna/source.ts`, `src/minna/place.ts`, `src/minna/js-yaml.d.ts`
- Modify: `package.json` (+ lockfile): `"js-yaml": "^4.3.0"` in `devDependencies`
- Test: `src/minna/source.test.ts`, `src/minna/place.test.ts`
- Read, do not change: `src/minna/decisions.json` (the decisions table, already in the repository)

**Interfaces:**
- Produces (`src/minna/types.ts`):

```ts
export interface SourceEntry { id: [number, number]; edition: number[]; kanji: string | null; kana: string; en: string }
export interface Line { term: string; reading: string | null; gloss: string }
export interface Decision {
  id: [number, number];
  /** The entry's Japanese as the source has it: `kanji ?? kana`. */
  source: string;
  leftOut?: 'name' | 'low use';
  form?: { term: string; reading: string | null };
  lines?: { term: string; reading: string | null; gloss?: string }[];
  gloss?: string;
}
export type Placed =
  | { where: 'not imported'; entry: SourceEntry }
  | { where: 'left out'; entry: SourceEntry; reason: 'name' | 'low use'; lines: Line[] }
  | { where: 'vocabulary'; entry: SourceEntry; lines: Line[] };
export interface Dictionary {
  /** Dictionary forms proven for a ます form (design 5.4.1); `politeReading` is its kana. */
  dictionaryForms(polite: string, politeReading: string): { term: string; reading: string | null }[];
  /** True when the reference file has `noun` as a する-noun. */
  isSuruNoun(noun: string): boolean;
}
```

- `src/minna/source.ts`: `readSource(file: string): { version: string; entries: SourceEntry[] }` and `readDecisions(file: string): { version: string; decisions: Decision[] }`.
- `src/minna/place.ts`: `class UnsettledError extends Error { problems: string[] }`, `placeEntries(entries: SourceEntry[], decisions: Decision[], dict: Dictionary): Placed[]`, `formatLine(line: Line): string`.

**The source file.** YAML. Its version is only in a header comment, `# Version : 1.1.2`: read it from the text. Top level: `lessons: [{ key: "lesson-01", id: 1 }, …]` and, under each key, a list of `{ id: [lesson, number], edition: [1, 2], kanji: "新聞" | null, kana: "しんぶん", romaji: "…", meaning: { en: "…", fr: "…" } }`. `readSource` returns every entry of every lesson in order, with `en` trimmed; it never returns `romaji` or the French. It throws when the version is missing or does not start with `1.`. Load with `yaml.load(text, { schema: yaml.CORE_SCHEMA })`; declare in `js-yaml.d.ts` only the members used (no `@types` package). `readDecisions` reads `decisions.json` and returns its `source.version` and rows.

**The rules of `placeEntries`** (design 5.2, 5.4, 5.6). Only entries whose `edition` includes 2 are placed; the others are not in the result. Call an entry's Japanese `J = kanji ?? kana`.

1. A decision row must match an entry: same `id`, and `source === J`. A row with no such entry, or whose `source` differs, is a problem. A row for a first-edition-only entry is a problem.
2. `J` ends in `。`, `？` or `！` → `not imported` (a decision row for such an entry is a problem).
3. The meaning is the row's `gloss` if it has one, else `en`.
4. A row with `lines` → those lines (each with its own `gloss`, else the meaning). Nothing else is done to them.
5. Otherwise one line by rule, after removing every space (ASCII and ideographic) from `J` and `kana`, and turning every `－` in them into `～`:
   - **Irregular shape** (`、`, `（`, `／`, or a Latin letter in `J`; `（` in `kana`; `J` starting with `ー`) with no `lines` → a problem.
   - **Verb:** `J` without its `［…］` groups ends in `ます`. The row's `form` if it has one; else `dict.dictionaryForms(polite, politeKana)` when it returns exactly one; else, when `polite` ends in `します` and `dict.isSuruNoun(stem)`, the stem + `する` (reading: the kana stem + `する`, or none for a kana word); else a problem. With no `［…］` group the line is `term（reading）`; with one, which must be the last thing in `J`, the group goes at the front of the reading: `吸う` + `［たばこを～］すう`, and for a kana verb `かける` + `［電話を～］かける`. A `［…］` group anywhere else in a verb is a problem unless the row has `lines` or the group is in the row's `form`.
   - **Written with kanji** (`kanji` is not null): term = `J` without its `［…］` groups, reading = `kana` as it is, groups kept (`親切` + `しんせつ［な］`; `国` + `［お］くに`).
   - **Kana only:** term = `J` as it is, groups kept; no reading (`ハンサム［な］`, `もし［～たら］`, `～歳` is not this case: it has kanji).
   - A reading equal to its term is dropped (no reading).
6. A row with `leftOut` → `left out` with that reason and the lines of 4 or 5; otherwise `vocabulary`.
7. All problems are collected and thrown together as one `UnsettledError`; nothing is returned when there is any.

`formatLine`: `term（reading） - gloss`, or `term - gloss` when there is no reading.

- [ ] **Step 1: Write the failing tests**

`src/minna/source.test.ts`: write a small YAML file to a temporary folder (header comment `# Version : 1.1.2`, two lessons, entries with `kanji: ~` and with French) and check `readSource` gives `{ version: '1.1.2', entries: [...] }` with exactly the fields of `SourceEntry`; a file with `# Version : 2.0.0` throws; a file with no version line throws. `readDecisions` on the real `src/minna/decisions.json`: version `1.1.2`, every row has `id` and `source`, no two rows share an `id`, 114 rows have `leftOut === 'name'` and 11 have `'low use'` (do not assert the total number of rows: rows are added when the real source is run).

`src/minna/place.test.ts`, with a fake dictionary:

```ts
const dict: Dictionary = {
  dictionaryForms: (polite) => ({ 食べます: [{ term: '食べる', reading: 'たべる' }], 吸います: [{ term: '吸う', reading: 'すう' }],
    かけます: [{ term: 'かける', reading: null }], 借ります: [{ term: '借りる', reading: 'かりる' }, { term: '借る', reading: 'かる' }] }[polite] ?? []),
  isSuruNoun: (noun) => noun === '勉強' || noun === 'コピー',
};
const e = (id: [number, number], kanji: string | null, kana: string, en: string, edition = [1, 2]): SourceEntry => ({ id, edition, kanji, kana, en });
const lines = (entries: SourceEntry[], decisions: Decision[] = []) => placeEntries(entries, decisions, dict).flatMap((p) => ('lines' in p ? p.lines.map(formatLine) : []));

test.each([
  [e([2, 10], '新聞', 'しんぶん', 'newspaper'), '新聞（しんぶん） - newspaper'],
  [e([7, 1], null, 'ナイフ', 'knife'), 'ナイフ - knife'],
  [e([6, 1], '食べます', 'たべます', 'eat'), '食べる（たべる） - eat'],
  [e([6, 3], '吸います［たばこを～］', 'すいます［たばこを～］', 'smoke [a cigarette]'), '吸う（［たばこを～］すう） - smoke [a cigarette]'],
  [e([7, 9], null, 'かけます［電話を～］', 'make [a telephone call]'), 'かける（［電話を～］かける） - make [a telephone call]'],
  [e([4, 7], '勉強します', 'べんきょうします', 'study'), '勉強する（べんきょうする） - study'],
  [e([14, 1], null, 'コピーします', 'copy'), 'コピーする - copy'],
  [e([8, 2], '親切［な］', 'しんせつ［な］', 'kind'), '親切（しんせつ［な］） - kind'],
  [e([8, 1], null, 'ハンサム［な］', 'handsome'), 'ハンサム［な］ - handsome'],
  [e([3, 40], '［お］国', '［お］くに', 'country'), '国（［お］くに） - country'],
  [e([1, 18], '－歳', '－さい', '－ years old'), '～歳（～さい） - － years old'],
  [e([9, 30], '細かい お金', 'こまかい おかね', 'small change'), '細かいお金（こまかいおかね） - small change'],
  [e([2, 4], null, 'この ～', 'this ～'), 'この～ - this ～'],
])('%o → %s', (entry, line) => expect(lines([entry])).toEqual([line]));

test('a sentence is not imported, a first-edition-only entry is not placed at all', () => {
  const placed = placeEntries([e([1, 30], null, 'はじめまして。', 'How do you do?'), e([1, 42], null, 'わたしたち', 'we', [1])], [], dict);
  expect(placed.map((p) => p.where)).toEqual(['not imported']);
});

test('the decisions table: left out, a form, lines, a meaning', () => {
  const placed = placeEntries(
    [e([8, 59], '富士山', 'ふじさん', 'Mt. Fuji'), e([7, 6], '借ります', 'かります', 'borrow'), e([1, 17], null, 'だれ（どなた）', 'who'), e([21, 19], '放送', 'ほうそう', '[commodity] prices')],
    [{ id: [8, 59], source: '富士山', leftOut: 'name' }, { id: [7, 6], source: '借ります', form: { term: '借りる', reading: 'かりる' } },
     { id: [1, 17], source: 'だれ（どなた）', lines: [{ term: 'だれ', reading: null }, { term: 'どなた', reading: null }] }, { id: [21, 19], source: '放送', gloss: 'broadcasting' }],
    dict,
  );
  expect(placed.map((p) => [p.where, 'lines' in p ? p.lines.map(formatLine) : []])).toEqual([
    ['left out', ['富士山（ふじさん） - Mt. Fuji']],
    ['vocabulary', ['借りる（かりる） - borrow']],
    ['vocabulary', ['だれ - who', 'どなた - who']],
    ['vocabulary', ['放送（ほうそう） - broadcasting']],
  ]);
});

test('every unsettled entry and every stray row is reported together', () => {
  const run = () => placeEntries(
    [e([7, 6], '借ります', 'かります', 'borrow'), e([9, 1], 'わかります', 'わかります', 'understand'), e([1, 17], null, 'だれ（どなた）', 'who'), e([8, 59], '富士山', 'ふじさん', 'Mt. Fuji')],
    [{ id: [8, 59], source: '富士', leftOut: 'name' }, { id: [50, 99], source: 'ない', leftOut: 'name' }],
    dict,
  );
  expect(run).toThrow(UnsettledError);
  try { run(); } catch (err) { expect((err as UnsettledError).problems).toHaveLength(5); }   // two proven forms; no form; irregular shape; source differs; no such entry
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `npm test -- src/minna`
Expected: FAIL, the modules do not exist.

- [ ] **Step 3: Implement** the three modules and the type declaration as specified. Add `js-yaml` to `devDependencies` and run `npm install --prefer-offline` (the package is already in `node_modules` through another dependency; if the registry cannot be reached and the lockfile cannot be updated, report that instead of working around it).

- [ ] **Step 4: Run all checks**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/minna/types.ts src/minna/source.ts src/minna/place.ts src/minna/js-yaml.d.ts src/minna/source.test.ts src/minna/place.test.ts package.json package-lock.json
git commit -m "feat(minna): read the source and place every second-edition entry"
```

---

### Task 4: The import tool: proof from the reference file, and spelling matched to the notes

**Files:**
- Create: `src/minna/dictionary.ts`, `src/minna/notes.ts`
- Test: `src/minna/dictionary.test.ts`, `src/minna/notes.test.ts`

**Interfaces:**
- Consumes: `Dictionary`, `Line` (Task 3); `Reference`, `openReference` (`src/dict/reference.ts`); `matchWord`, `writtenForm` (`src/dict/match.ts`); `conjugate`, `FORMS_CLASSES` (`src/dict/forms.ts`); `normalizeTerm`, `kataToHira`, `isKanaOnly`, `hasKanji` (`src/lib/japanese.ts`).
- Produces:

```ts
// src/minna/dictionary.ts
export function referenceDictionary(ref: Reference): Dictionary;
/** The one dictionary entry the app's matcher picks for a line by itself (outcome 'auto'); `ambiguous` when it cannot decide. */
export function matchOf(ref: Reference, line: Line): { seq: number | null; ambiguous: boolean };
// src/minna/notes.ts
export interface NoteWord { term: string; reading: string | null; occurrences: number; seq: number | null }
/** The vocabulary words of a copy of the notes index, opened read-only, each with its single dictionary entry or null. */
export function loadNoteWords(indexFile: string, ref: Reference): NoteWord[];
/** Design 5.5. `from` is the spelling replaced, or null when the line is unchanged. */
export function matchSpelling(line: Line, notes: NoteWord[], seqOf: (line: Line) => number | null): { line: Line; from: string | null };
```

**`dictionaryForms` (design 5.4.1).** A form is returned only when the reference file has an entry with that writing whose sense carries a verb class of `FORMS_CLASSES`, and `conjugate(class, form, reading)` gives back `polite` as the affirmative of its `polite` row, and, for a form written with kanji, an entry reading conjugated the same way gives `politeReading`. Where candidates come from is yours to choose (the stem + る; the last kana of the stem moved from the い row to the う row; する; 来る; the ある-class verbs such as なさる). Distinct forms only. A kana form has `reading: null`.

**`isSuruNoun`:** the reference file has an entry written `noun` with a sense tagged `vs`.

**`matchOf`:** `matchWord(ref, { term: line.term, reading: <the line's reading without ［…］ groups, or null>, gloss: line.gloss })`; `seq` is the entry's when the outcome is `auto`, else null; `ambiguous` is true when the outcome is `ambiguous`.

**`loadNoteWords`:** `SELECT term, reading, gloss, occurrence_count FROM words WHERE kind = 'vocab'` on a database opened with `{ readOnly: true }`; `seq` by `matchWord` the same way (`auto` only).

**`matchSpelling`:**
1. `normalizeTerm(line.term)` equals the `normalizeTerm` of some note word's term → unchanged.
2. `seqOf(line)` is null → unchanged.
3. Candidates: note words with that same `seq` and the same reading. A side's reading is its `reading` without `［…］` groups, or its term when the term is kana only; compare after `kataToHira`, ignoring one final `な` on either side. A side with no reading is not a candidate. A note word whose term contains `［`, `（` or a space is not a candidate.
4. No candidate → unchanged. Else take the one with the most `occurrences` (a tie: the smaller term by plain string comparison). The new line has the note word's term, the same gloss, and for its reading: none when the new term is kana only; else the line's own reading (or, when the line had none, its old kana term), keeping a leading `［…］` group, with `な` added at the end when the note word's term ends in `な` and the old term did not (a trailing `［な］` group is then dropped). *Corrected while building:* a final `な` is ignored only for a line that carries `［な］`, and a kana spelling keeps the line's `［な］` and its context note on the term (Tasks 6 and 7 give the rules as built).

- [ ] **Step 1: Write the failing tests**

Build a small reference in a temporary folder with `buildReference` (`src/dict/build/build.ts`) from a JMdict-style file the test writes itself; see `tests/dictFixture.ts` for the format and `writeDictSources` for the other source files a build needs, but do not change that file. It needs, at least: 食べる [たべる] `v1`; 借りる [かりる] `v1` and 借る [かる] `v5r`; 行く [いく] `v5k-s`; なさる `v5aru`; 来る [くる] `vk`; 勉強 [べんきょう] `n` `vs`; 私 [わたし] `pn`; 親切 [しんせつ] `adj-na`; 優しい [やさしい] and 易しい [やさしい] as two entries, both `adj-i`; 鹿 [しか] `n` and しか `prt`.

`src/minna/dictionary.test.ts`:

```ts
const d = referenceDictionary(ref);
expect(d.dictionaryForms('食べます', 'たべます')).toEqual([{ term: '食べる', reading: 'たべる' }]);
expect(d.dictionaryForms('行きます', 'いきます')).toEqual([{ term: '行く', reading: 'いく' }]);
expect(d.dictionaryForms('なさいます', 'なさいます')).toEqual([{ term: 'なさる', reading: null }]);
expect(d.dictionaryForms('来ます', 'きます')).toEqual([{ term: '来る', reading: 'くる' }]);
expect(d.dictionaryForms('借ります', 'かります').map((f) => f.term).sort()).toEqual(['借りる', '借る']);
expect(d.dictionaryForms('食べます', 'のみます')).toEqual([]);   // the reading must be proven too
expect(d.dictionaryForms('わかります', 'わかります')).toEqual([]);   // not in this reference
expect(d.isSuruNoun('勉強')).toBe(true);
expect(d.isSuruNoun('私')).toBe(false);
expect(matchOf(ref, { term: 'わたし', reading: null, gloss: 'I' })).toEqual({ seq: SEQ_WATASHI, ambiguous: false });
expect(matchOf(ref, { term: 'やさしい', reading: null, gloss: 'x' })).toEqual({ seq: null, ambiguous: true });
```

`src/minna/notes.test.ts`: `loadNoteWords` on an index made in a temporary folder with `openDb` + `indexVault` over a three-line vault (`私（わたし）- I`, `親切な（しんせつな）- kind`, and `やさしい` with a meaning that shares no word with either やさしい entry of the test reference, so the matcher cannot decide) returns those three words with `occurrences` and the `seq` of 私 and 親切 set and that of やさしい null; and the file is unchanged afterwards (same bytes). Then, with notes given directly:

```ts
const notes: NoteWord[] = [
  { term: '私', reading: 'わたし', occurrences: 3, seq: 1 }, { term: '親切な', reading: 'しんせつな', occurrences: 2, seq: 2 },
  { term: 'やさしい', reading: null, occurrences: 1, seq: null }, { term: '鹿', reading: 'しか', occurrences: 1, seq: 5 },
  { term: '浴びる', reading: 'あびる', occurrences: 1, seq: 6 }, { term: '子供', reading: 'こども', occurrences: 4, seq: 7 }, { term: '子ども', reading: 'こども', occurrences: 1, seq: 7 },
];
const seqs: Record<string, number | null> = { わたし: 1, 親切: 2, 易しい: 3, '～しか': null, ナイフ: 9, 子どもたち: 8, こども: 7 };
const seqOf = (l: Line) => seqs[l.term] ?? null;
const m = (term: string, reading: string | null) => matchSpelling({ term, reading, gloss: 'g' }, notes, seqOf);

expect(m('わたし', null)).toEqual({ line: { term: '私', reading: 'わたし', gloss: 'g' }, from: 'わたし' });
expect(m('親切', 'しんせつ［な］')).toEqual({ line: { term: '親切な', reading: 'しんせつな', gloss: 'g' }, from: '親切' });
expect(m('こども', null).line).toEqual({ term: '子供', reading: 'こども', gloss: 'g' });          // the spelling seen most
expect(m('易しい', 'やさしい').from).toBeNull();        // the note word is undecided: nothing changes
expect(m('～しか', null).from).toBeNull();              // this side is undecided: it must not become 鹿
expect(m('ナイフ', null).from).toBeNull();              // not in the notes
expect(m('浴びる', '［シャワーを～］あびる').from).toBeNull();   // already spelled as the notes spell it
expect(m('私', 'わたくし').from).toBeNull();            // same spelling: never touched
```

- [ ] **Step 2: Run them and see them fail**

Run: `npm test -- src/minna`
Expected: the new files FAIL, the modules do not exist.

- [ ] **Step 3: Implement** the two modules as specified.

- [ ] **Step 4: Run all checks**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/minna/dictionary.ts src/minna/notes.ts src/minna/dictionary.test.ts src/minna/notes.test.ts
git commit -m "feat(minna): dictionary forms proven from the reference file, spelling matched to the notes"
```

---

### Task 5: The import tool: the files, the read-back, the report and the command

**Files:**
- Create: `src/minna/files.ts`, `src/minna/run.ts`, `src/minna/cli.ts`
- Modify: `package.json` (script `"minna:import": "NODE_OPTIONS=--no-warnings=ExperimentalWarning tsx src/minna/cli.ts"`), `README.md` (a short "Importing Minna no Nihongo vocabulary" section)
- Test: `src/minna/files.test.ts`, `src/minna/run.test.ts`

**Interfaces:**
- Consumes: everything of Tasks 3 and 4; `parseTextbookFile` (`src/parser/parseTextbookFile.ts`).
- Produces:

```ts
// src/minna/files.ts
export function lessonFile(lesson: number, vocabulary: Line[], leftOut: Line[]): string;
export function indexPage(lessons: { lesson: number; words: number }[], sourceVersion: string): string;
/** Problems found when the app's parser reads `content`; empty when it gives back exactly `vocabulary`, in order, as Minna no Nihongo lesson `lesson`. */
export function readBack(content: string, lesson: number, vocabulary: Line[]): string[];
// src/minna/run.ts
export interface Report {
  sourceVersion: string; secondEdition: number; notImported: number; leftOut: number; vocabularyEntries: number; vocabularyLines: number;
  changedSpellings: { id: string; from: string; to: string }[];
  decided: string[];                                          // `lesson-number` of every entry a decisions row settled
  undecided: string[];                                        // `lesson-number term` of vocabulary lines the matcher cannot decide
  sharedSpellings: { spelling: string; readings: string[] }[]; // one normalised spelling, more than one reading (design 7.5)
  readBackProblems: string[];
}
export function run(opts: {
  entries: SourceEntry[]; decisions: Decision[]; dict: Dictionary; sourceVersion: string;
  notes: NoteWord[] | null; matchOf: (line: Line) => { seq: number | null; ambiguous: boolean };
}): { files: Map<string, string>; report: Report };
```

**The files (design 5.8).** `files` maps a path relative to the output folder to its content: `minna/minna.md` and `minna/minna-l01.md` … `minna/minna-l50.md` (two digits). A lesson file is exactly:

```markdown
---
tags: [japanese, vocabulary, minna, minna-l06]
textbook: Minna no Nihongo
chapter: L6
entry_count: 2
---

# Minna no Nihongo Lesson 6 — Vocabulary

[[minna|← Minna no Nihongo index]] · 2 words

---

> [!example]+ Vocabulary (2)
> -   食べる（たべる） - eat
> -   飲む（のむ） - drink

> [!note]- Left out of the app (1)
> -   大阪デパート（おおさかデパート） - a fictitious department store
```

with one newline at the end; no "Left out" callout (and no blank line for it) when nothing is left out; "1 word" when there is one. `chapter:` has no leading zero. The index page: frontmatter `tags: [japanese, vocabulary, minna, moc]` and `textbook: Minna no Nihongo` (no `chapter:`), a heading `# Minna no Nihongo — Vocabulary Index`, one sentence with the total and the source (`MinnaNoDS <version>, second-edition entries`), and a table `| Lesson | Words |` with one row per lesson given, linking `[[minna-l06\|Lesson 6]]`, and a marker for `Book I` before the first lesson up to 25 and for `Book II` before the first lesson from 26 (as table rows or headings, your choice).

**`readBack`:** `parseTextbookFile(content)` must give no unparsed lines and exactly one entry per vocabulary line, in order, each with `sourceType 'minna'`, `sourceRef 'Minna no Nihongo L<lesson>'`, `term` equal to the line's, `gloss` equal to the line's, and `reading` equal to `kataToHira` of the line's reading without its `［…］` groups (null for no reading). Each difference is one problem string naming the lesson and the line.

**`run`:** `placeEntries`; then, for vocabulary lines only, `matchSpelling` when `notes` is given (with `seqOf = (l) => matchOf(l).seq`); lines grouped by lesson in source order; files built; every lesson file read back. `vocabularyEntries` counts entries, `vocabularyLines` lines. It throws if `notImported + leftOut + vocabularyEntries !== secondEdition`. `sharedSpellings`: among vocabulary lines, `normalizeTerm(term)` values that occur with more than one reading.

**The command.** `npm run minna:import -- --source <minna-no-ds.yaml> --out <folder> [--notes <copy of the index>] [--reference <reference.db>]` (`--reference` defaults to `dict-data/reference.db`; the decisions table is always `src/minna/decisions.json`, found relative to the module). It refuses an `--out` folder that exists and is not empty, and a `--notes` path under the user's `Library/Application Support` folder (a copy is required). It stops with the list of problems on `UnsettledError`, on a decisions version whose major number differs from the source's, and on any read-back problem, writing nothing. Otherwise it writes the files and `report.json`, and prints the counts, the number of changed spellings, and "spelling not matched to the notes" when `--notes` is absent. Exit code 0 only when files were written.

- [ ] **Step 1: Write the failing tests**

`src/minna/files.test.ts`: `lessonFile(6, [食べる line, 飲む line], [大阪デパート line])` equals the block above exactly; with no left-out lines the file ends after the Vocabulary callout; `readBack` of that content with its own vocabulary is `[]`; and each of these gives at least one problem:

```ts
readBack(lessonFile(6, [{ term: '２、３日', reading: '２、３にち', gloss: 'two or three days' }], []), 6, [/* the same line */]);   // digits in the reading: the parser returns no reading
readBack(lessonFile(6, [{ term: 'ナイフ', reading: null, gloss: 'knife - a tool' }], []).replace('ナイフ - knife - a tool', 'ナイフ- knife'), 6, [/* the same line */]);   // a broken separator
readBack(lessonFile(6, [食べる line], []), 7, [食べる line]);   // the wrong lesson
```

plus `indexPage` for lessons 6, 25 and 26 has exactly those three links, the total of their words, and both book markers.

`src/minna/run.test.ts`: with the fake dictionary of Task 3, six invented entries over lessons 1 and 2 (a noun, a verb, a sentence, a name left out by a decision, a first-edition-only entry, a kana word the notes spell in kanji) and `notes` holding that kanji word: the report is `{ secondEdition: 5, notImported: 1, leftOut: 1, vocabularyEntries: 3, vocabularyLines: 3, changedSpellings: [one row], decided: [the name's id], undecided: [], sharedSpellings: [], readBackProblems: [] }` (plus `sourceVersion`), `files` has `minna/minna.md`, `minna/minna-l01.md`, `minna/minna-l02.md` and, for the lessons with no entries, files with an empty Vocabulary callout are **not** written (only lessons that have at least one second-edition entry get a file); with `notes: null` the kana word keeps its spelling and `changedSpellings` is empty.

- [ ] **Step 2: Run them and see them fail**

Run: `npm test -- src/minna`
Expected: the new files FAIL, the modules do not exist.

- [ ] **Step 3: Implement** the three modules, the script and the README section (what the tool is for, the command, that the source file is downloaded by hand from `github.com/vitto4/MinnaNoDS` at version 1.1.2 and kept out of the repository, that `--notes` must be a copy of the index, and that the output is copied into the vault by hand).

- [ ] **Step 4: Run all checks**

Run: `npm test && npm run typecheck && npm run build`
Then: `npm run minna:import` with no arguments prints the usage line and exits with a non-zero code.
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/minna/files.ts src/minna/run.ts src/minna/cli.ts src/minna/files.test.ts src/minna/run.test.ts package.json README.md
git commit -m "feat(minna): write the lesson files, read each back with the app's parser, report"
```

---

### Task 6: Corrections from the first run on the real source

Added by the controller after Task 5. The first run on the real source wrote 51 files whose counts matched the design, but reading the result showed four defects in how spelling is matched to the notes. Each is a rule the earlier tasks' text got wrong or left out; the design's section 5.5 stands ("no guessed spelling", "no duplicates").

**Files:**
- Modify: `src/minna/types.ts`, `src/minna/notes.ts`, `src/minna/run.ts`
- Test: `src/minna/notes.test.ts`, `src/minna/run.test.ts`
- Read, do not change: `src/minna/decisions.json` (it already holds one row with `keepSpelling`)

**Interfaces:**
- Consumes: everything of Tasks 3 to 5, unchanged.
- Produces: `Decision` gains `keepSpelling?: true`. No function signature changes.

**The four corrections**

1. **Two lines of one entry never end with the same term** (`run`). Where the book gives two spellings of one word (a decisions row with two `lines`, such as 暖かい and 温かい), the notes' spelling of the one must not replace the other. For each entry, collect the terms of all its lines as placed; go through the lines in order; a re-spelling whose new term (compared with `normalizeTerm`) is already in that collection is dropped: the line stays as placed and nothing is added to `changedSpellings`. A re-spelling that is kept adds its new term to the collection.
2. **A final な is ignored only for a な-adjective line** (`matchSpelling`, step 3). A note word read with one final な more than the line (暇な / ひまな against ひま) is a candidate only when the line carries a `［な］` group, in its reading or, for a kana line, in its term. A line with no `［な］` group matches only a note word read exactly the same. (The line's own reading never loses a な.)
3. **A な-adjective line keeps its `［な］` when the notes' spelling is kana** (`matchSpelling`, step 4). When the new term is kana only, the line carried a trailing `［な］` group (in its reading, or in its kana term), and the note word's term does not end in な, the new term is the note word's term followed by `［な］`, with no reading (the format of `ハンサム［な］`). A note term that ends in な is used as it is, as now.
4. **`keepSpelling`** (`types.ts`, `run`). A decisions row may carry `keepSpelling: true`: the lines of that entry are not passed to `matchSpelling` at all. `placeEntries` needs no change: such a row is a row like any other (it must match its entry; alone it changes nothing about how the entry is placed).

- [ ] **Step 1: Write the failing tests**

`src/minna/notes.test.ts` (notes given directly, as the existing `matchSpelling` tests do; the same `seq` on both sides):

```ts
// correction 2
const himaNotes: NoteWord[] = [{ term: '暇な', reading: 'ひまな', occurrences: 2, seq: 20 }];
const seq20 = () => 20;
expect(matchSpelling({ term: '暇', reading: 'ひま', gloss: 'free time' }, himaNotes, seq20).from).toBeNull();
expect(matchSpelling({ term: '暇', reading: 'ひま［な］', gloss: 'free' }, himaNotes, seq20))
  .toEqual({ line: { term: '暇な', reading: 'ひまな', gloss: 'free' }, from: '暇' });
// correction 3
const taihenNotes: NoteWord[] = [{ term: 'たいへん', reading: null, occurrences: 3, seq: 21 }];
expect(matchSpelling({ term: '大変', reading: 'たいへん［な］', gloss: 'hard' }, taihenNotes, () => 21))
  .toEqual({ line: { term: 'たいへん［な］', reading: null, gloss: 'hard' }, from: '大変' });
```

The existing expectations stay as they are (among them: `きれい［な］` with a note `きれいな` gives `{ term: 'きれいな', reading: null }`; `親切` / `しんせつ［な］` with a note `親切な` gives `親切な` / `しんせつな`; a kana spelling keeps a leading group in the reading).

`src/minna/run.test.ts` (the file's fake dictionary and helpers):

```ts
// correction 1: both spellings of the book stay, whichever of them the notes have
const warm = e([12, 8], '暖かい、温かい', 'あたたかい', 'warm');
const warmRow: Decision = { id: [12, 8], source: '暖かい、温かい', lines: [{ term: '暖かい', reading: 'あたたかい' }, { term: '温かい', reading: 'あたたかい' }] };
for (const noteTerm of ['暖かい', '温かい']) {
  const { files, report } = run({ entries: [warm], decisions: [warmRow], dict, sourceVersion: '1.1.2',
    notes: [{ term: noteTerm, reading: 'あたたかい', occurrences: 2, seq: 30 }], matchOf: () => ({ seq: 30, ambiguous: false }) });
  expect(files.get('minna/minna-l12.md')).toContain('> -   暖かい（あたたかい） - warm\n> -   温かい（あたたかい） - warm\n');
  expect(report.changedSpellings).toEqual([]);
}
// correction 4: the row keeps the book's kana; without it the notes' spelling is taken
const meet = e([36, 1], 'あいます［事故に～］', 'あいます［じこに～］', 'encounter [an accident]');   // the fake dictionary proves あう (kana) for あいます
const opts = { entries: [meet], dict, sourceVersion: '1.1.2', notes: [{ term: '会う', reading: 'あう', occurrences: 5, seq: 40 }], matchOf: () => ({ seq: 40, ambiguous: false }) };
const kept = run({ ...opts, decisions: [{ id: [36, 1], source: 'あいます［事故に～］', keepSpelling: true }] });
expect(kept.files.get('minna/minna-l36.md')).toContain('> -   あう（［事故に～］あう） - encounter [an accident]\n');
expect(kept.report.changedSpellings).toEqual([]);
const taken = run({ ...opts, decisions: [] });
expect(taken.files.get('minna/minna-l36.md')).toContain('> -   会う（［事故に～］あう） - encounter [an accident]\n');
expect(taken.report.changedSpellings).toHaveLength(1);
```

(Add `あいます` → `[{ term: 'あう', reading: null }]` to the file's fake dictionary if it is not there.)

- [ ] **Step 2: Run them and see them fail**

Run: `npm test -- src/minna`
Expected: the new cases FAIL (`暇` re-spelled to `暇な`; `たいへん` without `［な］`; the `温かい` line replaced by a second `暖かい`; `会う` where `あう` is expected).

- [ ] **Step 3: Implement** the four corrections as specified, and update the comments of `matchSpelling` and `run` that describe the rules.

- [ ] **Step 4: Run all checks**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/minna/types.ts src/minna/notes.ts src/minna/run.ts src/minna/notes.test.ts src/minna/run.test.ts
git commit -m "fix(minna): corrections from the first run on the real source"
```

---

### Task 7: A kana word with a context note carries the note on its term

Added by the controller after Task 6. A scratch copy of the vault with the tool's output showed that the format `かける（［電話を～］かける）` (design 5.6) harms the owner's own words: the app shows, as a word's main line, the first line that has both a reading and a meaning, and a kana word of the notes has no reading. The textbook line, with its kana repeated in the reading slot, became the main line of twelve existing words (する would have shown "put on [tie]"). The correction: a kana word never gets a reading; its context note sits in front of the term, as the vault already writes such words (`［～が］ぬれる`). Words written with kanji are unchanged (`吸う（［たばこを～］すう）`).

**Files:**
- Modify: `src/minna/place.ts`, `src/minna/notes.ts`
- Test: `src/minna/place.test.ts`, `src/minna/notes.test.ts`, `src/minna/run.test.ts`
- Read, do not change: `src/minna/decisions.json`

**Interfaces:**
- Consumes: everything of Tasks 3 to 6. No signature changes.

**The rules**

1. `placeEntries`, rule 5, a verb with a `［…］` group: when the dictionary form has no reading (a kana verb), the line is the group followed by the form, with no reading: `{ term: '［電話を～］かける', reading: null }`. This holds for a form that is proven, one from a する-noun, and one from a decisions row's `form`. A verb whose form has a reading is as before: `{ term: '吸う', reading: '［たばこを～］すう' }`.
2. `matchSpelling`, step 4, when the new term is kana only:
   - the line's context group (the leading `［…］` group of its reading, or of its kana term) goes in front of the new term;
   - a trailing `［な］` the line carried stays behind the new term, unless the note word's term ends in な;
   - the reading is none.
   So `浴びる` / `［シャワーを～］あびる` with the note `あびる` gives `{ term: '［シャワーを～］あびる', reading: null }`. This replaces the earlier rule that put the group and the kana in the reading.
3. `matchSpelling`, step 4, when the new term has kanji and the line was a kana line with a leading group: unchanged in effect, the old kana term is the reading, so `［かぜを～］ひく` with the note `引く` / ひく gives `{ term: '引く', reading: '［かぜを～］ひく' }`. Pin it with a test.

- [ ] **Step 1: Write the failing tests**

`src/minna/place.test.ts`: the existing table row for `かけます［電話を～］` now expects `'［電話を～］かける - make [a telephone call]'`. Add (same fake dictionary; add `つきます` with no proven form if it is not there):

```ts
[e([36, 1], 'あいます［事故に～］', 'あいます［じこに～］', 'encounter [an accident]'), '［事故に～］あう - encounter [an accident]'],   // with dictionaryForms('あいます', …) → [{ term: 'あう', reading: null }]
[e([14, 2], null, 'コピーします［書類を～］', 'copy [documents]'), '［書類を～］コピーする - copy [documents]'],   // a する-noun in kana

test('a kana verb settled by a decisions form carries its note on the term', () =>
  expect(lines([e([29, 3], null, 'つきます［電気が～］', '[a light] come on')], [{ id: [29, 3], source: 'つきます［電気が～］', form: { term: 'つく', reading: null } }]))
    .toEqual(['［電気が～］つく - [a light] come on']));
```

The row for `吸います［たばこを～］` stays `'吸う（［たばこを～］すう） - smoke [a cigarette]'`.

`src/minna/notes.test.ts` (notes given directly, the same `seq` on both sides):

```ts
// rule 2: the existing case of 浴びる with a note あびる now expects
{ line: { term: '［シャワーを～］あびる', reading: null, gloss: … }, from: '浴びる' }
// rule 2, a kana line re-spelled to another kana spelling keeps its note
// (corrected while building: the case first written here, a note `カケル` for the line `［電話を～］かける`, cannot
// happen, because step 1 folds katakana and so leaves that line unchanged)
matchSpelling({ term: '［～が］きれい［な］', reading: null, gloss: 'g' }, [{ term: 'きれいな', reading: null, occurrences: 1, seq: 50 }], () => 50)
  → { line: { term: '［～が］きれいな', reading: null, gloss: 'g' }, from: '［～が］きれい［な］' }
// rule 2, both a context note and ［な］
matchSpelling({ term: '大変', reading: '［～は］たいへん［な］', gloss: 'g' }, [{ term: 'たいへん', reading: null, occurrences: 3, seq: 21 }], () => 21)
  → { line: { term: '［～は］たいへん［な］', reading: null, gloss: 'g' }, from: '大変' }
// rule 3
matchSpelling({ term: '［かぜを～］ひく', reading: null, gloss: 'catch [a cold]' }, [{ term: '引く', reading: 'ひく', occurrences: 4, seq: 51 }], () => 51)
  → { line: { term: '引く', reading: '［かぜを～］ひく', gloss: 'catch [a cold]' }, from: '［かぜを～］ひく' }
// unchanged: a kana line with a note whose kana the notes already have
matchSpelling({ term: '［電話を～］かける', reading: null, gloss: 'g' }, [{ term: 'かける', reading: null, occurrences: 9, seq: 50 }], () => 50).from → null
```

`src/minna/run.test.ts`: in the `keepSpelling` test the kept line is now `'> -   ［事故に～］あう - encounter [an accident]\n'`; the line taken from the notes stays `'> -   会う（［事故に～］あう） - encounter [an accident]\n'`. Add one case that a lesson file holding `［電話を～］かける - make [a telephone call]` passes the read-back (`report.readBackProblems` is `[]`).

- [ ] **Step 2: Run them and see them fail**

Run: `npm test -- src/minna`
Expected: the changed and new cases FAIL with the old format (`かける（［電話を～］かける）`, a reading of `［シャワーを～］あびる`).

- [ ] **Step 3: Implement** the rules, and update the comments that describe the line formats.

- [ ] **Step 4: Run all checks**

Run: `npm test && npm run typecheck && npm run build`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add src/minna/place.ts src/minna/notes.ts src/minna/place.test.ts src/minna/notes.test.ts src/minna/run.test.ts
git commit -m "fix(minna): a kana word carries its context note on the term, not in a reading"
```

---

## Checks run by the controller (not tasks for a subagent)

These use the real source file, a scratch copy of the owner's index and a scratch copy of the vault, so they stay with the session that owns this plan.

- **After Task 5, the real source.** `npm run minna:import` with the MinnaNoDS 1.1.2 file, `--notes` a scratch copy of the index, `--out` a scratch folder. Every entry the tool reports as unsettled gets a row in `src/minna/decisions.json` (a data change, committed by the controller), and the run is repeated until it writes. Then: the counts are 111 not imported, 125 left out, 1,957 vocabulary entries of 2,193 (design 5.2); the changed spellings are read through; no read-back problem.
- **A scratch vault** (a copy of the real vault plus the output) served on port 3470 with its own index and choices files: the unparsed list equals the list without the new files; Genki and Quartet I keep their word counts; Minna no Nihongo shows its own; no Minna no Nihongo word is under Quartet I; one word known to be in Genki and Minna no Nihongo is one word with both sources.
- **In a window**, on the scratch server: the three textbooks in the sidebar; the Minna no Nihongo list grouped by lesson; the tag `Minna 6` on a list row at window width 960; a word page with two textbook sources; a verb with two lines in one lesson shows both; Light and Dark.
- **Final whole-branch review**, then the order of the design's section 8: merge, the owner rebuilds the app, and only then, on the owner's word, the 51 files and the formatting guide's line go into the vault.
