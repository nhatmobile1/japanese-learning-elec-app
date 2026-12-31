# Word page: columns, words sharing a kanji, and forms — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A word's page lays itself out in one, two or three columns by the width of the detail pane, lists under each kanji the owner's other words written with it, and shows a table of forms for a verb or adjective that has a dictionary entry.

**Architecture:** The layout is CSS only: the detail pane is a size container, six container rules (two widths for each of the three text sizes) set a `--cols` custom property on `.detail-in`, and style queries on `--cols` place the page's groups in a grid. A pure helper decides which sections form which group. The kanji lists are one SQLite query per kanji, run by the word route and handed to the payload builder as a lookup. The forms are a pure function of a word class, a dictionary form and a reading; a second pure function decides whether a word gets a table; both run on the server when the page is asked for, and nothing is stored.

**Tech Stack:** TypeScript, React 19, Vite 8, Hono 4, `node:sqlite`, vitest 4. Chromium only (Electron 43): container size queries, container style queries and `zoom` are used.

**Spec:** `docs/superpowers/specs/2026-12-31-word-page-columns-kanji-forms-design.md`. Section numbers below (§4, §6.3, …) are that document's.

## Global Constraints

- No romaji anywhere, labels included. Every Japanese string is inside `lang="ja"`.
- A wrong form is the worst outcome. Where a class or a word is not certain, the table or the row is left out, never guessed.
- In a pane too narrow for two columns, nothing looks different from today except the two new pieces of content.
- The sections are written in the page in this order at every width: Dictionary, Forms, Kanji, Textbook, Studied on, Lessons (or Lesson notes), Mentioned in, Related grammar.
- Colours in `web/src/ui/ui.css` only from theme tokens or `color-mix` of them. New text uses only pairs the contrast test already holds (`PAIRS` in `web/src/lib/theme.test.ts`): `--ink`, `--ink2`, `--muted`, `--accent` or `--accent2` on `--content`.
- Motion only on `background-color` and `color`, 120 ms. A change of column count is not animated.
- Not edited: `src/db.ts`, `src/indexer.ts`, `src/watcher.ts`, `electron/bounds.ts` (minimum window stays 960 by 560). `SCHEMA_VERSION` stays 3. No change to the reference file's format, to `npm run dict:build`, or to any route's path. No new route and no write.
- IME guards (`e.isComposing || e.keyCode === 229`) are left as they are.
- Nothing from the owner's notes in code, fixtures, tests, commits or documents. Tests use invented notes and ordinary dictionary words.
- Never read `data/vocab.db`, the real vault or `~/Library/Application Support/japanese-learning-app/`. Never use port 3456. Never run `npm run dev`, `npm run app:build` or `npm run dict:build`.
- Never commit anything under `.superpowers/`, `.playwright-mcp/`, `release/`, `dist-electron/` or `dict-data/`.
- Work on branch `wide-word-page`. Commit after each task. No push.
- Checks for every task: `npm test`, `npm run typecheck`, `npm run build`.
- Steps marked **(controller)** are run by whoever coordinates the work, in a real window on scratch port 3470 with invented notes. A task's implementer does not start a server.

## Review Focus

1. **A long form in a narrow pane.** At the 960 px window the page's content is 338 px wide, and a cell such as 勉強させられない has to fit beside a label and another cell. The cell wraps inside its column; the page never gets a sideways scroll bar. Pinned in Task 5, step 7.
2. **A page with no groups in a wide pane.** While a word loads, and when it fails to load, the grid has a header and nothing else. The header and the error line sit in the first column at the shared left edge. Pinned in Task 1, step 7.
3. **A kanji used by hundreds of words.** Only the rows shown are rendered: five until "Show all N" is pressed. Stepping through the list with ↓ stays as quick as before, and "Show all 217" shows every row in place. Pinned in Task 2, steps 5 and 8.
4. **A reading the note does not give, or gives oddly, where the table needs one.** 来る in kanji with no reading in the note takes the entry's first reading for that form; a reading that does not end in くる gives no table. Pinned in Task 3, step 1 and Task 4, step 1.
5. **Text size or sidebar changed while a page is open.** The column count follows at once and a pressed "Show all" stays pressed. Pinned in Task 1, step 7.

---

## File structure

| File | Responsibility |
|---|---|
| `web/src/lib/pageLayout.ts` (new) | Which sections of a word page form which group (§4). Pure. |
| `web/src/lib/pageLayout.test.ts` (new) | The groups; the widths in `ui.css` held to the design's numbers. |
| `web/src/ui/WordDetail.tsx` | Wraps the header and groups for the grid; renders the Forms section; hands kanji links to navigation. |
| `web/src/ui/ui.css` | The container, the `--cols` rules, the grid, the kanji word rows, the forms table. |
| `src/app.ts` | The per-kanji query; passes the lookup to `wordReference`. |
| `src/dict/types.ts`, `web/src/types.ts` | The new payload fields (the second file repeats the first by hand). |
| `src/dict/present.ts` | Gives each kanji its words; gives the entry its forms. |
| `src/dict/forms.ts` (new) | `conjugate`: the rules of §6.2 to §6.4. `wordForms`: which words get a table (§6.1). Pure. |
| `src/dict/forms.test.ts` (new) | Every class, every cell. |
| `web/src/ui/KanjiSection.tsx` | The list of words under each kanji. |
| `web/src/ui/FormsSection.tsx` (new) | The forms table and its short form. |
| `web/src/lib/dictLabels.ts` | The row and column labels of the forms table. |
| `README.md`, `docs/superpowers/manual-checklist.md` | What the owner reads and checks by hand. |

---

### Task 1: Columns by the width of the detail pane

**Files:**
- Create: `web/src/lib/pageLayout.ts`, `web/src/lib/pageLayout.test.ts`
- Modify: `web/src/ui/WordDetail.tsx` (the returned markup, lines 120–236), `web/src/ui/ui.css` (`.detail` at line 110, `.detail-in` at line 710)
- Modify: `docs/superpowers/manual-checklist.md`, `README.md`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces:
  - `export type SectionKey = 'dictionary' | 'forms' | 'kanji' | 'notes'`
  - `export interface PageGroup { key: 'a' | 'b' | 'c'; sections: SectionKey[] }`
  - `export function pageGroups(has: Record<SectionKey, boolean>): PageGroup[]`
  - Markup of a word page: `div.detail-in.wd-page > div.wd-cols[data-groups="0|1|2|3"] > header.wd-head, then either p.wd-error or one div.wd-group[data-slot="1|2|3"] per group`.
  - CSS: `--cols` on `.detail-in` is `1`, `2` or `3`; any descendant can ask `@container style(--cols: 3)`.

- [ ] **Step 1: Write the failing tests** in `web/src/lib/pageLayout.test.ts`.

