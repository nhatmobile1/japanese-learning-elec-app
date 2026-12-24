# Mac Window Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the app's window as a three-pane Mac reference app (sidebar, list, detail) with typeset content, five themes in light and dark, and a Settings panel, losing no existing capability.

**Architecture:** All decisions that can be tested live in pure modules under `web/src/lib/` (content cleaning, furigana, view models, navigation history, theme derivation, preferences). The new UI is built beside the old one in `web/src/ui/`, reachable at `?ui=next`, and replaces it in a final cutover task, so the app works at every commit. Server and shell get small additive changes first.

**Tech Stack:** TypeScript, React 19, Vite 8, Hono 4, `node:sqlite`, Electron 43, vitest 4. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-24-mac-window-redesign-design.md` — read it before any task. The clickable prototype it names (`.superpowers/brainstorm/35150-1798127534/content/window-v7.html`) is the visual reference: port its CSS rules and markup structure wherever this plan gives no number.

## Global Constraints

- Work on branch `feat/mac-window` (create it from `main` before Task 1). Never commit anything under `.superpowers/` or `.playwright-mcp/`.
- No new runtime or dev dependencies. Task 15 removes `@fontsource/noto-sans-jp`.
- No SQLite schema change. The vault is read-only.
- Fonts: only faces macOS ships, with the stacks in spec §8.
- The seven base values of each palette × appearance are copied verbatim from `web/src/styles.css` and never change; derived colours may be tuned.
- Every text/background pair reaches 4.5:1 in all ten palette × appearance combinations (enforced by the Task 8 test).
- No text-character icons (⚙ ☾ ✕ ←); icons are inline SVG. No hover style that resembles selection.
- Every Japanese string is rendered with `lang="ja"`; the page stays `lang="en"`.
- Keep every existing IME guard: handlers return early when `e.isComposing || e.keyCode === 229` (React: `e.nativeEvent.isComposing`).
- After every task: `npm test` passes (148 existing tests plus the new ones) and `npm run typecheck` is clean.
- Browser checks use `npm run dev` then `http://localhost:5173/?ui=next` (until Task 15, then `/`). The packaged app, if running, holds port 3456 with an old server: quit it first.
- Window minimum is 960×560. Pane widths: sidebar 198px, list 344px, toolbar 52px, detail content max 720px with 40px side padding.

## Review Focus

1. A mention or occurrence whose `source_ref` is a textbook chapter, not a date (e.g. `Quartet I L4`): the date column must show a chapter tag, never "Invalid Date". → test in Task 3.
2. Terms containing `/ ? # % ・` or spaces (`match/game`, `食べる・食べさせる`): Jisho and Obsidian URLs must be correctly encoded, and row DOM ids must not be built from the term. → tests in Task 4; id rule in Task 11.
3. Stored settings that are stale or junk (`palette=momiji`, legacy `theme=dark`, `textSize=huge`): the app must fall back to defaults and migrate the legacy key, not crash or render unstyled. → test in Task 8.
4. Saved window bounds that are off-screen (monitor unplugged) or below the minimum: the window must open visible at a legal size. → test in Task 7.
5. Fast arrow-key movement: a slow detail response for an earlier row must not overwrite the detail of the row now selected. → test in Task 10.

---

## File Structure

```
src/lib/textbook.ts            NEW  textbookOf / chapterOf for source refs
src/app.ts                     MOD  status additions; browse kind=all + textbook; search textbook
src/search.ts                  MOD  optional textbook filter
src/server.ts                  MOD  pass vaultPath to createApp
electron/external.ts           NEW  URL allowlist
electron/bounds.ts             NEW  window bounds load/save/sanitize
electron/main.ts, preload.ts   MOD  window options, IPC
electron/menu.ts               MOD  (Task 15) new menus
vitest.config.ts               MOD  include electron tests
web/src/lib/content.ts         NEW  gloss, source labels, line split, dates
web/src/lib/furigana.ts        MOD  word-level readings
web/src/lib/viewModel.ts       NEW  rows, groups, occurrence refs, lesson folding
web/src/lib/nav.ts             NEW  Location, history reducer
web/src/lib/request.ts         NEW  location → API request, external URLs
web/src/lib/latest.ts          NEW  latest-wins guard for async results
web/src/lib/theme.ts           NEW  palettes, derived tokens, contrast
web/src/lib/prefs.ts           NEW  stored preferences
web/src/lib/grammarBlocks.ts   NEW  article block filtering
web/src/types.ts, api.ts       MOD  Status type, Entry.file, new params
web/src/ui/                    NEW  AppWindow, appearance, useLibrary, Sidebar, Toolbar,
                                    ListPane, WordDetail, Occurrence, Ruby, GrammarArticle,
                                    SettingsPanel, Icons, ui.css
web/src/main.tsx, index.html   MOD  ?ui=next switch (Task 9), cutover (Task 15)
web/src/{App,AppHeader,ThemeToggle,GrammarBrowse,GrammarDetail,SentenceTimeline,
         WordDetail,SettingsPanel}.tsx, settings.ts, styles.css   DELETED in Task 15
```

---

### Task 1: Content helpers

**Files:**
- Create: `web/src/lib/content.ts`
- Test: `web/src/lib/content.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface CleanGloss { text: string; pos: string | null }
  export function cleanGloss(gloss: string | null | undefined): CleanGloss
  export function sourceLabel(sourceRef: string): string
  export function textbookTags(sources: { sourceType: string; sourceRef: string }[]): string[]
  export function splitLine(raw: string): { ja: string; en: string }
  export function isIsoDate(s: string): boolean          // YYYY-MM-DD
  export function formatDate(iso: string): string        // 'Dec 14, 2026'
  export function formatMonth(iso: string): string       // accepts YYYY-MM or YYYY-MM-DD → 'May 2024'
  ```

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, test } from 'vitest';
import { cleanGloss, formatDate, formatMonth, isIsoDate, sourceLabel, splitLine, textbookTags } from './content';

describe('cleanGloss', () => {
  test.each([
    ['(my) mother n. ◎', '(my) mother', 'noun'],
    ['to eat *ru-v.* ◎', 'to eat', 'ru-verb'],
    ['to go u-v.', 'to go', 'u-verb'],
    ['to do irr-v.', 'to do', 'irregular verb'],
    ['to open vt.', 'to open', 'transitive verb'],
    ['big い-adj.', 'big', 'い-adjective'],
    ['quiet な-adj.', 'quiet', 'な-adjective'],
    ['quiet na-adj.', 'quiet', 'な-adjective'],
    ['Thank you. exp. ◎', 'Thank you.', 'expression'],
    ['interval; moment', 'interval; moment', null],
    ['approx. 10 min.', 'approx. 10 min.', null],
  ])('%s', (input, text, pos) => expect(cleanGloss(input)).toEqual({ text, pos }));
  test('null and empty', () => {
    expect(cleanGloss(null)).toEqual({ text: '', pos: null });
    expect(cleanGloss('  ')).toEqual({ text: '', pos: null });
  });
  test('first code wins as the label, all codes are stripped', () =>
    expect(cleanGloss('study n. irr-v.')).toEqual({ text: 'study', pos: 'noun' }));
});

describe('source labels', () => {
  test.each([
    ['Genki L07', 'Genki 7'], ['Genki L7', 'Genki 7'], ['Quartet I L10', 'Quartet I 10'],
    ['Genki G', 'Genki Greetings'], ['2024-05-06', '2024-05-06'],
  ])('%s → %s', (ref, label) => expect(sourceLabel(ref)).toBe(label));
  test('textbookTags drops lessons and de-duplicates by label, keeping order', () =>
    expect(textbookTags([
      { sourceType: 'genki', sourceRef: 'Genki L07' }, { sourceType: 'lesson', sourceRef: '2024-05-06' },
      { sourceType: 'genki', sourceRef: 'Genki L7' }, { sourceType: 'quartet', sourceRef: 'Quartet I L4' },
    ])).toEqual(['Genki 7', 'Quartet I 4']));
});

describe('splitLine', () => {
  test.each([
    ['上司（じょうし）- boss', '上司（じょうし）', 'boss'],
    ['お母さん（おかあさん） - mother *n.*', 'お母さん（おかあさん）', 'mother'],
    ['バイト - part-time job', 'バイト', 'part-time job'],
    ['還付（かんぷ）をもらいました', '還付（かんぷ）をもらいました', ''],
    ['スーパー（すーぱー）— supermarket', 'スーパー（すーぱー）', 'supermarket'],
  ])('%s', (raw, ja, en) => expect(splitLine(raw)).toEqual({ ja, en }));
});

describe('dates', () => {
  test('formatDate', () => expect(formatDate('2026-12-14')).toBe('Dec 14, 2026'));
  test('formatMonth', () => { expect(formatMonth('2024-05-09')).toBe('May 2024'); expect(formatMonth('2024-05')).toBe('May 2024'); });
  test('isIsoDate', () => { expect(isIsoDate('2026-12-14')).toBe(true); expect(isIsoDate('Quartet I L4')).toBe(false); });
});
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/content.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement `web/src/lib/content.ts`**

Decisions the tests do not fix:
- POS codes are matched only as whole whitespace-delimited tokens ending in a period, optionally wrapped in `*`. Code → label map: `n` noun, `v` verb, `u-v` u-verb, `ru-v` ru-verb, `irr-v` irregular verb, `vt` transitive verb, `adv` adverb, `adj` adjective, `i-adj`/`い-adj` い-adjective, `na-adj`/`な-adj` な-adjective, `exp` expression, `suf` suffix, `pre`/`pref` prefix, `part` particle, `pron` pronoun, `conj` conjunction, `int` interjection, `num` number, `ctr` counter.
- After stripping codes, remove `◎ ○ ● ★ ☆` and any remaining `*`, then collapse whitespace.
- `splitLine` splits at the first `-`, `–` or `—` that is followed by whitespace (preceding whitespace optional); the long-vowel mark `ー` is not a dash. `en` goes through `cleanGloss(...).text`.
- `sourceLabel`: last space-separated token `L0*(\d+)` → the number; `G` → `Greetings`; anything else unchanged.
- Dates are formatted from the string's parts (no `new Date(iso)`, which shifts by timezone), English short month names.