```ts
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { pageGroups } from './pageLayout';

const has = (keys: string) => ({
  dictionary: keys.includes('d'), forms: keys.includes('f'), kanji: keys.includes('k'), notes: keys.includes('n'),
});

describe('pageGroups', () => {
  test('with kanji, the forms sit under the dictionary', () =>
    expect(pageGroups(has('dfkn'))).toEqual([
      { key: 'a', sections: ['dictionary', 'forms'] }, { key: 'b', sections: ['kanji'] }, { key: 'c', sections: ['notes'] },
    ]));
  test('without kanji, the forms take the second group', () =>
    expect(pageGroups(has('dfn'))).toEqual([
      { key: 'a', sections: ['dictionary'] }, { key: 'b', sections: ['forms'] }, { key: 'c', sections: ['notes'] },
    ]));
  test('a group with nothing to show does not exist', () => {
    expect(pageGroups(has('dkn')).map((g) => g.key)).toEqual(['a', 'b', 'c']);
    expect(pageGroups(has('dn'))).toEqual([{ key: 'a', sections: ['dictionary'] }, { key: 'c', sections: ['notes'] }]);
    expect(pageGroups(has('kn'))).toEqual([{ key: 'b', sections: ['kanji'] }, { key: 'c', sections: ['notes'] }]);
    expect(pageGroups(has('n'))).toEqual([{ key: 'c', sections: ['notes'] }]);
    expect(pageGroups(has(''))).toEqual([]);
  });
  test('the sections stay in reading order', () =>
    expect(pageGroups(has('dfkn')).flatMap((g) => g.sections)).toEqual(['dictionary', 'forms', 'kanji', 'notes']));
});

// ui.css cannot import constants, so the design's widths (§4) are held to it here.
describe('the column widths in ui.css', () => {
  const css = readFileSync(new URL('../ui/ui.css', import.meta.url), 'utf8');
  const rule = (min: number, size: string) =>
    new RegExp(`@container detail \\(min-width: ${min}px\\) \\{\\s*:root\\[data-size='${size}'\\] \\.detail-in \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  const zoom = (size: string) =>
    Number(new RegExp(`data-size='${size}'\\] :is\\(\\.list, \\.detail-in\\) \\{ zoom: ([\\d.]+); \\}`).exec(css)![1]);

  test.each([['default', 1100, 1750], ['small', 1012, 1610], ['large', 1243, 1978]] as const)(
    '%s text: two columns from %i px, three from %i px', (size, two, three) => {
      expect(rule(two, size)).toContain('--cols: 2;');
      expect(rule(two, size)).toContain('--grid-max: 1576px;');
      expect(rule(three, size)).toContain('--cols: 3;');
      expect(rule(three, size)).toContain('--grid-max: 2392px;');
    });
  test('the Small and Large widths are the Regular ones scaled by the text size', () => {
    for (const [size, two, three] of [['small', 1012, 1610], ['large', 1243, 1978]] as const) {
      expect(Math.abs(two - 1100 * zoom(size))).toBeLessThan(1);
      expect(Math.abs(three - 1750 * zoom(size))).toBeLessThan(1);
    }
  });
  test('the pane is the container, and a column stops at 760 px with 56 px between', () => {
    expect(css).toMatch(/\.detail \{[^}]*container: detail \/ inline-size;/);
    expect(css).toContain('grid-template-columns: repeat(var(--cols), minmax(0, 760px));');
    expect(css).toContain('column-gap: 56px;');
  });
});
```

- [ ] **Step 2: Run them and see them fail.** `npx vitest run web/src/lib/pageLayout.test.ts` — fails: `pageLayout` does not exist.

- [ ] **Step 3: Implement `pageGroups` in `web/src/lib/pageLayout.ts`.** Group a is `dictionary`, and `forms` too when the page has `kanji`. Group b is `kanji`, or `forms` when there is no `kanji`. Group c is `notes`. A group with no section is left out.

- [ ] **Step 4: The CSS.** Replace the `.detail-in` rule and add the rest beside it. This arrangement was measured in Chromium 159 at pane widths 1,099, 1,100, 1,700, 1,750 and 2,560 and, zoomed by 0.92, at 1,011, 1,012, 1,609 and 1,610: the widths in a container rule are the unzoomed pane's, and a percentage inside the zoomed `.detail-in` is the pane's width divided by the zoom. Keep the six container rules in the one-line form the test reads.

```css
/* The pane is measured, not the window, so hiding the sidebar counts (design §4). */
.detail {
  container: detail / inline-size;
}

.detail-in {
  /* The columns the pane allows, and the widest the grid gets: past that it is centred. */
  --cols: 1;
  --grid-max: 100%;
  box-sizing: content-box;
  max-width: 640px;
  /* One left edge for every page: the first column's. */
  padding: 30px max(40px, calc((100% - var(--grid-max)) / 2)) 48px;
}

.detail-in.wd-page {
  max-width: none;
}

.wd-cols {
  max-width: 640px;
}

@container detail (min-width: 1100px) {
  :root[data-size='default'] .detail-in { --cols: 2; --grid-max: 1576px; }
}
@container detail (min-width: 1750px) {
  :root[data-size='default'] .detail-in { --cols: 3; --grid-max: 2392px; }
}
/* Small (zoom 0.92) and Large (zoom 1.13): the same widths times the zoom. */
@container detail (min-width: 1012px) {
  :root[data-size='small'] .detail-in { --cols: 2; --grid-max: 1576px; }
}
@container detail (min-width: 1610px) {
  :root[data-size='small'] .detail-in { --cols: 3; --grid-max: 2392px; }
}
@container detail (min-width: 1243px) {
  :root[data-size='large'] .detail-in { --cols: 2; --grid-max: 1576px; }
}
@container detail (min-width: 1978px) {
  :root[data-size='large'] .detail-in { --cols: 3; --grid-max: 2392px; }
}

@container style(--cols: 2) or style(--cols: 3) {
  .wd-cols {
    display: grid;
    grid-template-columns: repeat(var(--cols), minmax(0, 760px));
    column-gap: 56px;
    align-items: start;
    max-width: none;
  }
  /* Placed by hand: an item left to the grid would move up beside a header that spans fewer columns. */
  .wd-cols > .wd-head { grid-row: 1; grid-column: 1; }
  .wd-cols:is([data-groups='2'], [data-groups='3']) > .wd-head { grid-column: 1 / span 2; }
  .wd-cols > .wd-error { grid-row: 2; grid-column: 1; }
  .wd-group { grid-row: 2; min-width: 0; }
  .wd-group[data-slot='1'] { grid-column: 1; }
  .wd-group[data-slot='2'] { grid-column: 2; }
  .wd-group[data-slot='3'] { grid-column: 3; }
}

@container style(--cols: 3) {
  .wd-cols[data-groups='3'] > .wd-head { grid-column: 1 / -1; }
}

@container style(--cols: 2) {
  /* Three groups in two columns: the first above the second, the notes beside both. The last row
     takes the slack of a long notes column, so the second group stays right under the first. */
  .wd-cols[data-groups='3'] { grid-template-rows: auto auto 1fr; }
  .wd-cols[data-groups='3'] > [data-slot='2'] { grid-column: 1; grid-row: 3; }
  .wd-cols[data-groups='3'] > [data-slot='3'] { grid-column: 2; grid-row: 2 / span 2; }
}
```

  `.detail-in` was `max-width: 720px` in a border box; a 640 px content box with the same padding is the same size, so grammar notes, guide articles and the "No matches" hint are unchanged in a narrow pane and keep one column of that width, at the shared left edge, in a wide one. Settings is a popover outside the pane and is not touched.

- [ ] **Step 5: The markup in `WordDetail.tsx`.** The word branch returns `div.detail-in.wd-page > div.wd-cols` with `data-groups` set to the number of groups (0 while loading or on an error). Inside it, in this order: the header as it is; then the error paragraph when there is one; otherwise one `div.wd-group` per group from `pageGroups`, with `data-slot` 1, 2, 3 in order, each holding its sections in order. What `pageGroups` is given: `dictionary` is `data.reference` set with `match !== 'none'` (the only case in which `DictionarySection` renders nothing); `forms` is `false` until Task 5; `kanji` is `data.reference.kanji.length > 0`; `notes` is true when any of Textbook, Studied on, Lessons, Mentioned in or Related grammar has an item. The `notes` section renders those five in today's order. The branch for no open word keeps its plain `div.detail-in`.

- [ ] **Step 6: Run the checks.** `npm test` (all pass, 9 more than before), `npm run typecheck`, `npm run build`.

- [ ] **Step 7 (controller): Window check.** Invented notes, scratch port 3470, the real reference file read-only. With the sidebar showing the pane is the window less 542 px; hidden, less 344 px.

  | Window | Sidebar | Pane | Columns | First column starts at | Column width |
  |---|---|---|---|---|---|
  | 960 | showing | 418 | 1 | 40 | 338 |
  | 1280 | showing | 738 | 1 | 40 | 640 |
  | 1512 | showing | 970 | 1 | 40 | 640 |
  | 1512 | hidden | 1168 | 2 | 40 | 516 |
  | 1642 | showing | 1100 | 2 | 40 | 482 |
  | 1728 | showing | 1186 | 2 | 40 | 525 |
  | 2242 | showing | 1700 | 2 | 62 | 760 |
  | 2292 | showing | 1750 | 3 | 40 | 519 |
  | 2560 | showing | 2018 | 3 | 40 | 609 |

  At each: a word with three groups, with two, with one, a word waiting for a choice, a grammar note with a chart and a guide article. Measured: the column count and widths above; with three groups in two columns the second group starts right under the first; no sideways scroll bar on the pane; the order Tab visits is unchanged. At 1642 and 2292, stepping with ↓ through ten words and onto a grammar note, the left edge of the first line of each page is the same number. With the scratch server stopped, ↓ onto another word shows the error line under the header in the first column. Text size Small: one column at pane 1,011, two at 1,012, three at 1,610. Large: two at 1,243, three at 1,978. A pressed "Show all" under Mentioned in stays pressed when the sidebar is toggled and when the text size is changed. Light and Dark.

- [ ] **Step 8: Words for the owner.** In `README.md`, section "The window", after the first paragraph:

  > A word's page uses one, two or three columns by the width of the detail pane: the dictionary, the kanji and your notes side by side in a wide window, one column in a narrow one. Hiding the sidebar gives the pane more room.

  In `docs/superpowers/manual-checklist.md`, before "Known and deliberately left", a section "Wide windows, kanji words and forms" with these unticked items:

  > - [ ] Open a verb written with kanji. Make the window full screen on a wide display, then drag it narrower down to the smallest it goes. The page goes from three columns to two to one, and at no width is anything cut off, overlapping or scrolling sideways. Repeat with the sidebar hidden (⌃⌘S).
  > - [ ] At a width that shows two or three columns, step through the list with ↓. The first line of every page starts at the same place, also on a grammar note and while a page loads.
  > - [ ] Repeat the first item with Text size Small and with Large.
  > - [ ] Tab through a word page that shows three columns. The order is Dictionary, Forms, Kanji, then your notes.

- [ ] **Step 9: Commit.** `git commit -m "feat(ui): the word page in columns by the width of the detail pane"`

---

### Task 2: The owner's words that share a kanji

**Files:**
- Modify: `src/dict/types.ts:44`, `src/dict/present.ts:133-168`, `src/app.ts:196-200`
- Modify: `web/src/types.ts:53`, `web/src/ui/KanjiSection.tsx`, `web/src/ui/WordDetail.tsx`, `web/src/ui/ui.css`
- Test: `src/dict/present.test.ts`, `src/dict/api.test.ts`
- Modify: `README.md`, `docs/superpowers/manual-checklist.md`

**Interfaces:**
- Consumes: `OpenItem` and `wordRow(r: SearchResultWord): ListRow` from `web/src/lib/viewModel.ts`; `WORD_SORTS.frequency`, `WordRow` and `wordToResult` in `src/app.ts`.
- Produces:
  - `src/dict/types.ts`: `export interface RefWord { normTerm: string; term: string; reading: string | null; gloss: string | null; kind: string; occurrenceCount: number; lessonCount: number; sources: { sourceType: string; sourceRef: string }[]; score: number }` and `RefKanji` gains `words: RefWord[]`.
  - `kanjiPayload(ref: Reference, written: string, wordsWith: (kanji: string) => RefWord[]): RefKanji[]`
  - `wordReference(ref: Reference, word: OwnWord, choice: number | null | undefined, ownExample: boolean, wordsWith: (kanji: string) => RefWord[]): WordReference`
  - `web/src/types.ts`: `RefKanji` gains `words: SearchResultWord[]`.
  - `KanjiSection({ kanji, onOpen }: { kanji: RefKanji[]; onOpen: (open: OpenItem) => void })`

- [ ] **Step 1: Write the failing tests.**

  In `src/dict/present.test.ts`, give the three `kanjiPayload` calls a third argument `() => []`, add `words: []` wherever a whole kanji object is compared, give every `wordReference` call a fifth argument `() => []`, and add:

```ts
test('gives each kanji the words the lookup finds for it', () => {
  const asked: string[] = [];
  const word = (normTerm: string) => ({
    normTerm, term: normTerm, reading: null, gloss: null, kind: 'vocab', occurrenceCount: 1, lessonCount: 1, sources: [], score: 0,
  });
  const sent = kanjiPayload(ref, '引き出し', (kanji) => {
    asked.push(kanji);
    return kanji === '出' ? [word('出口')] : [];
  });
  expect(asked).toEqual(['引', '出']);
  expect(sent.map((k) => k.words.map((w) => w.normTerm))).toEqual([[], ['出口']]);
});
```

  In `src/dict/api.test.ts`, a new `describe('the words that share a kanji')` that runs `setUp()` and `tearDown()` around each test and, after `setUp()`, writes this file into `vault` as `Lessons/2025/2025-08.md` and indexes it with `reindexFile(db, vault, 'Lessons/2025/2025-08.md')`:

```ts
const MORE = `---
month: 2025-08
---

## 2025-08-01

> [!example]+ Vocabulary
> -   出口（でぐち）- exit
> -   出る（でる）- to leave

> [!tip]+ Grammar & Patterns
> -   〜出す - to start doing

## 2025-08-02

> [!example]+ Vocabulary
> -   出口（でぐち）- exit
`;
```

```ts
test('lists the other vocabulary words with each kanji, most studied first', async () => {
  const drawer = (await get('引き出し'))!;
  expect(drawer.kanji.map((k) => [k.literal, k.words.map((w) => w.normTerm)])).toEqual([
    ['引', ['お引き出し']],
    // Two lessons first; then by norm_term. 〜出す is grammar and 引き出し is the page's own word.
    ['出', ['出口', 'お引き出し', '出る']],
  ]);
});

test('sends each word as the word list sends it', async () => {
  const list = (await (await app.request('/api/browse?kind=vocab&sort=frequency')).json()) as { results: { normTerm: string }[] };
  const drawer = (await get('引き出し'))!;
  expect(drawer.kanji[1].words).toEqual(
    ['出口', 'お引き出し', '出る'].map((term) => list.results.find((r) => r.normTerm === term)));
  expect(drawer.kanji[1].words[0]).toMatchObject({ term: '出口', reading: 'でぐち', gloss: 'exit', lessonCount: 2, occurrenceCount: 2 });
});

test('sends an empty list for a kanji no other word uses', async () => {
  expect((await get('紙'))!.kanji.map((k) => k.words)).toEqual([[]]);
});
```

  Existing assertions in this file that compare a whole `kanji` item gain `words`.

- [ ] **Step 2: Run them and see them fail.** `npx vitest run src/dict/present.test.ts src/dict/api.test.ts` — the new tests fail and the changed calls do not typecheck.

- [ ] **Step 3: Types and payload.** Add `RefWord` and `RefKanji.words` to `src/dict/types.ts`. `kanjiPayload` sets `words: wordsWith(ch)` on each kanji it sends (it asks only for kanji the reference knows, once each, in order). `wordReference` passes its `wordsWith` through.

- [ ] **Step 4: The query in `src/app.ts`.** `referenceFor` gives `wordReference` a lookup for the page's word:

```ts
/** The vocabulary words written with a kanji, most studied first, without the page's own word (design §5). */
const wordsWith = (own: string) => (kanji: string) =>
  (db
    .prepare(`SELECT * FROM words WHERE kind = 'vocab' AND instr(term, ?) > 0 AND norm_term <> ? ORDER BY ${WORD_SORTS.frequency}`)
    .all(kanji, own) as unknown as WordRow[]).map(wordToResult);