- [ ] **Step 4: Run** `npx vitest run web/src/lib/content.test.ts` — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/content.ts web/src/lib/content.test.ts
git commit -m "feat(ui): content helpers for glosses, source labels, lines and dates"
```

---

### Task 2: Furigana for word-level readings

**Files:**
- Modify: `web/src/lib/furigana.ts`
- Test: `web/src/lib/furigana.test.ts` (append; existing tests must stay green unchanged)

**Interfaces:**
- Produces: `parseFurigana(text: string): RubySegment[]` — same signature; `RubySegment` unchanged (`{ base: string; ruby?: string }`).

- [ ] **Step 1: Append the failing tests**

```ts
describe('parseFurigana — word-level readings', () => {
  test('okurigana on both sides: ruby only over the kanji', () =>
    expect(parseFurigana('お母さん（おかあさん）')).toEqual([{ base: 'お' }, { base: '母', ruby: 'かあ' }, { base: 'さん' }]));
  test('kana between kanji', () =>
    expect(parseFurigana('食べ物（たべもの）')).toEqual([{ base: '食', ruby: 'た' }, { base: 'べ' }, { base: '物', ruby: 'もの' }]));
  test('reading covers only the last word of a longer run', () =>
    expect(parseFurigana('今の上司（じょうし）は')).toEqual([{ base: '今の' }, { base: '上司', ruby: 'じょうし' }, { base: 'は' }]));
  test('a particle that also occurs in the reading does not widen the match', () =>
    expect(parseFurigana('私の物（もの）')).toEqual([{ base: '私の' }, { base: '物', ruby: 'もの' }]));
  test('longest matching suffix wins', () =>
    expect(parseFurigana('その食べ物（たべもの）')).toEqual([{ base: 'その' }, { base: '食', ruby: 'た' }, { base: 'べ' }, { base: '物', ruby: 'もの' }]));
  test('punctuation ends the run', () =>
    expect(parseFurigana('あるので、出（で）られない')).toEqual([{ base: 'あるので、' }, { base: '出', ruby: 'で' }, { base: 'られない' }]));
  test('digits count as kanji', () =>
    expect(parseFurigana('3日（みっか）まで')).toEqual([{ base: '3日', ruby: 'みっか' }, { base: 'まで' }]));
  test('kana-only run and non-kana parentheses are left alone', () => {
    expect(parseFurigana('ありがとう（ありがとう）')).toEqual([{ base: 'ありがとう（ありがとう）' }]);
    expect(parseFurigana('ネコ (cat)（English）')).toEqual([{ base: 'ネコ (cat)（English）' }]);
  });
});
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/furigana.test.ts` — Expected: the new block FAILS, the old tests pass.

- [ ] **Step 3: Rewrite the matcher in `web/src/lib/furigana.ts`**

Algorithm (the tests do not determine it on their own):
1. Find each `（reading）` whose content is kana only (keep the existing `KANA_ONLY_RE` test). Take the maximal run `R` of kana, kanji (`㐀-䶿一-鿿々〆ヶ`) and ASCII/full-width digits immediately before it; anything else (spaces, punctuation, `）`) ends the run.
2. For each suffix `S` of `R` that contains at least one kanji or digit, longest first: build a pattern where every maximal kanji/digit run becomes a lazy capture `(.+?)` and every kana run is a literal, compared after folding katakana to hiragana. If the pattern matches the whole reading, emit `S` as alternating segments (kana runs plain, each kanji run with its captured reading) preceded by the unused prefix of `R` as plain text, and stop.
3. If no suffix matches, leave the text unchanged, parentheses included.
4. Adjacent plain segments are merged.

- [ ] **Step 4: Run** `npx vitest run web/src/lib/furigana.test.ts` — Expected: PASS (all).

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/furigana.ts web/src/lib/furigana.test.ts
git commit -m "feat(ui): furigana for mixed kana-kanji words"
```

---

### Task 3: View models for rows, groups and occurrences

**Files:**
- Create: `web/src/lib/viewModel.ts`
- Modify: `web/src/types.ts` (add `file: string; line: number; norm_term: string | null` to `Entry`; the server already returns them)
- Test: `web/src/lib/viewModel.test.ts`

**Interfaces:**
- Consumes: Task 1 `cleanGloss`, `textbookTags`, `sourceLabel`, `splitLine`, `isIsoDate`, `formatDate`, `formatMonth`.
- Produces:
  ```ts
  export interface WordRef { normTerm: string | null; term: string; reading: string | null; gloss: string | null; kind: string; sources: { sourceType: string; sourceRef: string }[]; lessonCount: number }
  export type OpenItem = { type: 'word'; word: WordRef } | { type: 'grammar-point'; slug: string };
  export function openKey(o: OpenItem): string            // 'w:' + (normTerm ?? term) | 'g:' + slug
  export interface ListRow { key: string; open: OpenItem; term: string; reading: string | null; gloss: string; tag: string | null; meta: string | null; level: string | null; lesson: boolean; long: boolean }
  export interface ListGroup { title: string | null; rows: ListRow[] }
  export function wordRow(r: SearchResultWord): ListRow
  export function sentenceRow(e: Entry): ListRow
  export function grammarRow(p: GrammarPointSummary): ListRow
  export function groupSearch(results: SearchResultWord[]): ListGroup[]
  export function groupByChapter(results: SearchResultWord[], textbook: string | null): ListGroup[]
  export function groupByMonth(entries: Entry[]): ListGroup[]
  export type OccurrenceRef = { kind: 'date'; text: string } | { kind: 'tag'; text: string; section: string | null };
  export function occurrenceRef(e: Pick<Entry, 'source_type' | 'source_ref' | 'section'>): OccurrenceRef
  export function foldLessons(term: string, lessons: Entry[]): { folded: boolean; dates: string[]; notes: Entry[] }
  export function distinctTextbook(occurrences: Entry[]): Entry[]
  export function markParts(text: string, term: string): { text: string; hit: boolean }[]
  export function sourceFile(occurrences: Entry[]): string | null
  ```

- [ ] **Step 1: Write the failing tests** (build inputs with small local factory functions `word(partial)` and `entry(partial)`)