```

  One query per kanji and no index kept in memory: measured on a scratch copy of the owner's index (9,392 vocabulary words), the four most used kanji together take 3.5 ms, against a limit of 10 ms.

- [ ] **Step 5: The list in `KanjiSection.tsx`.** `web/src/types.ts` gains `words: SearchResultWord[]` on `RefKanji`. Under each kanji's facts line, when `words` is not empty: a heading `h3.kj-words-h` reading "Your words with ", the kanji in `lang="ja"`, and the count in `span.count`; then `ul.kj-words` with one `li` per word shown, each a `button.kj-word` (type `button`) whose press calls `onOpen(row.open)` with `row = wordRow(word)`. In the button, in order: `span.kj-word-term` (`lang="ja"`, `row.term`), `span.kj-word-reading` (`lang="ja"`, `row.reading`, only when it is not null and `row.long` is false), `span.kj-word-gloss` (`row.gloss`). The first `KANJI_WORDS_SHOWN = 5` words show; a `button.wd-more` reading `Show all N` (N the count, `toLocaleString('en-US')`) shows the rest in place. Only the words shown are rendered. Which lists are open is state held per kanji, so one kanji's "Show all" does not open another's and the section's own "Show all N" (four kanji) does not reset it. A kanji with no words gets no heading and no list.

  `WordDetail.tsx` passes `onOpen={(open) => lib.dispatch({ type: 'link', open })}`, the way a Related grammar link opens its page.

- [ ] **Step 6: The style in `ui.css`,** after the `.kj-facts` rule. The heading is small and muted like a section's count, with space above it. A row is one line: the button is as wide as its column, a flex row with a small gap, text aligned left and on one baseline; the term and reading do not shrink; the meaning takes the rest and is cut with an ellipsis (`overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0`). Term in `--ink`, reading in `--ink2`, meaning in `--ink2` or `--muted`. Hover and focus as `.wd-ref` has them. No border, no background at rest.

- [ ] **Step 7: Run the checks.** `npm test`, `npm run typecheck`, `npm run build`.

- [ ] **Step 8 (controller): Window check.** A scratch vault with invented words: one kanji shared by two other words, one by eight, one by none, and one by 220 generated words. Measured: the heading and count; five rows then "Show all 8"; a pressed row opens that word with its textbook tag, lesson count and dates in the header at once, and Back returns; rows are reached with Tab and pressed with Return; each row is one line with an ellipsis at pane 418 and at column width 482; all Japanese text is inside `lang="ja"`; with the 220-word kanji, ↓ through the list is no slower than on `main`, and "Show all 220" shows 220 rows. The time the lists add to `GET /api/word/…` for the four-kanji word with the longest lists, on a scratch copy of the owner's index: no more than 10 ms (numbers only).

- [ ] **Step 9: Words for the owner.** In `README.md`, section "Dictionary data", after the first paragraph:

  > Under each kanji the page also lists your other vocabulary words written with it, most studied first. Press one to open it.

  In the checklist section added in Task 1:

  > - [ ] Under a kanji, "Your words with …" lists other words of yours written with that kanji. Press one: its page opens with its textbook tag, lesson count and dates, and Back (⌘[) returns. A list longer than five has "Show all N".

- [ ] **Step 10: Commit.** `git commit -m "feat: the owner's other words under each kanji"`

---

### Task 3: The forms of a verb or adjective

**Files:**
- Create: `src/dict/forms.ts`, `src/dict/forms.test.ts`
- Modify: `src/dict/types.ts`

**Interfaces:**
- Consumes: nothing from other tasks.
- Produces, in `src/dict/types.ts`:
  - `export type FormRowKey = 'plain' | 'polite' | 'past' | 'te' | 'potential' | 'passive' | 'causative' | 'causative-passive' | 'volitional' | 'ba' | 'nara' | 'imperative' | 'adverb'`
  - `export interface RefFormCell { text: string; reading: string | null }`
  - `export interface RefFormRow { row: FormRowKey; affirmative: RefFormCell; negative: RefFormCell | null }`
- Produces, in `src/dict/forms.ts`:
  - `export const FORMS_CLASSES = ['v1', 'v1-s', 'v5b', 'v5g', 'v5k', 'v5k-s', 'v5m', 'v5n', 'v5r', 'v5r-i', 'v5s', 'v5t', 'v5u', 'v5u-s', 'v5aru', 'vk', 'vs-i', 'adj-i', 'adj-ix', 'adj-na'] as const`
  - `export type FormsClass = (typeof FORMS_CLASSES)[number]`
  - `export function conjugate(cls: FormsClass, form: string, reading: string | null): RefFormRow[] | null` — the table of `form` conjugated as `cls`; null when the form does not end the way the class does or is a word the rules do not fit. `reading` is the reading of `form`, used only where a kanji is read differently from one form to the next.

- [ ] **Step 1: Write the failing tests** in `src/dict/forms.test.ts`. Every cell of every table is compared.

```ts
import { describe, expect, test } from 'vitest';
import { conjugate, type FormsClass } from './forms.js';

type Args = [FormsClass, string, (string | null)?];
/** Each row as "affirmative/negative" in table order; a row with no negative ends in "/". */
const cells = (...[cls, form, reading = null]: Args) =>
  conjugate(cls, form, reading)?.map((r) => `${r.affirmative.text}/${r.negative?.text ?? ''}`).join(' ');
const readings = (...[cls, form, reading = null]: Args) =>
  conjugate(cls, form, reading)?.map((r) => `${r.affirmative.reading ?? ''}/${r.negative?.reading ?? ''}`).join(' ');
const rows = (...[cls, form, reading = null]: Args) => conjugate(cls, form, reading)?.map((r) => r.row);

const VERB = ['plain', 'polite', 'past', 'te', 'potential', 'passive', 'causative', 'causative-passive', 'volitional', 'ba', 'imperative'];
const SEVEN = ['plain', 'polite', 'past', 'te', 'volitional', 'ba', 'imperative'];
const KURU = 'くる/こない きます/きません きた/こなかった きて/こなくて こられる/こられない こられる/こられない こさせる/こさせない こさせられる/こさせられない こよう/ くれば/こなければ こい/くるな';

describe('verbs with all eleven rows', () => {
  test.each<[FormsClass, string, string]>([
    ['v5k', '書く', '書く/書かない 書きます/書きません 書いた/書かなかった 書いて/書かなくて 書ける/書けない 書かれる/書かれない 書かせる/書かせない 書かされる/書かされない 書こう/ 書けば/書かなければ 書け/書くな'],
    ['v5g', '泳ぐ', '泳ぐ/泳がない 泳ぎます/泳ぎません 泳いだ/泳がなかった 泳いで/泳がなくて 泳げる/泳げない 泳がれる/泳がれない 泳がせる/泳がせない 泳がされる/泳がされない 泳ごう/ 泳げば/泳がなければ 泳げ/泳ぐな'],
    ['v5s', '話す', '話す/話さない 話します/話しません 話した/話さなかった 話して/話さなくて 話せる/話せない 話される/話されない 話させる/話させない 話させられる/話させられない 話そう/ 話せば/話さなければ 話せ/話すな'],
    ['v5t', '待つ', '待つ/待たない 待ちます/待ちません 待った/待たなかった 待って/待たなくて 待てる/待てない 待たれる/待たれない 待たせる/待たせない 待たされる/待たされない 待とう/ 待てば/待たなければ 待て/待つな'],
    ['v5n', '死ぬ', '死ぬ/死なない 死にます/死にません 死んだ/死ななかった 死んで/死ななくて 死ねる/死ねない 死なれる/死なれない 死なせる/死なせない 死なされる/死なされない 死のう/ 死ねば/死ななければ 死ね/死ぬな'],
    ['v5b', '遊ぶ', '遊ぶ/遊ばない 遊びます/遊びません 遊んだ/遊ばなかった 遊んで/遊ばなくて 遊べる/遊べない 遊ばれる/遊ばれない 遊ばせる/遊ばせない 遊ばされる/遊ばされない 遊ぼう/ 遊べば/遊ばなければ 遊べ/遊ぶな'],
    ['v5m', '読む', '読む/読まない 読みます/読みません 読んだ/読まなかった 読んで/読まなくて 読める/読めない 読まれる/読まれない 読ませる/読ませない 読まされる/読まされない 読もう/ 読めば/読まなければ 読め/読むな'],
    ['v5r', '帰る', '帰る/帰らない 帰ります/帰りません 帰った/帰らなかった 帰って/帰らなくて 帰れる/帰れない 帰られる/帰られない 帰らせる/帰らせない 帰らされる/帰らされない 帰ろう/ 帰れば/帰らなければ 帰れ/帰るな'],
    ['v5u', '買う', '買う/買わない 買います/買いません 買った/買わなかった 買って/買わなくて 買える/買えない 買われる/買われない 買わせる/買わせない 買わされる/買わされない 買おう/ 買えば/買わなければ 買え/買うな'],
    ['v5k-s', '行く', '行く/行かない 行きます/行きません 行った/行かなかった 行って/行かなくて 行ける/行けない 行かれる/行かれない 行かせる/行かせない 行かされる/行かされない 行こう/ 行けば/行かなければ 行け/行くな'],
    ['v5u-s', '問う', '問う/問わない 問います/問いません 問うた/問わなかった 問うて/問わなくて 問える/問えない 問われる/問われない 問わせる/問わせない 問わされる/問わされない 問おう/ 問えば/問わなければ 問え/問うな'],
    ['v1', '食べる', '食べる/食べない 食べます/食べません 食べた/食べなかった 食べて/食べなくて 食べられる/食べられない 食べられる/食べられない 食べさせる/食べさせない 食べさせられる/食べさせられない 食べよう/ 食べれば/食べなければ 食べろ/食べるな'],
    ['v1', '見る', '見る/見ない 見ます/見ません 見た/見なかった 見て/見なくて 見られる/見られない 見られる/見られない 見させる/見させない 見させられる/見させられない 見よう/ 見れば/見なければ 見ろ/見るな'],
    ['v1-s', 'くれる', 'くれる/くれない くれます/くれません くれた/くれなかった くれて/くれなくて くれられる/くれられない くれられる/くれられない くれさせる/くれさせない くれさせられる/くれさせられない くれよう/ くれれば/くれなければ くれ/くれるな'],
    ['vk', 'くる', KURU],
    ['vs-i', 'する', 'する/しない します/しません した/しなかった して/しなくて できる/できない される/されない させる/させない させられる/させられない しよう/ すれば/しなければ しろ/するな'],
    ['vs-i', '勉強する', '勉強する/勉強しない 勉強します/勉強しません 勉強した/勉強しなかった 勉強して/勉強しなくて 勉強できる/勉強できない 勉強される/勉強されない 勉強させる/勉強させない 勉強させられる/勉強させられない 勉強しよう/ 勉強すれば/勉強しなければ 勉強しろ/勉強するな'],
  ])('%s %s', (cls, form, expected) => {
    expect(cells(cls, form)).toBe(expected);
    expect(rows(cls, form)).toEqual(VERB);
    expect(readings(cls, form)).toBe(VERB.map(() => '/').join(' '));
  });
});

describe('来る written with its kanji', () => {
  test('writes 来 for the first kana and gives each cell its reading', () => {
    expect(cells('vk', '来る', 'くる')).toBe('来る/来ない 来ます/来ません 来た/来なかった 来て/来なくて 来られる/来られない 来られる/来られない 来させる/来させない 来させられる/来させられない 来よう/ 来れば/来なければ 来い/来るな');
    expect(readings('vk', '来る', 'くる')).toBe(KURU);
  });
  test('keeps what comes before 来る, in the form and in the reading', () => {
    const te = conjugate('vk', '持って来る', 'もってくる')![3];
    expect(te).toEqual({
      row: 'te', affirmative: { text: '持って来て', reading: 'もってきて' }, negative: { text: '持って来なくて', reading: 'もってこなくて' },
    });
  });
  test('gives no table without a reading that ends in くる', () => {
    expect(conjugate('vk', '来る', null)).toBeNull();
    expect(conjugate('vk', '来る', 'きたる')).toBeNull();
  });
});

describe('verbs with rows left out', () => {
  test('する after が or を has no Potential row', () => {
    expect(rows('vs-i', '気がする')).toEqual(VERB.filter((r) => r !== 'potential'));
    expect(rows('vs-i', '買い物をする')).toEqual(VERB.filter((r) => r !== 'potential'));
    expect(cells('vs-i', '気がする')).toBe('気がする/気がしない 気がします/気がしません 気がした/気がしなかった 気がして/気がしなくて 気がされる/気がされない 気がさせる/気がさせない 気がさせられる/気がさせられない 気がしよう/ 気がすれば/気がしなければ 気がしろ/気がするな');
  });
  test('ある', () => {
    expect(rows('v5r-i', 'ある')).toEqual(SEVEN);
    expect(cells('v5r-i', 'ある')).toBe('ある/ない あります/ありません あった/なかった あって/なくて あろう/ あれば/なければ あれ/あるな');
    expect(cells('v5r-i', '気がある')).toBe('気がある/気がない 気があります/気がありません 気があった/気がなかった 気があって/気がなくて 気があろう/ 気があれば/気がなければ 気があれ/気があるな');
  });
  test('いらっしゃる and its like', () => {
    expect(rows('v5aru', 'いらっしゃる')).toEqual(SEVEN);
    expect(cells('v5aru', 'いらっしゃる')).toBe('いらっしゃる/いらっしゃらない いらっしゃいます/いらっしゃいません いらっしゃった/いらっしゃらなかった いらっしゃって/いらっしゃらなくて いらっしゃろう/ いらっしゃれば/いらっしゃらなければ いらっしゃい/いらっしゃるな');
    expect(cells('v5aru', 'くださる')).toBe('くださる/くださらない くださいます/くださいません くださった/くださらなかった くださって/くださらなくて くださろう/ くだされば/くださらなければ ください/くださるな');
  });
});