```ts
test('wordRow: cleaned gloss, first tag with +N, lessons meta', () => {
  const r = wordRow(word({ term: '母', normTerm: '母', reading: 'はは', gloss: '(my) mother n. ◎', lessonCount: 3,
    sources: [{ sourceType: 'genki', sourceRef: 'Genki L07' }, { sourceType: 'genki', sourceRef: 'Genki L7' }, { sourceType: 'quartet', sourceRef: 'Quartet I L4' }] }));
  expect(r).toMatchObject({ gloss: '(my) mother', tag: 'Genki 7 +1', meta: '3 lessons', long: false });
});
test('wordRow: a single lesson shows its month; reading equal to term is dropped; >9 chars is long', () => {
  expect(wordRow(word({ lessonCount: 1, sources: [{ sourceType: 'lesson', sourceRef: '2024-05-06' }] })).meta).toBe('May 2024');
  expect(wordRow(word({ term: 'そう', reading: 'そう' })).reading).toBeNull();
  expect(wordRow(word({ term: '困ったときはお母さんに行きます' })).long).toBe(true);
});
test('wordRow for a grammar-point result opens the guide article', () =>
  expect(wordRow(word({ kind: 'grammar-point', slug: 'te-form', term: 'て Form' })).open).toEqual({ type: 'grammar-point', slug: 'te-form' }));
test('grammarRow', () =>
  expect(grammarRow({ slug: 'te-form', title: 'て Form', description: 'Links actions', categories: ['Verb Form'], source: 'lessons', jlptLevel: 'N5' }))
    .toMatchObject({ key: 'g:te-form', open: { type: 'grammar-point', slug: 'te-form' }, term: 'て Form', gloss: 'Links actions', level: 'N5', lesson: true }));
test('sentenceRow falls back to the raw line when term and gloss are missing', () =>
  expect(sentenceRow(entry({ id: 9, term: null, gloss: null, raw: '母（はは）は強（つよ）い - my mom is strong', source_ref: '2026-12-14', norm_term: '母は強い' })))
    .toMatchObject({ key: 'e9', term: '母（はは）は強（つよ）い', gloss: 'my mom is strong', meta: 'Dec 14, 2026', open: { type: 'word', word: { normTerm: '母は強い' } } }));
test('groupSearch orders Words, Grammar guide, Sentences and omits empty groups', () => {
  const g = groupSearch([word({ kind: 'sentence', term: 'S' }), word({ kind: 'vocab', term: 'V' }), word({ kind: 'grammar', term: 'G' })]);
  expect(g.map((x) => [x.title, x.rows.map((r) => r.term)])).toEqual([['Words', ['V', 'G']], ['Sentences', ['S']]]);
});
test('groupByChapter inside a textbook uses that textbook’s lowest chapter', () => {
  const both = word({ term: 'X', sources: [{ sourceType: 'quartet', sourceRef: 'Quartet I L1' }, { sourceType: 'genki', sourceRef: 'Genki L03' }] });
  const greet = word({ term: 'Y', sources: [{ sourceType: 'genki', sourceRef: 'Genki G' }] });
  expect(groupByChapter([greet, both], 'Genki').map((g) => g.title)).toEqual(['Greetings', 'Lesson 3']);
  expect(groupByChapter([both], 'Quartet I').map((g) => g.title)).toEqual(['Lesson 1']);
});
test('groupByChapter without a textbook groups consecutive rows by first tag', () =>
  expect(groupByChapter([word({ sources: [{ sourceType: 'genki', sourceRef: 'Genki L1' }] }), word({ sources: [] })], null).map((g) => g.title))
    .toEqual(['Genki 1', 'Not in a textbook']));
test('groupByMonth', () =>
  expect(groupByMonth([entry({ source_ref: '2026-12-14' }), entry({ source_ref: '2026-12-01' }), entry({ source_ref: '2026-11-30' })]).map((g) => [g.title, g.rows.length]))
    .toEqual([['December 2026', 2], ['November 2026', 1]]));
test('sentence rows are keyed by entry id', () =>
  expect(groupByMonth([entry({ id: 7, source_ref: '2026-12-14', norm_term: 'same' }), entry({ id: 8, source_ref: '2026-12-14', norm_term: 'same' })])[0].rows.map((r) => r.key))
    .toEqual(['e7', 'e8']));
test('occurrenceRef: lesson dates format, textbook refs become tags (Review Focus 1)', () => {
  expect(occurrenceRef({ source_type: 'lesson', source_ref: '2026-12-14', section: null })).toEqual({ kind: 'date', text: 'Dec 14, 2026' });
  expect(occurrenceRef({ source_type: 'quartet', source_ref: 'Quartet I L4', section: '読み 1 (読1)' })).toEqual({ kind: 'tag', text: 'Quartet I 4', section: '読み 1' });
  expect(occurrenceRef({ source_type: 'lesson', source_ref: 'not-a-date', section: null })).toEqual({ kind: 'tag', text: 'not-a-date', section: null });
});
test('foldLessons collapses more than two plain lines into dates', () => {
  const plain = (d: string) => entry({ raw: '上司（じょうし）- boss', source_ref: d, children: [], parent: null });
  const rich = entry({ raw: '上司（じょうし）- boss', source_ref: '2025-01-01', children: [entry({})], parent: null });
  expect(foldLessons('上司', [plain('2026-12-14'), plain('2026-10-26'), plain('2026-01-29'), rich]))
    .toEqual({ folded: true, dates: ['2026-12-14', '2026-10-26', '2026-01-29'], notes: [rich] });
  expect(foldLessons('上司', [plain('2026-12-14'), plain('2026-10-26')]).folded).toBe(false);
});
test('distinctTextbook keeps the first occurrence per label', () =>
  expect(distinctTextbook([entry({ id: 1, source_type: 'genki', source_ref: 'Genki L07' }), entry({ id: 2, source_type: 'genki', source_ref: 'Genki L7' })]).map((e) => e.id)).toEqual([1]));
test('markParts', () =>
  expect(markParts('同僚と上司も', '上司')).toEqual([{ text: '同僚と', hit: false }, { text: '上司', hit: true }, { text: 'も', hit: false }]));
test('sourceFile prefers the most recent lesson, then a textbook file', () => {
  const tb = entry({ source_type: 'genki', source_ref: 'Genki L7', file: 'Vocabulary/Genki/Genki-L07.md' });
  expect(sourceFile([tb, entry({ source_type: 'lesson', source_ref: '2024-05-06', file: 'a.md' }), entry({ source_type: 'lesson', source_ref: '2026-12-14', file: 'b.md' })])).toBe('b.md');
  expect(sourceFile([tb])).toBe('Vocabulary/Genki/Genki-L07.md');
  expect(sourceFile([])).toBeNull();
});
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/viewModel.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement `web/src/lib/viewModel.ts`**

Decisions: a lesson line is "plain" when it has no children, no parent, and its Japanese half (from `splitLine`) with every `（…）` and all whitespace removed equals `term`. The section name keeps only the part before the first ` (`. Month titles use full English month names. Word row keys are `openKey(open)`; `sentenceRow` keys are `'e' + id`. `markParts` with an empty term returns one non-hit part. `sentenceRow`: term is `e.term ?? splitLine(e.raw).ja`, gloss is `cleanGloss(e.gloss ?? splitLine(e.raw).en).text`, meta is the formatted date when `source_ref` is an ISO date. Word rows have `level: null, lesson: false`; only `grammarRow` sets them.

- [ ] **Step 4: Run** `npx vitest run web/src/lib/viewModel.test.ts && npm run typecheck` — Expected: PASS, clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/viewModel.ts web/src/lib/viewModel.test.ts web/src/types.ts
git commit -m "feat(ui): view models for list rows, groups and occurrences"
```

---

### Task 4: Navigation history and request mapping

**Files:**
- Create: `web/src/lib/nav.ts`, `web/src/lib/request.ts`
- Test: `web/src/lib/nav.test.ts`, `web/src/lib/request.test.ts`

**Interfaces:**
- Consumes: Task 3 `OpenItem`, `openKey`.
- Produces (`nav.ts`):
  ```ts
  export type Section = 'all' | 'vocab' | 'grammar' | 'sentence' | 'guide' | `tb:${string}`;
  export type Sort = 'recent' | 'reading' | 'frequency' | 'chapter';
  export type Level = 'all' | 'N5' | 'N4' | 'N3' | 'N2' | 'lessons';
  export interface Location { section: Section; query: string; sort: Sort; level: Level; category: string | null; open: OpenItem | null }
  export interface NavState { stack: Location[]; index: number }
  export type NavAction =
    | { type: 'section'; section: Section } | { type: 'query'; query: string }
    | { type: 'sort'; sort: Sort } | { type: 'level'; level: Level } | { type: 'category'; category: string | null }
    | { type: 'select'; open: OpenItem } | { type: 'move'; open: OpenItem } | { type: 'auto'; open: OpenItem | null }
    | { type: 'link'; open: OpenItem } | { type: 'back' } | { type: 'forward' };
  export const initialNav: NavState;                       // one location: section 'all', query '', sort 'recent', level 'all', category null, open null
  export function navReducer(state: NavState, action: NavAction): NavState
  export function current(state: NavState): Location
  export function canBack(state: NavState): boolean
  export function canForward(state: NavState): boolean
  export function allowedSorts(section: Section): Sort[]
  export function defaultSort(section: Section): Sort
  ```
- Produces (`request.ts`):
  ```ts
  export type ListRequest =
    | { type: 'search'; q: string; kind: 'all' | 'vocab' | 'grammar' | 'sentence'; textbook: string | null }
    | { type: 'words'; kind: 'all' | 'vocab' | 'grammar'; sort: Sort; textbook: string | null }
    | { type: 'sentences' }
    | { type: 'guide'; q: string; level: Level; category: string | null };
  export function listRequest(loc: Location): ListRequest
  export function filterPoints(points: GrammarPointSummary[], req: Extract<ListRequest, { type: 'guide' }>): GrammarPointSummary[]
  export function jishoUrl(term: string): string
  export function obsidianUrl(vaultPath: string, file: string): string
  ```

- [ ] **Step 1: Write the failing tests**

`nav.test.ts` — with `const W = (t: string): OpenItem => ({ type: 'word', word: { normTerm: t, term: t, reading: null, gloss: null, kind: 'vocab', sources: [], lessonCount: 0 } })` and a helper `run(...actions)` folding from `initialNav`:

```ts
test('select and section push; move, query, sort, level, category and auto replace', () => {
  expect(run({ type: 'select', open: W('a') }).stack).toHaveLength(2);
  expect(run({ type: 'section', section: 'vocab' }).stack).toHaveLength(2);
  for (const a of [{ type: 'move', open: W('a') }, { type: 'query', query: 'x' }, { type: 'sort', sort: 'reading' },
    { type: 'level', level: 'N5' }, { type: 'category', category: 'Verb Form' }, { type: 'auto', open: W('a') }] as NavAction[])
    expect(run(a).stack).toHaveLength(1);
});
test('query, sort, level and category clear the open item; section keeps the query', () => {
  expect(current(run({ type: 'select', open: W('a') }, { type: 'query', query: 'mom' })).open).toBeNull();
  const s = current(run({ type: 'query', query: 'mom' }, { type: 'section', section: 'sentence' }));
  expect(s).toMatchObject({ section: 'sentence', query: 'mom', open: null });
});
test('auto never overrides an item that is already open', () =>
  expect(openKey(current(run({ type: 'select', open: W('a') }, { type: 'auto', open: W('b') })).open!)).toBe('w:a'));
test('link pushes and keeps section and query', () => {
  const s = run({ type: 'section', section: 'guide' }, { type: 'query', query: 'te' }, { type: 'link', open: W('a') });
  expect(current(s)).toMatchObject({ section: 'guide', query: 'te' }); expect(s.stack).toHaveLength(3);
});
test('back and forward stop at the ends; a push drops forward entries', () => {
  let s = run({ type: 'select', open: W('a') }, { type: 'select', open: W('b') }, { type: 'back' }, { type: 'back' }, { type: 'back' });
  expect(s.index).toBe(0); expect(canBack(s)).toBe(false); expect(canForward(s)).toBe(true);
  s = navReducer(s, { type: 'select', open: W('c') });
  expect(s.stack).toHaveLength(2); expect(canForward(s)).toBe(false);
});
test('selecting the item already open, or the current section, changes nothing', () => {
  const s = run({ type: 'select', open: W('a') });
  expect(navReducer(s, { type: 'select', open: W('a') })).toBe(s);
  expect(navReducer(initialNav, { type: 'section', section: 'all' })).toBe(initialNav);
});
test('sorts per section', () => {
  expect(allowedSorts('all')).toEqual(['recent', 'reading', 'frequency']);
  expect(allowedSorts('vocab')).toEqual(['recent', 'reading', 'frequency', 'chapter']);
  expect(allowedSorts('tb:Genki')).toEqual(['chapter', 'reading', 'recent', 'frequency']);
  expect(allowedSorts('sentence')).toEqual([]); expect(allowedSorts('guide')).toEqual([]);
  expect(defaultSort('tb:Genki')).toBe('chapter'); expect(defaultSort('vocab')).toBe('recent');
});
test('entering a section resets a sort it does not allow', () => {
  expect(current(run({ type: 'section', section: 'tb:Genki' })).sort).toBe('chapter');
  expect(current(run({ type: 'section', section: 'tb:Genki' }, { type: 'section', section: 'grammar' })).sort).toBe('recent');
});
test('history is capped at 200 locations', () => {
  let s = initialNav; for (let i = 0; i < 250; i++) s = navReducer(s, { type: 'select', open: W('w' + i) });
  expect(s.stack).toHaveLength(200); expect(s.index).toBe(199);
});
```

`request.test.ts`:

```ts
const loc = (p: Partial<Location>): Location => ({ section: 'all', query: '', sort: 'recent', level: 'all', category: null, open: null, ...p });
test('browse and search map to the server kinds', () => {
  expect(listRequest(loc({}))).toEqual({ type: 'words', kind: 'all', sort: 'recent', textbook: null });
  expect(listRequest(loc({ section: 'tb:Quartet I', sort: 'chapter' }))).toEqual({ type: 'words', kind: 'vocab', sort: 'chapter', textbook: 'Quartet I' });
  expect(listRequest(loc({ section: 'sentence' }))).toEqual({ type: 'sentences' });
  expect(listRequest(loc({ section: 'sentence', query: ' mom ' }))).toEqual({ type: 'search', q: 'mom', kind: 'sentence', textbook: null });
  expect(listRequest(loc({ section: 'tb:Genki', query: 'rain' }))).toEqual({ type: 'search', q: 'rain', kind: 'vocab', textbook: 'Genki' });
  expect(listRequest(loc({ section: 'guide', query: 'te', level: 'N5' }))).toEqual({ type: 'guide', q: 'te', level: 'N5', category: null });
});
test('filterPoints: level, lessons, category and query over title + description, case-insensitive', () => {
  const pts = [
    { slug: 'a', title: 'て Form', description: 'Links actions', categories: ['Verb Form'], source: 'tofugu', jlptLevel: 'N5' },
    { slug: 'b', title: '〜させる', description: 'Causative', categories: ['Verb'], source: 'lessons', jlptLevel: null },
  ];
  const f = (p: object) => filterPoints(pts, { type: 'guide', q: '', level: 'all', category: null, ...p }).map((x) => x.slug);
  expect(f({ level: 'N5' })).toEqual(['a']); expect(f({ level: 'lessons' })).toEqual(['b']);
  expect(f({ category: 'Verb' })).toEqual(['b']); expect(f({ q: 'CAUSATIVE' })).toEqual(['b']); expect(f({})).toEqual(['a', 'b']);
});
test('external URLs are encoded (Review Focus 2)', () => {
  expect(jishoUrl('食べる・食べさせる')).toBe('https://jisho.org/search/' + encodeURIComponent('食べる・食べさせる'));
  expect(jishoUrl('match/game?')).toBe('https://jisho.org/search/match%2Fgame%3F');
  expect(obsidianUrl('/Users/x/My Vault/', 'Lessons/2026/2026-12.md'))
    .toBe('obsidian://open?path=' + encodeURIComponent('/Users/x/My Vault/Lessons/2026/2026-12.md'));
});
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/nav.test.ts web/src/lib/request.test.ts` — Expected: FAIL, modules not found.

- [ ] **Step 3: Implement both modules.** Notes: `back`/`forward` at an end return the same state object. The cap drops the oldest entries. `obsidianUrl` joins with exactly one `/`.

- [ ] **Step 4: Run** the same command — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/nav.ts web/src/lib/nav.test.ts web/src/lib/request.ts web/src/lib/request.test.ts
git commit -m "feat(ui): navigation history model and request mapping"
```

---

### Task 5: Server — status counts, textbooks and vault path

**Files:**
- Create: `src/lib/textbook.ts`, `src/lib/textbook.test.ts`
- Modify: `src/app.ts` (`AppOptions`, `/api/status`), `src/server.ts:46` (pass `vaultPath: config.vaultPath`)
- Test: `src/app.test.ts`

**Interfaces:**
- Produces:
  ```ts
  // src/lib/textbook.ts
  export function textbookOf(sourceRef: string): string          // text before the last space-separated token
  export function chapterOf(sourceRef: string): number | null    // 'L07' → 7, 'G' → 0, otherwise null
  // src/app.ts
  export interface AppOptions { grammarDataPath?: string | null; vaultPath?: string | null }
  // GET /api/status adds:
  //   counts: { vocab: number; grammar: number; sentence: number }
  //   textbooks: { name: string; count: number }[]   // distinct vocab words per textbook, sorted by name
  //   vaultPath: string | null
  ```
  `counts.vocab` and `counts.grammar` count rows of `words` by kind; `counts.sentence` counts top-level sentence entries (the same query `/api/browse?kind=sentence` uses for its total).

- [ ] **Step 1: Write the failing tests**

`src/lib/textbook.test.ts`:
```ts
test.each([['Genki L07', 'Genki', 7], ['Genki L7', 'Genki', 7], ['Quartet I L10', 'Quartet I', 10], ['Genki G', 'Genki', 0], ['Genki Intro', 'Genki', null]])(
  '%s', (ref, name, ch) => { expect(textbookOf(ref)).toBe(name); expect(chapterOf(ref)).toBe(ch); });
```

`src/app.test.ts` (inside the existing suite, which passes `vaultPath: vault` to `createApp` after this change):
```ts
describe('GET /api/status additions', () => {
  test('counts match the browse totals', async () => {
    const s = (await (await app.request('/api/status')).json()) as { counts: Record<string, number> };
    for (const kind of ['vocab', 'grammar', 'sentence']) {
      const b = (await (await app.request(`/api/browse?kind=${kind}`)).json()) as { total: number };
      expect(s.counts[kind]).toBe(b.total);
    }
  });
  test('textbooks and vaultPath', async () => {
    const s = (await (await app.request('/api/status')).json()) as { textbooks: unknown; vaultPath: string };
    expect(s.textbooks).toEqual([{ name: 'Genki', count: 1 }, { name: 'Quartet I', count: 1 }]);
    expect(s.vaultPath).toBe(vault);
  });
  test('an empty index reports zeros and no textbooks', async () => {
    const empty = openDb(':memory:');
    const s = (await (await createApp(empty).request('/api/status')).json()) as { counts: unknown; textbooks: unknown; vaultPath: unknown };
    expect(s).toMatchObject({ counts: { vocab: 0, grammar: 0, sentence: 0 }, textbooks: [], vaultPath: null });
    empty.close();
  });
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/textbook.test.ts src/app.test.ts` — Expected: the new tests FAIL.

- [ ] **Step 3: Implement** `textbook.ts`, the status additions, and the `server.ts` option. Existing status fields stay.

- [ ] **Step 4: Run** `npm test` — Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/textbook.ts src/lib/textbook.test.ts src/app.ts src/app.test.ts src/server.ts
git commit -m "feat(api): status reports kind counts, textbooks and vault path"
```

---

### Task 6: Server — browse everything, filter by textbook

**Files:**
- Modify: `src/app.ts` (`/api/browse`, `/api/search`), `src/search.ts` (`search`)
- Test: `src/app.test.ts`, `src/search.test.ts`

**Interfaces:**
- Consumes: Task 5 `textbookOf`, `chapterOf`.
- Produces:
  - `GET /api/browse?kind=all` — rows of `words` of kind `vocab` or `grammar`; sorts `recent | reading | frequency`; `sort=chapter` → 400 (existing message).
  - `GET /api/browse?kind=vocab&textbook=<name>` — only words with a non-lesson entry whose `textbookOf(source_ref)` is `<name>`. With `sort=chapter`, order by that textbook's lowest `chapterOf` for the word (Greetings = 0 first, unknown chapters last), then `reading_sort`, then `norm_term`. `textbook` with any other kind → 400 `{ error: 'textbook filter is vocab-only' }`. An unknown textbook → `{ total: 0, results: [] }`.
  - `GET /api/search?...&textbook=<name>` — same word filter; grammar-guide results are excluded when it is set.
  - `export function search(db: DatabaseSync, q: string, kind = 'all', now = new Date(), textbook: string | null = null): SearchResultWord[]`

- [ ] **Step 1: Write the failing tests**

In `src/app.test.ts`:
```ts
describe('GET /api/browse — all and textbook', () => {
  const get = async (qs: string) => { const r = await app.request('/api/browse?' + qs); return { status: r.status, body: (await r.json()) as { total: number; results: { term: string }[] } }; };
  test('kind=all is vocab plus grammar', async () => {
    const [all, v, g] = await Promise.all([get('kind=all'), get('kind=vocab'), get('kind=grammar')]);
    expect(all.body.total).toBe(v.body.total + g.body.total);
  });
  test('kind=all rejects chapter sort', async () => expect((await get('kind=all&sort=chapter')).status).toBe(400));
  test('textbook filter', async () => {
    expect((await get('kind=vocab&textbook=Genki')).body.results.map((r) => r.term)).toEqual(['雨']);
    expect((await get('kind=vocab&textbook=' + encodeURIComponent('Quartet I'))).body.results.map((r) => r.term)).toEqual(['流れる']);
    expect((await get('kind=vocab&textbook=Nope')).body).toMatchObject({ total: 0, results: [] });
    expect((await get('kind=grammar&textbook=Genki')).status).toBe(400);
  });
});
describe('GET /api/search — textbook', () => {
  const terms = async (qs: string) => ((await (await app.request('/api/search?' + qs)).json()) as { results: { term: string }[] }).results.map((r) => r.term);
  test('limits hits to the textbook', async () => {
    expect(await terms('q=flow&textbook=' + encodeURIComponent('Quartet I'))).toContain('流れる');
    expect(await terms('q=flow&textbook=Genki')).toEqual([]);
  });
});
```

In `src/search.test.ts`, a new `describe('chapter order inside a textbook')` with its own temp vault, written with the same paths and frontmatter shapes `tests/fixture.ts` uses for its `GENKI` and `QUARTET` strings: `Vocabulary/Genki/Genki-L03.md` (chapter `L3`: `両方（りょうほう） - both`), `Vocabulary/Genki/Genki-L01.md` (chapter `L1`: `先（さき） - ahead`), `Vocabulary/Genki/Genki-G.md` (chapter `G`: `挨拶（あいさつ） - greeting`), `Vocabulary/Quartet-1/Quartet-L01.md` (chapter `L1`: `両方（りょうほう） - both`). Build the app with `createApp(db)` and assert:
```ts
expect(await browseTerms('kind=vocab&sort=chapter&textbook=Genki')).toEqual(['挨拶', '先', '両方']);
expect(await browseTerms('kind=vocab&sort=chapter&textbook=' + encodeURIComponent('Quartet I'))).toEqual(['両方']);
```

- [ ] **Step 2: Run** `npx vitest run src/app.test.ts src/search.test.ts` — Expected: the new tests FAIL.

- [ ] **Step 3: Implement.** The SQL is the implementer's choice; `total` must reflect the filter, and paging (`PAGE_SIZE` 100, existing clamp) must stay stable across pages for every sort.

- [ ] **Step 4: Run** `npm test && npm run typecheck` — Expected: PASS, clean.

- [ ] **Step 5: Commit**

```bash
git add src/app.ts src/search.ts src/app.test.ts src/search.test.ts
git commit -m "feat(api): browse all words and filter browse/search by textbook"
```

---

### Task 7: Shell — window bounds, external links, appearance

**Files:**
- Create: `electron/external.ts`, `electron/external.test.ts`, `electron/bounds.ts`, `electron/bounds.test.ts`
- Modify: `electron/main.ts` (`createWindow`, IPC), `electron/preload.ts`, `web/src/desktop.d.ts`, `vitest.config.ts` (add `'electron/**/*.test.ts'` to `include`)

**Interfaces:**
- Produces:
  ```ts
  // electron/external.ts
  export function isAllowedExternal(url: string): boolean
  // electron/bounds.ts
  export interface Bounds { x?: number; y?: number; width: number; height: number }
  export interface Area { x: number; y: number; width: number; height: number }
  export const DEFAULT_SIZE = { width: 1200, height: 800 }; export const MIN_SIZE = { width: 960, height: 560 };
  export function sanitizeBounds(saved: unknown, displays: Area[]): Bounds
  export function loadBounds(file: string): unknown        // parsed JSON, or null on any error
  export function saveBounds(file: string, b: Bounds): void // errors swallowed
  // window.desktop (preload + desktop.d.ts) gains:
  openExternal: (url: string) => void;                              // IPC 'open-external'
  setAppearance: (mode: 'system' | 'light' | 'dark') => void;       // IPC 'set-appearance'
  ```

- [ ] **Step 1: Write the failing tests**

```ts
// electron/external.test.ts
test.each([
  ['https://jisho.org/search/%E6%AF%8D', true], ['obsidian://open?path=%2FUsers%2Fx%2Fa.md', true],
  ['https://jisho.org.evil.com/x', false], ['http://jisho.org/search/x', false], ['https://evil.com/?u=https://jisho.org', false],
  ['obsidian://advanced-uri?x=1', false], ['file:///etc/passwd', false], ['javascript:alert(1)', false], ['not a url', false], ['', false],
])('%s → %s', (url, ok) => expect(isAllowedExternal(url)).toBe(ok));

// electron/bounds.test.ts
const screen = [{ x: 0, y: 0, width: 1728, height: 1117 }];
test('nothing saved → default size, no position', () => expect(sanitizeBounds(null, screen)).toEqual({ width: 1200, height: 800 }));
test('junk → default', () => expect(sanitizeBounds({ width: 'wide', height: NaN }, screen)).toEqual({ width: 1200, height: 800 }));
test('too small is raised to the minimum', () => expect(sanitizeBounds({ x: 10, y: 40, width: 300, height: 200 }, screen)).toEqual({ x: 10, y: 40, width: 960, height: 560 }));
test('a visible saved window is kept as is', () => expect(sanitizeBounds({ x: 200, y: 100, width: 1300, height: 900 }, screen)).toEqual({ x: 200, y: 100, width: 1300, height: 900 }));
test('off-screen position is dropped, size kept (Review Focus 4)', () => expect(sanitizeBounds({ x: 3000, y: 200, width: 1300, height: 900 }, screen)).toEqual({ width: 1300, height: 900 }));
test('no displays reported → position dropped', () => expect(sanitizeBounds({ x: 10, y: 10, width: 1300, height: 900 }, [])).toEqual({ width: 1300, height: 900 }));
```

- [ ] **Step 2: Run** `npx vitest run electron` — Expected: FAIL, modules not found.

- [ ] **Step 3: Implement the two modules.** `isAllowedExternal` parses with `new URL` and accepts only protocol `https:` with hostname exactly `jisho.org`, or protocol `obsidian:` with host `open`. A position is "visible" when the 100×50px rectangle at the window's top-left lies wholly inside one display area.

- [ ] **Step 4: Wire `electron/main.ts` and `preload.ts`**
  - `createWindow`: size and position from `sanitizeBounds(loadBounds(file), screen.getAllDisplays().map((d) => d.workArea))` where `file` is `path.join(app.getPath('userData'), 'window.json')`; `minWidth: 960`, `minHeight: 560`; `trafficLightPosition: { x: 19, y: 19 }`. Save `w.getNormalBounds()` on `resize` and `move` (debounced 500ms) and on `close`.
  - `ipcMain.on('open-external', (_e, url) => …)` calls `shell.openExternal(url)` only when `typeof url === 'string' && isAllowedExternal(url)`.
  - `ipcMain.on('set-appearance', (_e, mode) => …)` sets `nativeTheme.themeSource` only when `mode` is `'system' | 'light' | 'dark'`.
  - `w.webContents.setWindowOpenHandler` returns `{ action: 'deny' }` after routing an allowed URL to `shell.openExternal`.

- [ ] **Step 5: Verify** `npm test && npm run typecheck && npm run build:shell` — Expected: PASS, clean, build succeeds. Then `npm run app:dev`: resize and move the window, quit from the app menu, relaunch — it reopens at the same size and place and cannot be made narrower than 960px.

- [ ] **Step 6: Commit**

```bash
git add electron vitest.config.ts web/src/desktop.d.ts
git commit -m "feat(shell): remembered window bounds, external-link allowlist, appearance bridge"
```

---

### Task 8: Theme tokens and stored preferences

**Files:**
- Create: `web/src/lib/theme.ts`, `web/src/lib/theme.test.ts`, `web/src/lib/prefs.ts`, `web/src/lib/prefs.test.ts`

**Interfaces:**
- Produces (`theme.ts`):
  ```ts
  export type PaletteId = 'ruri' | 'wakakusa' | 'kikyo' | 'ponyo' | 'jisho';
  export type Theme = 'light' | 'dark';
  export interface BaseTokens { bg: string; content: string; ink: string; muted: string; line: string; accent: string; accent2: string }
  export const PALETTE_IDS: PaletteId[];   // in the order above
  export const PALETTES: Record<PaletteId, { label: string; light: BaseTokens; dark: BaseTokens }>;
  export interface Tokens extends BaseTokens {
    side: string; chrome: string; ink2: string; chromeText: string; line2: string;
    sel: string; selInk: string; selIdle: string; selIdleInk: string;
    field: string; placeholder: string; mark: string;
    n5: string; n4: string; n3: string; n2: string; n1: string;
  }
  export function mix(a: string, b: string, weightA: number): string   // sRGB mix of two #rrggbb, weightA in 0..1, returns #rrggbb
  export function contrast(fg: string, bg: string): number             // WCAG 2 ratio
  export function deriveTokens(base: BaseTokens, theme: Theme): Tokens
  export function cssVars(t: Tokens): Record<string, string>           // '--bg', '--chrome-text', '--sel-idle-ink', … (kebab-case)
  ```
- Produces (`prefs.ts`):
  ```ts
  export interface Prefs {
    palette: PaletteId; appearance: 'auto' | 'light' | 'dark';
    headword: 'kyokasho' | 'mincho' | 'gothic' | 'klee'; japanese: 'gothic' | 'maru' | 'kyokasho' | 'mincho';
    definitions: 'serif' | 'sans'; size: 'small' | 'default' | 'large'; sidebar: boolean;
  }
  export const DEFAULT_PREFS: Prefs;   // ruri, auto, kyokasho, gothic, serif, default, true
  export const PREF_KEYS: Record<keyof Prefs, string>;  // palette→'palette', appearance→'appearance', headword→'font.headword', japanese→'font.japanese', definitions→'font.definitions', size→'textSize', sidebar→'sidebar'
  export function readPrefs(get: (key: string) => string | null): Prefs
  export function serializePref<K extends keyof Prefs>(key: K, value: Prefs[K]): string
  export function resolveTheme(appearance: Prefs['appearance'], systemDark: boolean): Theme
  ```

- [ ] **Step 1: Write the failing tests**

```ts
// theme.test.ts
test('base values are the stylesheet’s, with 辞書 light swapped', () => {
  expect(PALETTES.ruri.light).toEqual({ bg: '#f1f4f9', content: '#fafbfe', ink: '#2b3149', muted: '#666e8f', line: '#dbe1ee', accent: '#3d5aa5', accent2: '#7a7128' });
  expect(PALETTES.ruri.dark).toEqual({ bg: '#131828', content: '#191f33', ink: '#dde3f2', muted: '#8b93b4', line: '#2a3149', accent: '#93acea', accent2: '#d9b44a' });
  expect(PALETTES.jisho.light).toMatchObject({ bg: '#f4f5f6', content: '#ffffff', accent: '#c73e3a' });
  expect(PALETTE_IDS.map((id) => PALETTES[id].label)).toEqual(['瑠璃と月', '若草', '桔梗', 'ポニョ', '辞書']);
  expect(PALETTE_IDS.map((id) => [PALETTES[id].light.accent, PALETTES[id].dark.accent])).toEqual([
    ['#3d5aa5', '#93acea'], ['#47795b', '#82b995'], ['#6257a8', '#a99aec'], ['#ce3626', '#f08a7a'], ['#c73e3a', '#e06d66']]);
});
test('mix and contrast', () => {
  expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
});
const PAIRS: [keyof Tokens, keyof Tokens][] = [
  ['ink', 'content'], ['ink', 'bg'], ['ink', 'side'], ['ink', 'chrome'], ['ink2', 'content'], ['ink2', 'bg'],
  ['muted', 'content'], ['muted', 'bg'], ['chromeText', 'side'], ['chromeText', 'chrome'],
  ['accent', 'content'], ['accent', 'bg'], ['accent2', 'content'], ['accent2', 'bg'],
  ['selInk', 'sel'], ['selIdleInk', 'selIdle'], ['placeholder', 'field'], ['ink', 'field'], ['ink', 'mark'],
  ['n5', 'content'], ['n5', 'bg'], ['n4', 'content'], ['n4', 'bg'], ['n3', 'content'], ['n3', 'bg'], ['n2', 'content'], ['n2', 'bg'], ['n1', 'content'], ['n1', 'bg'],
];
describe.each(PALETTE_IDS.flatMap((id) => (['light', 'dark'] as const).map((th) => [id, th] as const)))('%s %s', (id, th) => {
  const t = deriveTokens(PALETTES[id][th], th);
  test.each(PAIRS)('%s on %s ≥ 4.5', (fg, bg) => expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5));
  test('sidebar icons (graphics, not text) reach 3:1', () => expect(contrast(t.accent, t.side)).toBeGreaterThanOrEqual(3));
  test('base values pass through untouched', () => expect(t).toMatchObject(PALETTES[id][th]));
});

// prefs.test.ts
const store = (o: Record<string, string>) => (k: string) => o[k] ?? null;
test('empty storage → defaults', () => expect(readPrefs(store({}))).toEqual(DEFAULT_PREFS));
test('junk values fall back per key (Review Focus 3)', () =>
  expect(readPrefs(store({ palette: 'momiji', appearance: 'sepia', 'font.headword': 'comic', textSize: 'huge', sidebar: 'maybe', 'font.japanese': 'maru' })))
    .toEqual({ ...DEFAULT_PREFS, japanese: 'maru' }));
test('legacy theme migrates unless appearance is set', () => {
  expect(readPrefs(store({ theme: 'dark' })).appearance).toBe('dark');
  expect(readPrefs(store({ theme: 'light' })).appearance).toBe('light');
  expect(readPrefs(store({ theme: 'dark', appearance: 'auto' })).appearance).toBe('auto');
});
test('sidebar round-trips', () => expect(readPrefs(store({ sidebar: serializePref('sidebar', false) })).sidebar).toBe(false));
test('resolveTheme', () => { expect(resolveTheme('auto', true)).toBe('dark'); expect(resolveTheme('auto', false)).toBe('light'); expect(resolveTheme('light', true)).toBe('light'); });
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/theme.test.ts web/src/lib/prefs.test.ts` — Expected: FAIL, modules not found.

- [ ] **Step 3: Implement.** Base values: copy the ten sets from `web/src/styles.css` lines 11–86 (`--bg → bg`, `--surface → content`), then swap `bg`/`content` for 辞書 light. JLPT values come from the same file (`--jlpt-n5` … light and dark). Starting formulas for the derived tokens (spec §8) — tune these, never the base values, until every pair passes:

  | Token | Light | Dark |
  |---|---|---|
  | `side` | mix(bg 93%, ink) | mix(bg 84%, #000000) |
  | `chrome` | mix(bg 96%, ink) | mix(bg 94%, ink) |
  | `ink2` | mix(ink 70%, muted) | same |
  | `chromeText` | muted, falling back to `ink2` if it fails on `side` or `chrome` | same |
  | `line2` | mix(line 70%, muted) | same |
  | `sel` / `selInk` | accent / #ffffff | mix(accent 50%, bg) / #ffffff |
  | `selIdle` / `selIdleInk` | mix(bg 87%, ink) / ink | same |
  | `field` | #ffffff | mix(bg 78%, #000000) |
  | `placeholder` | muted, darkened toward ink if needed | muted |
  | `mark` | mix(accent2 26%, content) | same |

  If a JLPT colour fails on a palette, nudge that derived JLPT value toward `ink` for that theme only.

- [ ] **Step 4: Run** the same command — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/theme.ts web/src/lib/theme.test.ts web/src/lib/prefs.ts web/src/lib/prefs.test.ts
git commit -m "feat(ui): palette tokens with enforced contrast, stored preferences"
```

---

### Task 9: UI scaffold and appearance runtime

**Files:**
- Create: `web/src/ui/AppWindow.tsx`, `web/src/ui/appearance.ts`, `web/src/ui/Icons.tsx`, `web/src/ui/ui.css`
- Modify: `web/src/main.tsx`, `web/index.html`

**Interfaces:**
- Consumes: Task 8 `PALETTES`, `deriveTokens`, `cssVars`, `readPrefs`, `serializePref`, `resolveTheme`, `PREF_KEYS`, `Prefs`.
- Produces:
  ```ts
  // appearance.ts
  export function initAppearance(): void                     // read prefs, apply, subscribe to system changes; call once before render
  export function getPrefs(): Prefs
  export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void   // persist, apply, notify
  export function usePrefs(): Prefs                          // useSyncExternalStore
  // Icons.tsx — one component per icon, each ({ size?: number }) => JSX.Element with aria-hidden:
  // SidebarIcon, BackIcon, ForwardIcon, SearchIcon, ClearIcon, ChevronIcon, JishoIcon, ExternalIcon, GearIcon,
  // AllIcon, VocabIcon, GrammarIcon, SentenceIcon, GuideIcon, BookIcon
  // AppWindow.tsx
  export default function AppWindow(): JSX.Element
  ```
  Applying appearance means, on `document.documentElement`: every `cssVars(deriveTokens(...))` property; `data-theme`, `data-headword`, `data-japanese`, `data-definitions`, `data-size`; `style.colorScheme`; `localStorage['paint.bg'] = tokens.content`; and `window.desktop?.setAppearance('system' | 'light' | 'dark')` (`auto` → `system`).

- [ ] **Step 1: `main.tsx` switch.** When `new URLSearchParams(location.search).get('ui') === 'next'`, dynamically import `./ui/ui.css`, call `initAppearance()`, and render `<AppWindow />`; otherwise keep today's behaviour unchanged (static imports for the old path become dynamic imports in the `else` branch so the two stylesheets never load together; the `body.desktop` class and `.titlebar-drag` element are added only on the old path).

- [ ] **Step 2: `index.html`.** Add, before the existing inline script, a paint guard: read `localStorage['paint.bg']` and, if it matches `/^#[0-9a-f]{6}$/i`, set it as `document.documentElement.style.background`. Leave the existing script in place until Task 15.

- [ ] **Step 3: `ui.css`.** Port the prototype's CSS for the window frame, toolbar, sidebar, segmented control and focus rings, with these changes: colours come only from the `--*` variables `cssVars` sets (no `color-mix` derivations in CSS, no hex values except `#fff0`-style transparents); the root is `html, body, #root { height: 100%; margin: 0; overflow: hidden }` and `.win` fills the viewport with no radius or shadow; font stacks from spec §8 keyed on `data-headword`, `data-japanese`, `data-definitions`; `[data-size='small']` / `[data-size='large']` scale `.list` and `.detail-in` by 0.92 / 1.13; `[lang='ja'] { font-family: var(--ja) }`; `-webkit-app-region: drag` on `.toolbar` and the sidebar's top 52px, `no-drag` on every control inside them; transitions limited to `background-color` and `color` at 120ms inside `@media (prefers-reduced-motion: no-preference)`.

- [ ] **Step 4: `AppWindow.tsx`.** Render the frame only: `<div class="win">` with an empty `<nav class="sidebar">`, a `<div class="main">` holding `<header class="toolbar">` and `<div class="body">` with empty `<section class="listpane">` and `<main class="detail">`. Add `side-hidden` to `.win` when `usePrefs().sidebar` is false.

- [ ] **Step 5: Verify.** `npm run typecheck && npm run build` — clean. `npm run dev`, open `/?ui=next`: three empty panes fill the window with no page scrollbar. In the console run `localStorage.setItem('palette','ponyo'); localStorage.setItem('appearance','dark'); location.reload()` — the panes turn to the ポニョ dark colours with no white flash; `getComputedStyle(document.documentElement).getPropertyValue('--bg')` is `#14232a`. Open `/` — the old UI is unchanged.

- [ ] **Step 6: Commit**

```bash
git add web/src/ui web/src/main.tsx web/index.html
git commit -m "feat(ui): new window scaffold and appearance runtime behind ?ui=next"
```

---

### Task 10: Library state, sidebar and toolbar

**Files:**
- Create: `web/src/lib/latest.ts`, `web/src/lib/latest.test.ts`, `web/src/ui/useLibrary.ts`, `web/src/ui/Sidebar.tsx`, `web/src/ui/Toolbar.tsx`
- Modify: `web/src/api.ts`, `web/src/types.ts`, `web/src/ui/AppWindow.tsx`, `web/src/ui/ui.css`

**Interfaces:**
- Consumes: Task 3 view models, Task 4 `navReducer` and `listRequest`, Task 9 `usePrefs`/`setPref`/icons.
- Produces:
  ```ts
  // lib/latest.ts
  export const STALE: unique symbol;
  export function createLatest(): <T>(p: Promise<T>) => Promise<T | typeof STALE>   // only the most recently wrapped promise resolves to its value; earlier ones resolve to STALE (rejections of stale promises are swallowed to STALE too)
  // types.ts
  export interface Status { entryCount: number; wordCount: number; counts: { vocab: number; grammar: number; sentence: number }; textbooks: { name: string; count: number }[]; vaultPath: string | null }
  // api.ts
  export function statusApi(signal?: AbortSignal): Promise<Status>
  export function searchApi(q: string, kind: string, signal: AbortSignal, textbook?: string | null): Promise<SearchResultWord[]>
  export function browseWords(kind: string, sort: string, page: number, signal?: AbortSignal, textbook?: string | null): Promise<BrowsePage<SearchResultWord>>
  export function wordApi(normTerm: string, signal?: AbortSignal): Promise<WordResponse>
  export function grammarPointApi(slug: string, signal?: AbortSignal): Promise<GrammarDetailResponse>
  // ui/useLibrary.ts
  export interface Library {
    loc: Location; dispatch: (a: NavAction) => void; canBack: boolean; canForward: boolean;
    status: Status | null;
    list: { groups: ListGroup[]; rows: ListRow[]; count: string; loading: boolean; error: string | null; hasMore: boolean; loadMore: () => void };
    categories: string[];
    detail: { open: OpenItem | null; word: WordResponse | null; point: GrammarDetailResponse | null; loading: boolean; error: string | null };
  }
  export function useLibrary(): Library
  // ui/Sidebar.tsx, ui/Toolbar.tsx
  export default function Sidebar(p: { lib: Library; settingsOpen: boolean; onSettings: () => void }): JSX.Element
  export default function Toolbar(p: { lib: Library; onToggleSidebar: () => void }): JSX.Element
  ```

- [ ] **Step 1: Write the failing test** `web/src/lib/latest.test.ts`

```ts
test('only the latest promise delivers its value (Review Focus 5)', async () => {
  const latest = createLatest();
  let slow!: (v: string) => void;
  const a = latest(new Promise<string>((r) => (slow = r)));
  const b = latest(Promise.resolve('second'));
  slow('first');
  expect(await a).toBe(STALE);
  expect(await b).toBe('second');
});
test('a stale rejection does not throw; the latest rejection does', async () => {
  const latest = createLatest();
  const a = latest(Promise.reject(new Error('old')));
  const b = latest(Promise.reject(new Error('new')));
  expect(await a).toBe(STALE);
  await expect(b).rejects.toThrow('new');
});
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/latest.test.ts` — FAIL; implement `latest.ts`; run again — PASS.

- [ ] **Step 3: `api.ts` and `types.ts`.** Add the signatures above. New parameters are optional, so the old UI keeps compiling.

- [ ] **Step 4: `useLibrary.ts`.**
  - Navigation: `useReducer(navReducer, initialNav)`.
  - Status: fetched once.
  - List: keyed on `listRequest(loc)` (compare by JSON). `search` requests keep the existing 100ms debounce. `words` and `sentences` page with `loadMore` (page size 100, `hasMore` while loaded < total). `guide` loads all points once and applies `filterPoints` locally. Build `groups` with: `groupSearch` for search in section `all`, one untitled group otherwise; `groupByChapter(results, textbook)` when sort is `chapter`; `groupByMonth` for sentences; `grammarRow` for the guide. `rows` is the groups flattened. `count`: searching `"N found"`; words `"N words"` (total, `en-US` grouping); sentences `"N sentences"`; guide `"N of M"`.
  - When a new first page arrives and `loc.open` is null, dispatch `{ type: 'auto', open: rows[0]?.open ?? null }`.
  - Detail: keyed on `openKey(loc.open)`; fetch through one `createLatest()` guard per hook instance and ignore `STALE`. A word with `normTerm === null` fetches nothing. On key change clear `word`/`point` immediately.
  - Errors: `"Couldn’t load — is the server running?"`; aborts are not errors.
  - `categories`: sorted distinct categories of the loaded points.

- [ ] **Step 5: `Sidebar.tsx`.** Groups and items exactly as spec §6: Library (All with `status.wordCount`, Vocabulary, Grammar notes, Sentences, each with its `status.counts` value where one exists), Textbooks (one item per `status.textbooks`, section `tb:<name>`; the group is omitted when the list is empty), Reference (Grammar guide with the points count). Items are `<button>` with `aria-current`. A foot holds the Settings button (`aria-expanded={settingsOpen}`). Clicking an item dispatches `{ type: 'section', section }`.

- [ ] **Step 6: `Toolbar.tsx`.** Leading: sidebar toggle, Back, Forward (disabled from `canBack`/`canForward`), then the title (current sidebar label) over the count line: `"9,656 words · 19,795 entries"` for All, otherwise `lib.list.count`. Trailing: Jisho and Obsidian buttons, rendered but `disabled` in this task. Every button has `aria-label` and `title`.

- [ ] **Step 7: `AppWindow.tsx`.** Mount `useLibrary`, `Sidebar`, `Toolbar`. In the list pane render a temporary plain `<ul>` of `lib.list.rows` terms, each a button dispatching `select`; in the detail pane render `openKey(lib.detail.open)` and whether detail data has loaded. Sidebar toggle calls `setPref('sidebar', !prefs.sidebar)`. Add window-level key handling (with the IME guard): ⌘1–⌘5 → sections all, vocab, grammar, sentence, guide; ⌘[ / ⌘] → back / forward; ⌃⌘S → sidebar.

- [ ] **Step 8: Verify.** `npm test && npm run typecheck && npm run build` — PASS, clean. In `/?ui=next`: sidebar counts appear; clicking each section changes the title, count line and temporary list; Genki and Quartet I items list only that textbook's words; ⌘1–⌘5 switch sections; click three rows, then Back twice and Forward once land on the expected rows and the buttons disable at each end; hiding the sidebar moves the toolbar controls right of the traffic-light area and survives a reload.

- [ ] **Step 9: Commit**

```bash
git add web/src/lib/latest.ts web/src/lib/latest.test.ts web/src/api.ts web/src/types.ts web/src/ui
git commit -m "feat(ui): library state, sidebar and toolbar"
```

---

### Task 11: List pane

**Files:**
- Create: `web/src/ui/ListPane.tsx`
- Modify: `web/src/ui/AppWindow.tsx`, `web/src/ui/ui.css`

**Interfaces:**
- Consumes: Task 10 `Library`; Task 4 `allowedSorts`; icons.
- Produces: `export default function ListPane(p: { lib: Library; searchRef: React.RefObject<HTMLInputElement | null> }): JSX.Element`

- [ ] **Step 1: Search field.** 28px input with `SearchIcon`, `aria-label="Search"`, `spellCheck={false}`, `autoFocus`, a clear button (`ClearIcon`, `aria-label="Clear search"`) shown only when non-empty. Placeholder `Search 日本語, かな, or English`, or `Search grammar` in the guide. `onChange` dispatches `{ type: 'query', query }`. Placeholder colour is `--placeholder`.

- [ ] **Step 2: Scope bar.** In the guide: buttons All, N5, N4, N3, N2, Lessons dispatching `level`, `aria-pressed` on the active one. Elsewhere: nothing while the sidebar is shown; when hidden, All / Vocab / Grammar / Sentences dispatching `section`.

- [ ] **Step 3: List header.** Left: a native `<select>` styled as 11px semibold muted text with `ChevronIcon` — in word sections, options from `allowedSorts(section)` labelled `Recently studied`, `あいうえお`, `Most seen`, `Chapter`, dispatching `sort`; in the guide, `All categories` plus `lib.categories`, dispatching `category`. While searching a word section, or in Sentences, show a plain label instead: `Best match` / `Newest first`. Right: `lib.list.count`.

- [ ] **Step 4: Rows and groups.** `<ul role="listbox" tabIndex={0} aria-label="Results" aria-activedescendant=…>`; group titles are `<li role="presentation">`; each row `<li role="option" id={'row-' + index} aria-selected=…>` — ids use the row's index in `lib.list.rows`, never its term (Review Focus 2). Row content per spec §7.2: term + reading (reading omitted when `row.long`), gloss (guide rows: description clamped to two lines), trailing tag and meta (guide rows: JLPT tag with class `n5`…`n1`, and a `Lesson` tag when `row.lesson`). All Japanese spans carry `lang="ja"`. The selected row is the one whose `openKey(row.open)` equals `openKey(lib.loc.open)`. Click dispatches `{ type: 'select', open }` and focuses the list.

- [ ] **Step 5: Selection styling.** Selected row: `--sel`/`--sel-ink` when the list or the search input has focus, `--sel-idle`/`--sel-idle-ink` otherwise and whenever the window is blurred (toggle a `win-inactive` class on `window` `blur`/`focus`). All text and tags inside a selected row use the row's ink colour. No `:hover` rule on rows.

- [ ] **Step 6: Keyboard.** ↑/↓ in the search input or the list move to the previous/next row (clamped), dispatch `{ type: 'move', open }`, and scroll it into view with `block: 'nearest'`. Both handlers start with the IME guard. Window-level: ⌘F and `/` (when focus is not in the input) focus and select the search input; Esc clears the query when Settings is closed.

- [ ] **Step 7: Paging and states.** An `IntersectionObserver` on a sentinel after the last row calls `lib.list.loadMore()` when `hasMore`. Empty list: `No matches for “{query}”` (or `Nothing here yet` when not searching). Error: `lib.list.error` in the same place.

- [ ] **Step 8: Verify.** `npm run typecheck && npm run build` — clean. In `/?ui=next`:
  - type `mom` in All → groups Words then Sentences, first row selected with the accent fill, tags read `Genki 7` once;
  - click into the detail pane → the selected row turns grey; hover any row → nothing changes;
  - ↑/↓ from the search field moves the selection and Back does not replay those moves;
  - switch to Sentences with `mom` still typed → query kept, only sentences listed;
  - clear the field in Vocabulary → `Recently studied`; choose `Chapter` → `Genki 1`, `Genki 2`… group headers; open Genki → `Greetings`, `Lesson 1`…;
  - scroll Vocabulary to the end → more rows load without a button;
  - type Japanese with the IME (`はは`, convert with Space, confirm with Enter) → composition is never interrupted;
  - resize to 960px → no row clips mid-glyph.

- [ ] **Step 9: Commit**

```bash
git add web/src/ui
git commit -m "feat(ui): list pane with search, grouping, sorting and Mac selection"
```

---

### Task 12: Word detail pane and toolbar actions

**Files:**
- Create: `web/src/ui/Ruby.tsx`, `web/src/ui/Occurrence.tsx`, `web/src/ui/WordDetail.tsx`, `web/src/ui/external.ts`
- Modify: `web/src/ui/AppWindow.tsx`, `web/src/ui/Toolbar.tsx`, `web/src/ui/ui.css`

**Interfaces:**
- Consumes: Task 2 `parseFurigana`; Task 3 `occurrenceRef`, `foldLessons`, `distinctTextbook`, `markParts`, `sourceFile`; Task 1 `cleanGloss`, `textbookTags`, `splitLine`, `formatDate`, `formatMonth`; Task 4 `jishoUrl`, `obsidianUrl`.
- Produces:
  ```ts
  export function Ruby(p: { text: string; mark?: string }): JSX.Element            // lang="ja" span; ruby segments; <mark> around literal occurrences of `mark` in non-ruby-text
  export function Occurrence(p: { entry: Entry; mark?: string; onOpenNote: (file: string) => void }): JSX.Element
  export default function WordDetail(p: { lib: Library; onOpenNote: (file: string) => void }): JSX.Element
  // ui/external.ts — the one opener used by the pane and the toolbar:
  export function openExternal(url: string): void   // window.desktop.openExternal(url) when the desktop bridge exists, else window.open(url, '_blank', 'noopener')
  ```

- [ ] **Step 1: `Ruby.tsx` and `Occurrence.tsx`.** `Occurrence` is the two-column row of spec §7.3: left cell from `occurrenceRef(entry)` — a date or a tag with the section beneath — rendered as a `<button>` with `aria-label="Open this note in Obsidian"` calling `onOpenNote(entry.file)`; right cell: parent line (muted, with ` — ` and its English) when `entry.parent`, then the Japanese half through `Ruby` and the English half beneath, then children indented.

- [ ] **Step 2: `WordDetail.tsx`.** Header from `lib.detail.open.word` immediately (headword with class `long` when over 9 characters, reading unless equal to the term, cleaned gloss, meta line: POS · `textbookTags` · `N lesson(s)` · `first – last` months from `word.first_seen`/`last_seen` when both exist and differ). Sections from `lib.detail.word`, each omitted when empty: Textbook (`distinctTextbook` of non-lesson occurrences); Studied on (`foldLessons(...).dates` as chips, only when `folded`); Lesson notes, or Lessons when not folded; Mentioned in (first 8, a `Show all N` button revealing the rest, `mark` = the term); Related grammar (`grammarRefs`, each a button dispatching `{ type: 'link', open: { type: 'grammar-point', slug } }`). Section heading: name plus count. While `lib.detail.loading`, render the header only. Error text replaces the sections.

- [ ] **Step 3: Toolbar actions.** Enable both buttons when the open item is a word. Jisho → `openExternal(jishoUrl(term))`. Obsidian → `openExternal(obsidianUrl(status.vaultPath, sourceFile(occurrences)))`; disabled when `vaultPath` or the file is unavailable.

- [ ] **Step 4: Verify.** `npm run typecheck && npm run build` — clean. In `/?ui=next`:
  - 上司 → header at once, then `Studied on 15` as date chips and `Mentioned in` with 上司 highlighted; no `*`, `◎`, `n.` or `（…）` readings anywhere; furigana sits above kanji;
  - 母 → Textbook shows `Genki 7` once; mentions from textbooks show a chapter tag in the date column, never `Invalid Date`;
  - a nested phrase (search `娘によります`) → parent line above, matched line indented;
  - a word with a grammar reference → Related grammar link opens the article, the list stays as it was, Back returns to the word;
  - move quickly through ten rows with ↓ → the detail always matches the selected row;
  - Jisho button opens `jisho.org/search/…` for the open word; in `npm run app:dev` the Obsidian button and a date button open the right note.

- [ ] **Step 5: Commit**

```bash
git add web/src/ui
git commit -m "feat(ui): typeset word detail and Jisho/Obsidian actions"
```

---

### Task 13: Grammar guide article

**Files:**
- Create: `web/src/lib/grammarBlocks.ts`, `web/src/lib/grammarBlocks.test.ts`, `web/src/ui/GrammarArticle.tsx`
- Modify: `web/src/ui/AppWindow.tsx`, `web/src/ui/ui.css`

**Interfaces:**
- Consumes: `web/src/lib/formula.ts` (`isFormulaDuplicate`, `splitFormulaLines`, `splitConjugationLines`), Task 12 `Ruby`.
- Produces:
  ```ts
  export function visibleBlocks(blocks: GrammarContentBlock[]): GrammarContentBlock[]
  export default function GrammarArticle(p: { lib: Library }): JSX.Element
  ```

- [ ] **Step 1: Write the failing test**

```ts
const h = (text: string, level = 2): GrammarContentBlock => ({ type: 'heading', level, text });
const p = (text: string): GrammarContentBlock => ({ type: 'paragraph', text });
test('drops Table of Contents and headings with nothing under them', () =>
  expect(visibleBlocks([h('Grammar Equations', 4), h('Table of Contents'), h('The Basics'), p('Body'), h('Trailing')]).map((b) => b.text))
    .toEqual(['The Basics', 'Body']));
test('keeps a heading followed by content, and consecutive empty headings all go', () =>
  expect(visibleBlocks([h('A'), h('B'), h('C'), p('x')]).map((b) => b.text)).toEqual(['C', 'x']));
test('drops the mangled paragraph copy after a formula', () => {
  const formula: GrammarContentBlock = { type: 'formula', japanese: 'Noun + じゃない' };
  expect(visibleBlocks([h('F'), formula, p('Noun + じゃない'), p('Real text')])).toEqual([h('F'), formula, p('Real text')]);
});
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/grammarBlocks.test.ts` — FAIL; implement (the formula rule moves here from `web/src/GrammarDetail.tsx`, reusing `isFormulaDuplicate`); run — PASS.

- [ ] **Step 3: `GrammarArticle.tsx`.** Header from `lib.detail.point` (title in the headword font at 34px, description, meta line with JLPT tag, first category, and a `From your lessons` tag when `source === 'lessons'`). Then `From your lessons` links (each dispatching `{ type: 'link', open: { type: 'word', word } }` built from the note). Then `visibleBlocks` rendered as in the old `GrammarDetail.tsx` `Block`, restyled: every heading is an `<h3>` at 17px bold; paragraphs 14px/1.75; examples in a bordered block; formulas and tables keep their line-splitting helpers. `AppWindow` renders `GrammarArticle` when the open item is a grammar point, `WordDetail` otherwise.

- [ ] **Step 4: Verify.** `npm test && npm run typecheck && npm run build` — PASS, clean. In `/?ui=next`, Grammar guide: 173 points listed with JLPT tags; N5 and Lessons filters and the category pop-up narrow the list; typing `past` filters by title/description; 〜じゃない・〜ではない shows no `Grammar Equations` heading and no empty heading anywhere; a point with lesson notes links to the note and Back returns.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/grammarBlocks.ts web/src/lib/grammarBlocks.test.ts web/src/ui
git commit -m "feat(ui): grammar guide article"
```

---

### Task 14: Settings panel

**Files:**
- Create: `web/src/ui/SettingsPanel.tsx`
- Modify: `web/src/ui/AppWindow.tsx`, `web/src/ui/ui.css`

**Interfaces:**
- Consumes: Task 9 `usePrefs`, `setPref`; Task 8 `PALETTES`, `PALETTE_IDS`, `resolveTheme`.
- Produces: `export default function SettingsPanel(p: { onClose: () => void }): JSX.Element`

- [ ] **Step 1: Build the panel** (`role="dialog"`, `aria-label="Settings"`, 336px, anchored `left: 206px; bottom: 12px`, or `left: 12px` when the sidebar is hidden; focus moves into it on open and back to the Settings button on close). Controls, in order, each a labelled group of `aria-pressed` buttons calling `setPref`:

  | Label | Options (stored value → text) |
  |---|---|
  | Theme | five swatch buttons from `PALETTE_IDS`; each swatch is drawn with that palette's `content`, `accent`, `ink`, `accent2` for the **current** theme, with the Japanese label beneath |
  | Appearance | `auto` Auto · `light` Light · `dark` Dark |
  | Headword font | `kyokasho` Textbook · `mincho` Mincho · `gothic` Gothic · `klee` Klee — each shows 永 in its own face |
  | Japanese text font | `gothic` Gothic · `maru` Rounded · `kyokasho` Textbook · `mincho` Mincho — each shows あ |
  | English definitions | `serif` Serif · `sans` Sans |
  | Text size | `small` Small · `default` Default · `large` Large |

- [ ] **Step 2: Open/close wiring in `AppWindow`.** State `settingsOpen`; toggled by the sidebar's Settings button and ⌘,; closed by Esc (before Esc clears the search), by a `mousedown` outside the panel and the Settings button, and by hiding the sidebar.

- [ ] **Step 3: Verify.** `npm run typecheck && npm run build` — clean. In `/?ui=next`: each of the five themes applies instantly in Light and in Dark (ten combinations; the swatches redraw in dark); Auto follows the macOS setting live when it is switched in System Settings; each font choice changes the headword / Japanese text / gloss; text size scales the list and detail but not the toolbar or sidebar; every choice survives a reload; the detail pane stays visible beside the open panel; Esc closes the panel without clearing the search. In `npm run app:dev`, with Appearance Dark the native right-click menu is dark.

- [ ] **Step 4: Commit**

```bash
git add web/src/ui
git commit -m "feat(ui): settings panel for theme, appearance, fonts and text size"
```

---

### Task 15: Cutover, menus and checklist

**Files:**
- Modify: `web/src/main.tsx`, `web/index.html`, `electron/menu.ts`, `web/src/ui/AppWindow.tsx`, `package.json`, `README.md`, `docs/superpowers/manual-checklist.md`
- Delete: `web/src/App.tsx`, `AppHeader.tsx`, `ThemeToggle.tsx`, `GrammarBrowse.tsx`, `GrammarDetail.tsx`, `SentenceTimeline.tsx`, `WordDetail.tsx`, `SettingsPanel.tsx`, `settings.ts`, `styles.css` (all under `web/src/`)

**Interfaces:**
- Produces: menu-action ids sent on the existing `menu-action` channel — `section:all`, `section:vocab`, `section:grammar`, `section:sentence`, `section:guide`, `toggle-sidebar`, `focus-search`, `toggle-settings`, `nav:back`, `nav:forward`, `word:jisho`, `word:obsidian`.

- [ ] **Step 1: Cutover.** `main.tsx` statically imports `./ui/ui.css`, calls `initAppearance()`, renders `<AppWindow />`; the `?ui` switch, the old imports, the `@fontsource` imports and the `titlebar-drag` code are removed. `index.html`: keep only the paint guard script; set `<title>Japanese Learning</title>`. Delete the files listed above. Remove `@fontsource/noto-sans-jp` from `package.json` and run `npm install` to update the lockfile.

- [ ] **Step 2: `electron/menu.ts`.**
  - App menu: unchanged (About, Settings… ⌘, → `toggle-settings`, Hide, Quit).
  - View: All ⌘1, Vocabulary ⌘2, Grammar Notes ⌘3, Sentences ⌘4, Grammar Guide ⌘5 (→ `section:*`); separator; Show/Hide Sidebar ⌃⌘S (→ `toggle-sidebar`); Search ⌘F (→ `focus-search`); separator; `togglefullscreen`; `toggleDevTools` only when `!app.isPackaged`.
  - Go (new): Back ⌘[ (→ `nav:back`), Forward ⌘] (→ `nav:forward`).
  - Word (new): Look Up on Jisho ⇧⌘J (→ `word:jisho`), Open in Obsidian ⇧⌘O (→ `word:obsidian`).
  - Edit and Window menus unchanged.

- [ ] **Step 3: Handle the ids in `AppWindow`** through `window.desktop?.onMenuAction`, mapping each to the same function its keyboard shortcut or toolbar button calls. Keep the in-page key handlers so the browser dev flow behaves the same; when a menu accelerator and a key handler both fire in Electron, the action must still happen once (the menu accelerator consumes the key event; confirm in Step 5).

- [ ] **Step 4: Docs.** Rewrite `docs/superpowers/manual-checklist.md` for the new window, one unchecked `- [ ]` item per check, grouped: Window (three panes at 1200×800 and at 960×560, bounds remembered, traffic lights aligned, drag regions, full screen); Sidebar (each section, counts, hide/show, scope tabs when hidden); Search and list (IME composition, grouping, sorts, paging, selection focused/unfocused/inactive window, no hover highlight); Detail (typesetting, folded dates, mentions, nested lines, related grammar, date buttons); Grammar guide; Settings (ten theme combinations with the Task 8 test as evidence of contrast, Auto following the system, fonts, text size, persistence); Toolbar and menus (every toolbar button has a working menu item and shortcut); Keyboard only (reach and operate every control without a pointer). Update `README.md` where it describes the UI, shortcuts or settings.

- [ ] **Step 5: Verify everything.**
  - `npm test` — all pass. `npm run typecheck` — clean. `grep -rn "ui=next\|fontsource\|titlebar-drag" web/ package.json` — no matches. `grep -rnE "[⚙☾☀✕←]" web/src` — no matches.
  - `npm run app:build` succeeds; launch `release/mac-arm64/Japanese Learning.app` (see the memory note: unset `ELECTRON_RUN_AS_NODE` if launching from a shell) and walk the checklist, ticking only what was actually performed. Items that need a human (IME, visual judgement) stay unticked and are listed in the hand-back.

- [ ] **Step 6: Commit**

```bash
git add -A web electron package.json package-lock.json README.md docs/superpowers/manual-checklist.md
git commit -m "feat(ui): switch to the new Mac window, new menus, remove the old UI"
```