describe('adjectives', () => {
  const ADJ = ['plain', 'past', 'te', 'ba', 'adverb'];
  test.each<[FormsClass, string, string]>([
    ['adj-i', '高い', '高い/高くない 高かった/高くなかった 高くて/高くなくて 高ければ/高くなければ 高く/'],
    // An い-adjective that ends in いい by chance is regular.
    ['adj-i', 'かわいい', 'かわいい/かわいくない かわいかった/かわいくなかった かわいくて/かわいくなくて かわいければ/かわいくなければ かわいく/'],
    ['adj-ix', 'いい', 'いい/よくない よかった/よくなかった よくて/よくなくて よければ/よくなければ よく/'],
    ['adj-ix', 'かっこいい', 'かっこいい/かっこよくない かっこよかった/かっこよくなかった かっこよくて/かっこよくなくて かっこよければ/かっこよくなければ かっこよく/'],
    ['adj-ix', '心地よい', '心地よい/心地よくない 心地よかった/心地よくなかった 心地よくて/心地よくなくて 心地よければ/心地よくなければ 心地よく/'],
  ])('%s %s', (cls, form, expected) => {
    expect(cells(cls, form)).toBe(expected);
    expect(rows(cls, form)).toEqual(ADJ);
    expect(readings(cls, form)).toBe('/ / / / /');
  });
  test('良い read いい: the writing is regular and the reading changes', () => {
    expect(cells('adj-ix', '良い', 'いい')).toBe('良い/良くない 良かった/良くなかった 良くて/良くなくて 良ければ/良くなければ 良く/');
    expect(readings('adj-ix', '良い', 'いい')).toBe('いい/よくない よかった/よくなかった よくて/よくなくて よければ/よくなければ よく/');
    expect(readings('adj-ix', 'かっこ良い', 'かっこいい')).toBe('かっこいい/かっこよくない かっこよかった/かっこよくなかった かっこよくて/かっこよくなくて かっこよければ/かっこよくなければ かっこよく/');
  });
  test('良い read よい: the plain table, with no readings', () => {
    expect(cells('adj-ix', '良い', 'よい')).toBe('良い/良くない 良かった/良くなかった 良くて/良くなくて 良ければ/良くなければ 良く/');
    expect(readings('adj-ix', '良い', 'よい')).toBe('/ / / / /');
  });
  test('良い with no reading gets no table', () => expect(conjugate('adj-ix', '良い', null)).toBeNull());
  test('な-adjectives', () => {
    expect(rows('adj-na', '静か')).toEqual(['plain', 'past', 'te', 'nara', 'adverb']);
    expect(cells('adj-na', '静か')).toBe('静かだ/静かじゃない 静かだった/静かじゃなかった 静かで/静かじゃなくて 静かなら/静かじゃなければ 静かに/');
  });
});

describe('no table', () => {
  test.each<Args>([
    // The form does not end the way its class does (§6.1 rule 3).
    ['v5k', '書き'], ['v1', '食べ'], ['adj-i', '静か'], ['vs-i', '為る'], ['vk', '來る', 'くる'], ['v5u', '買'],
    // Words the rules do not fit (§6.1 rule 4).
    ['v5r', 'ござる'], ['v5r', '御座る', 'ござる'],
    ['v5r-i', '有る', 'ある'], ['v5r-i', '在る', 'ある'], ['v5r-i', 'つつある'],
    ['v5k-s', 'ゆく'], ['v5k-s', 'もってゆく'],
    ['adj-i', '食いつきがいい'], ['adj-i', '仲のいい'], ['adj-i', 'どうでもいい'], ['adj-i', 'それはいい'],
  ])('%s %s', (cls, form, reading) => expect(conjugate(cls, form, reading ?? null)).toBeNull());
});
```

- [ ] **Step 2: Run them and see them fail.** `npx vitest run src/dict/forms.test.ts` — fails: `forms.js` does not exist.

- [ ] **Step 3: The types.** Add `FormRowKey`, `RefFormCell` and `RefFormRow` to `src/dict/types.ts`.

- [ ] **Step 4: Implement `conjugate` in `src/dict/forms.ts`** from §6.2 to §6.4. What the tests do not spell out:

  - The ending each class needs: `v5b` ぶ; `v5g` ぐ; `v5k` and `v5k-s` く; `v5m` む; `v5n` ぬ; `v5r` and `v5aru` る; `v5r-i` the form is ある or ends in がある; `v5s` す; `v5t` つ; `v5u` and `v5u-s` う; `v1` and `v1-s` る; `vk` 来る or くる; `vs-i` する; `adj-i` and `adj-ix` い; `adj-na` any.
  - No table for a form ending in ござる or 御座る, whatever its class; for a `v5k-s` form ending in ゆく; for an `adj-i` form ending in がいい, のいい, もいい or はいい.
  - The five-step table of §6.3 (ending → A, I, E, O, て, た) is data, one row per ending. `v5k-s` uses って and った; `v5u-s` uses うて and うた.
  - `v5r-i` and `v5aru` leave out the Potential, Passive, Causative and Causative-passive rows. `vs-i` leaves out Potential when the form ends in がする or をする.
  - A cell's `reading` is null in every table except two: `vk` with the form ending in 来る, and `adj-ix` with the form ending in い that is neither いい nor よい in kana and with a reading ending in いい. In those two every cell has a reading. `vk` in kanji needs a reading ending in くる. `adj-ix` in kanji needs a reading ending in いい or よい; with よい it is the plain い-adjective table with no readings.
  - The Volitional and Adverb rows have `negative: null`.

- [ ] **Step 5: Run the checks.** `npm test`, `npm run typecheck`.

- [ ] **Step 6: Commit.** `git commit -m "feat(dict): the forms of a verb or adjective, by class"`

---

### Task 4: Which words get a table, and the table on the word route

**Files:**
- Modify: `src/dict/forms.ts`, `src/dict/types.ts:34-42`, `src/dict/present.ts:85-105`
- Test: `src/dict/forms.test.ts`, `src/dict/present.test.ts`, `src/dict/api.test.ts`

**Interfaces:**
- Consumes: `conjugate`, `FORMS_CLASSES`, `RefFormRow` from Task 3; `MatchResult` (`written`, `shortened`, `matched.form`, `matched.kind`, `reading`) from `src/dict/match.ts`.
- Produces:
  - In `src/dict/forms.ts`:

    ```ts
    /** What a word's forms are worked out from (design §6.1). */
    export interface FormsInput {
      /** The note's written form, before anything was taken off it. */
      noted: string;
      /** True when the entry was found by taking する, します or な off the note. */
      shortened: boolean;
      /** The dictionary form the note matched. */
      form: string;
      /** The reading of `form`: the word's own, else the entry's first that applies to it; null when there is none. */
      reading: string | null;
      /** The word-type codes of each sense the page shows, in order. */
      senses: string[][];
    }
    export function wordForms(input: FormsInput): RefFormRow[] | null
    ```
  - `RefEntry` gains `forms: RefFormRow[] | null` (null when the word gets no table).

- [ ] **Step 1: Write the failing tests.**

  In `src/dict/forms.test.ts`:

```ts
describe('wordForms', () => {
  const input = (over: Partial<FormsInput>): FormsInput =>
    ({ noted: over.form ?? '', shortened: false, form: '', reading: null, senses: [], ...over });
  const plain = (over: Partial<FormsInput>) => wordForms(input(over))?.[0].affirmative.text;

  test('a noun noted with する or します is a する-verb', () => {
    const suru = wordForms(input({ noted: '勉強する', shortened: true, form: '勉強', reading: 'べんきょう', senses: [['n', 'vs', 'vt']] }));
    expect(suru).toEqual(conjugate('vs-i', '勉強する', null));
    expect(wordForms(input({ noted: '勉強します', shortened: true, form: '勉強', senses: [['n', 'vs', 'vt']] }))).toEqual(suru);
  });
  test('the same noun noted without する gets no table', () =>
    expect(wordForms(input({ form: '勉強', senses: [['n', 'vs', 'vt']] }))).toBeNull());
  test('a な-adjective noted with な is conjugated without it', () =>
    expect(plain({ noted: '静かな', shortened: true, form: '静か', senses: [['adj-na']] })).toBe('静かだ'));
  test('the class is the first supported code of the first sense shown', () => {
    expect(plain({ form: '上手', senses: [['adj-na', 'n']] })).toBe('上手だ');
    expect(plain({ form: '元気', senses: [['n', 'adj-na'], ['n']] })).toBe('元気だ');
    expect(wordForms(input({ form: '気付く', senses: [['v5k', 'vi']] }))).toEqual(conjugate('v5k', '気付く', null));
  });
  test('a class met only in a later sense does not count', () =>
    expect(wordForms(input({ form: 'まだ', senses: [['adv'], ['adv'], ['adv'], ['adv'], ['adj-na']] }))).toBeNull());
  test('a word with vs-c among its senses gets no table, whatever its class', () => {
    expect(wordForms(input({ form: '愛す', senses: [['v5s', 'vs-c', 'vt']] }))).toBeNull();
    expect(wordForms(input({ form: '達す', senses: [['v5s'], ['vs-c']] }))).toBeNull();
  });
  test.each([['vs-s', '愛する'], ['vz', '信ずる'], ['v5uru', '得る'], ['v4r', '有る'], ['n', '紙'], ['adv', 'ゆっくり']])(
    'no table for %s', (code, form) => expect(wordForms(input({ form, senses: [[code]] }))).toBeNull());
  test('no table when there is no sense or the form does not fit the class', () => {
    expect(wordForms(input({ form: '書く', senses: [] }))).toBeNull();
    expect(wordForms(input({ form: '書き', senses: [['v5k']] }))).toBeNull();
  });
  test('the reading is passed on where a table needs one', () => {
    expect(wordForms(input({ form: '来る', reading: 'くる', senses: [['vk', 'vi']] }))![1].affirmative).toEqual({ text: '来ます', reading: 'きます' });
    expect(wordForms(input({ form: '来る', reading: null, senses: [['vk', 'vi']] }))).toBeNull();
  });
});
```

  In `src/dict/present.test.ts`, a new `describe('the forms')`:

```ts
const form = (text: string) => ({ text, info: [], pri: [] });
const sense = (pos: string[]): DictSense =>
  ({ pos, stagk: [], stagr: [], gloss: [{ text: 'x' }], field: [], misc: [], dial: [], info: [], xref: [], ant: [], lsource: [] });
/** A match on an entry made by hand, for classes the fixture has no word of. */
function matched(entry: DictEntry, noted: string, reading: string | null): MatchResult {
  const candidate = { entry, form: noted, kind: 'k' as const, common: true };
  return { outcome: 'auto', entry, matched: candidate, candidates: [candidate], shortened: false, written: noted, form: noted, reading };
}
const KURU: DictEntry = {
  seq: 1, kanji: [form('来る')],
  readings: [{ ...form('きたる'), restr: ['来たる'], noKanji: false }, { ...form('くる'), restr: [], noKanji: false }],
  senses: [sense(['vk', 'vi'])],
};

test('a verb, an adjective and a noun noted with する get their table', () => {
  expect(p('気付く', 'きづく', 'to notice')!.forms![3]).toEqual({
    row: 'te', affirmative: { text: '気付いて', reading: null }, negative: { text: '気付かなくて', reading: null },
  });
  expect(p('閉める', 'しめる', 'to close')!.forms).toHaveLength(11);
  expect(p('上手', 'じょうず', 'good at')!.forms!.map((r) => r.affirmative.text)).toEqual(['上手だ', '上手だった', '上手で', '上手なら', '上手に']);
  expect(p('勉強する', 'べんきょうする', 'to study')!.forms![0].affirmative.text).toBe('勉強する');
  expect(p('静かな', null, 'quiet')!.forms![0].affirmative.text).toBe('静かだ');
});
test('a noun gets none', () => {
  expect(p('引き出し', 'ひきだし', 'drawer')!.forms).toBeNull();
  expect(p('勉強', 'べんきょう', 'study')!.forms).toBeNull();
});
test('the class comes from the first sense the page shows, not the first of the entry', () => {
  // Read かみて, 上手 shows only its noun sense; read じょうず or with no reading, the な-adjective one comes first.
  expect(p('上手', 'かみて', 'stage')!.forms).toBeNull();
  expect(p('上手', null, 'good at')!.forms).toHaveLength(5);
});
test('the reading a table needs is the own one, else the first of the entry that applies to the form', () => {
  expect(entryPayload(ref, matched(KURU, '来る', 'くる'), false)!.forms![0].affirmative).toEqual({ text: '来る', reading: 'くる' });
  // きたる is kept for another written form, so the first that applies is くる.
  expect(entryPayload(ref, matched(KURU, '来る', null), false)!.forms![2].affirmative).toEqual({ text: '来た', reading: 'きた' });
  const unread = { ...KURU, readings: [KURU.readings[0]] };
  expect(entryPayload(ref, matched(unread, '来る', null), false)!.forms).toBeNull();
});
```

  (`import type { MatchResult } from './match.js'` joins the imports.)

  In `src/dict/api.test.ts`:

```ts
test('GET /api/word sends the forms of a verb and none for a noun or a word waiting for a choice', async () => {
  const study = (await get('勉強する'))!.dictionary!;
  expect(study.forms).toHaveLength(11);
  expect(study.forms![0]).toEqual({
    row: 'plain', affirmative: { text: '勉強する', reading: null }, negative: { text: '勉強しない', reading: null },
  });
  expect((await get('引き出し'))!.dictionary!.forms).toBeNull();
  expect((await get('辛い'))!.dictionary).toBeNull();
});
```

  Existing assertions that compare a whole entry gain `forms`.

- [ ] **Step 2: Run them and see them fail.** `npx vitest run src/dict/forms.test.ts src/dict/present.test.ts src/dict/api.test.ts`.

- [ ] **Step 3: Implement `wordForms`.** In this order: no senses, no table. A note that was shortened and ends in する or します: `conjugate('vs-i', form + 'する', null)` (see "Rulings made while executing" at the end for the one exception). Any sense with `vs-c`: no table. Otherwise the class is the first code of `senses[0]` that is in `FORMS_CLASSES`; none, no table; else `conjugate(class, form, reading)`.

- [ ] **Step 4: Wire it into `entryPayload`.** `forms: wordForms({ noted: m.written, shortened: m.shortened, form: m.matched.form, reading, senses: senses.map((s) => s.pos) })`, where `senses` are the senses the entry sends and `reading` is null for a word matched through a reading and otherwise the own reading or, when the note has none, the text of the entry's first reading that applies to the written form. Add `forms` to `RefEntry`.

- [ ] **Step 5: Run the checks.** `npm test`, `npm run typecheck`.

- [ ] **Step 6: Commit.** `git commit -m "feat(dict): a forms table on the word route for verbs and adjectives"`

---

### Task 5: The Forms section

**Files:**
- Create: `web/src/ui/FormsSection.tsx`
- Modify: `web/src/types.ts:43-50`, `web/src/lib/dictLabels.ts`, `web/src/ui/WordDetail.tsx`, `web/src/ui/ui.css`
- Test: `web/src/lib/dictLabels.test.ts`
- Modify: `README.md`, `docs/superpowers/manual-checklist.md`

**Interfaces:**
- Consumes: `RefFormRow`, `RefFormCell`, `FormRowKey` and `RefEntry.forms` as Tasks 3 and 4 define them; `pageGroups` and `--cols` from Task 1; `JapaneseRuns` from `web/src/ui/Ruby.tsx`.
- Produces:
  - `web/src/types.ts` repeats `FormRowKey`, `RefFormCell`, `RefFormRow` and `RefEntry.forms`.
  - `web/src/lib/dictLabels.ts`: `export const FORM_ROW_LABELS: Record<FormRowKey, string>`, `export const FORM_COLUMN_LABELS = { affirmative: 'Affirmative', negative: 'Negative' }`; both are added to `ALL_LABELS`.
  - `export function FormsSection({ forms }: { forms: RefFormRow[] }): JSX.Element`

- [ ] **Step 1: Write the failing test** in `web/src/lib/dictLabels.test.ts`.

```ts
test('names the rows and columns of the forms table', () => {
  expect(FORM_ROW_LABELS).toEqual({
    plain: 'Plain', polite: 'Polite', past: 'Past', te: 'て-form', potential: 'Potential', passive: 'Passive',
    causative: 'Causative', 'causative-passive': 'Causative-passive', volitional: 'Volitional', ba: 'ば-form',
    nara: 'なら', imperative: 'Imperative', adverb: 'Adverb',
  });
  expect(FORM_COLUMN_LABELS).toEqual({ affirmative: 'Affirmative', negative: 'Negative' });
  expect(ALL_LABELS).toEqual(expect.arrayContaining([...Object.values(FORM_ROW_LABELS), ...Object.values(FORM_COLUMN_LABELS)]));
});
```

  The file's existing test that no label holds a word of `ROMAJI_DENY` then covers the new labels.

- [ ] **Step 2: Run it and see it fail.** `npx vitest run web/src/lib/dictLabels.test.ts`.

- [ ] **Step 3: Types and labels.** Repeat the three types and `forms: RefFormRow[] | null` in `web/src/types.ts`. Add the two label constants to `dictLabels.ts` and to `ALL_LABELS`.

- [ ] **Step 4: `FormsSection.tsx`.** A `section.wd-sec` with an `h2` reading "Forms" (no count, no credit) and a `table.fm-table`:

  - `thead`: one row with an empty `td`, then `th scope="col"` "Affirmative" and `th scope="col"` "Negative".
  - `tbody`: one `tr` per row: `th scope="row"` with the label through `JapaneseRuns` (so て, ば and なら are in `lang="ja"`); a `td` for the affirmative; a `td` for the negative, which is an empty `td` when the row has none (no dash, no text).
  - A cell: `span lang="ja"` with the text and, when the cell has a reading, `span.fm-reading lang="ja"` with the reading after it.
  - The short table (§6.5): `FORMS_SHOWN = 5`, `FORMS_WHOLE = 7`. A table of more than seven rows is short: its rows from the sixth on get the class `fm-extra`, and under the table a `button.wd-more.fm-more` reads `Show all N`, N being the number of rows. Pressing it sets state that adds `fm-all` to the table and removes the button. Every row is always rendered; CSS decides what shows, so the table follows the pane's width with no script. A table of seven rows or fewer has no `fm-extra` and no button.

- [ ] **Step 5: The style in `ui.css`,** after the kanji rules.

  - `.fm-table`: full width of its column, collapsed borders, `table-layout: auto`. Row headings: 12 px, weight 400, `--muted`, left-aligned, no wrap. Column headings: 12 px, weight 400, `--muted`, left-aligned. Cells: the Japanese text size and font of the page's other Japanese text, `--ink`; `.fm-reading` smaller, `--ink2`, with a small gap before it. A hairline of `--line2` between rows. Cells may wrap: nothing in the table has `white-space: nowrap` except the row headings.
  - `.fm-table:not(.fm-all) .fm-extra { display: none; }`
  - Later in the file, so that it wins at equal weight:

    ```css
    /* Three columns: the whole table, and no button (design §6.5). */
    @container style(--cols: 3) {
      .fm-table:not(.fm-all) .fm-extra { display: table-row; }
      .fm-more { display: none; }
    }
    ```

- [ ] **Step 6: `WordDetail.tsx`.** `pageGroups` is given `forms: Boolean(data.reference?.dictionary?.forms)`, and the `forms` section renders `<FormsSection forms={…} />`. The Forms section therefore comes right after Dictionary in the page: in the first group when the page has kanji, alone in the second when it has none.

- [ ] **Step 7: Run the checks,** then **(controller) the window check.** `npm test`, `npm run typecheck`, `npm run build`. In the window, with invented notes holding 食べる, 書く, 来る, くる, する, 勉強する, a four-kanji noun noted with する, いい, 良い, 高い, 静かな, a noun, an adverb and a word waiting for a choice: each table's cells are the ones Task 3's tests list; the noun, the adverb and the waiting word have no Forms section; 来る and an いい-adjective written with kanji (格好良い) show a reading beside each cell and the others none (良い itself matches the よい entry and gets the plain table, design §6.4). At window 960 (content 338 px) the table of the four-kanji する-verb stays inside its column, its long cells wrapping, and the pane has no sideways scroll bar. In one and two columns a verb shows five rows and "Show all 11"; pressing it shows eleven and the button goes; in three columns all eleven show with no button, also after dragging the window from two columns to three; ある-type and adjective tables always show whole. A page with kanji has Forms under Dictionary in the first column; a kana verb has Forms alone in the second. VoiceOver reads a cell with its row and column heading. Every Japanese string is inside `lang="ja"`. Light and Dark, Small and Large.

- [ ] **Step 8: Words for the owner.** In `README.md`, after the sentence added in Task 2:

  > A verb or adjective that has a dictionary entry also gets a **Forms** table of its conjugations, worked out by rule from the entry's word type. A few verbs have a row that is well formed but that people do not say.

  In the checklist section added in Task 1:

  > - [ ] Open a verb, an い-adjective, a な-adjective and a noun you noted with する. Each has a Forms table and its forms are right. A noun, an adverb and a word waiting for a dictionary choice have none.
  > - [ ] In one or two columns a verb's table shows five rows and "Show all 11". In three columns it shows whole, with no button.
  > - [ ] With VoiceOver on, move through a Forms table. Each cell is read with its row and column heading.

- [ ] **Step 9: Commit.** `git commit -m "feat(ui): a forms table on the word page"`

---

## Controller checks after the last task

These use a scratch copy of the owner's index and report numbers only. Nothing from them is written into the repository.

- **Forms on the owner's words (§9).** For every vocabulary word, the payload the word route would send: how many have a table (1,368 expected; a different number is reported with the count by class, not adjusted to fit); every cell's text and reading hold only kana, kanji and the long-vowel mark; every Plain affirmative cell equals the dictionary form the note matched (with する added for a noun noted with する or します).
- **The 10 ms limit (§5).** As in Task 2, step 8, on the finished branch.
- **The whole window check of §9,** once more on the finished branch: window widths 960, 1280, 1512 with the sidebar showing and hidden, 1728 and 2560; Light and Dark; a verb with kanji, a kana verb, a noun with kanji, a kana noun, a word waiting for a choice, a word with no dictionary details, a word with many lessons, a grammar note with a chart, a guide article, Settings. Then again at Small and Large.
- **Contrast.** Each new piece of text is listed with its colour token and background token, and each pair is one of `PAIRS` in `web/src/lib/theme.test.ts`.

## Rulings made while executing

Made by the controller on 2026-12-31; the design carries them in §6.1 and lists them in §12.

- **Task 3, `conjugate`:** it also returns `null` for a `v5k` form ending in 行く, 往く, 逝く, 征く, いく or ゆく; for a `v5u-s` form unless it ends in 問う, 訪う, 請う, 乞う or 恋う (a `v5u-s` form in kana gets none); and for a `v5u` form ending in たもう. Found by the task review and by a check of every entry of the dictionary file.
- **Task 4, `wordForms`:** `FormsInput` has one more field, `suruEntries: string[][]` (the word-type codes of each dictionary entry spelled `<form>する`, all its senses together). In the shortened する/します rule, any such entry that includes `vs-s` or `vs-c`, or lacks `vs-i`, means no table. `entryPayload` fills the field, looking entries up only for a shortened note ending in する or します.
- **Controller checks:** the table count on the scratch copy is 1,365, not 1,368 (rules 3 and 4 of §6.1 withhold three words that a count by class alone includes). 18 cells hold 々, part of the dictionary form.
- **Final review, one fix wave (commit after 614c06c):**
  - `.kj-word-reading` may shrink with an ellipsis; the word is never cut unless wider than the row; the meaning takes what is left.
  - `FormsInput` has `mayBePolite: boolean`: a shortened note ending in します gets no table when the dictionary has a `v5s` entry spelled `<form>す` and either the form has no kanji or a reading of the matched entry equals that verb's reading with す replaced by し. `entryPayload` fills it.
  - `wordForms`: the class is the only supported code of the first sense shown; two different supported codes, no table.
  - `conjugate`: for `vk` written with 来 and `adj-ix` written with kanji, the kana written before 来る (or before the last kanji) must be the end of the reading's stem, else `null`.
