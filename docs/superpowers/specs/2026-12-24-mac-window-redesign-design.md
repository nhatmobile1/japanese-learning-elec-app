# Mac Window Redesign — Design

**Date:** 2026-12-24
**Status:** Approved by owner (2026-12-24)
**Prototype:** `.superpowers/brainstorm/35150-1798127534/content/window-v7.html`
(clickable, illustrative; where it and this document disagree, this document
wins. It embeds real lesson lines from the vault, so it stays untracked.)

## 1. Intent

The app works, but its owner says it "still looks home made". A design review
found the cause: the UI is a centred web page inside a window, not a Mac
window. The column jumps from 760px to 1400px when a detail opens, 30% of the
window is chrome before the first result, hover paints the selection
highlight, raw note markup (`*n.*`, `◎`, `Genki L07` beside `Genki L7`) shows
through, and controls are text glyphs (⚙ ☾ ✕).

This project rebuilds the window as a Mac reference app — sidebar, list,
detail — and typesets the content, while keeping what gives the app its
character: the five 伝統色 palettes, hairline geometry, and textbook tags.

The owner approved the direction and the prototype in conversation. The
choices marked **(owner)** below are theirs; everything else is the
designer's call and can be changed without going back to them only if it
does not alter what they saw in the prototype.

## 2. Goals, non-goals, anti-goals

**Goals**

- The window reads as a native Mac app: stable panes, a real toolbar, a
  sidebar, system-sized type, system light/dark by default.
- Content is typeset, never raw: furigana above kanji, cleaned glosses,
  formatted dates, de-duplicated textbook tags.
- Selection, keyboard movement and focus behave like a Mac list.
- The owner can choose theme, appearance, fonts and text size in Settings.
- Nothing the app can do today is lost (search, browse and sort, sentences,
  grammar guide, lesson links, ⌘-shortcuts, IME-safe typing).

**Non-goals**

- New study features (flashcards, SRS, progress tracking).
- Changes to search ranking, vault parsing, or the SQLite schema.
- Resizable panes, multiple windows, vibrancy/translucency, a Help book.
- Jumping to the exact line in Obsidian (the note opens; the line does not).
- Windows/Linux styling, layouts narrower than the minimum window size, or
  a sidebar that hides itself or overlays the list.

**Anti-goals** (failure even if it technically works)

- Layout that shifts when a row is selected or a section changes.
- Hover that looks like selection.
- Any raw markdown, part-of-speech code or marker glyph visible in content.
- Text-character icons.
- A keyboard-only user getting stuck, or IME composition being interrupted.
- Losing a palette, or a palette that fails 4.5:1 text contrast.

## 3. Constraints

- Stack stays: React 19 + Vite, Hono server, `node:sqlite`, Electron shell.
  No new runtime dependencies are expected; adding one needs a stated reason.
- macOS only. Fonts must be ones macOS ships (see §8).
- The vault is read-only. The DB schema does not change.
- There is no DOM test environment (no jsdom/testing-library). Logic that
  needs tests must live in pure modules; see §13.
- The browser dev flow (`npm run dev`, no `window.desktop`) must keep working.

## 4. Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| A. Rebuild the window as a Mac reference app | Most work; fixes the root cause | **Chosen (owner)** |
| B. Polish the centred page in place | About a third of the work; still reads as a web page in a window | Rejected |

Within A, the owner chose between prototype variants:

- **Navigation:** sidebar **(owner)** over scope tabs. Tabs remain only as a
  fallback when the sidebar is hidden.
- **Search field:** above the list it filters **(owner)** over the toolbar.
- **Toolbar contents:** sidebar toggle, back/forward, title, and two word
  actions — Look up on Jisho and Open in Obsidian **(owner; a Copy button was
  shown and removed at their request)**.
- **Settings:** an item at the bottom of the sidebar opening an appearance
  panel with theme, appearance, fonts and text size **(owner)**.

## 5. Window structure

```
┌──────────┬───────────────────────────────────────────────────────────┐
│ ● ● ●    │ [▯] ‹ ›  All                                   [辞] [↗]   │ 52px toolbar
│          │          9,656 words · 19,795 entries                     │
│ Library  ├────────────────────┬──────────────────────────────────────┤
│  All     │ [🔍 Search…      ] │                                      │
│  Vocab…  │ Recently studied ⌄ │   上司  じょうし                      │
│  Grammar…│ ────────────────── │   boss                               │
│  Sentenc…│ 上司 じょうし   15 │   15 lessons · May 2024 – Dec 2026   │
│ Textbooks│ boss        lessons│                                      │
│  Genki   │ 試合 しあい Genki12│   Studied on 15                      │
│  Quartet │ match/game         │   [Dec 14, 2026] [Oct 26, 2026] …    │
│ Reference│ …                  │   Mentioned in 11                    │
│  Grammar…│                    │   Dec 14, 2026  同僚と上司も…         │
│          │                    │                 my coworkers and…    │
│ ⚙ Settings                    │                                      │
└──────────┴────────────────────┴──────────────────────────────────────┘
  198px       344px                remaining width
```

- Three fixed columns at full window height. Each of sidebar, list and detail
  scrolls independently; the window itself never scrolls.
- Widths: sidebar 198px, list 344px, detail the rest. Detail content is
  capped at 720px and left-aligned with 40px side padding.
- Default window 1200×800, minimum 960×560. Size and position persist
  between launches (stored by the shell in its user-data folder).
- The sidebar is shown or hidden only by the user (toolbar button, ⌃⌘S,
  View menu); the choice is remembered. There is no automatic hiding: at the
  minimum width all three panes still fit (detail 418px). This is a
  two-state sidebar, never an overlay.
- The old single-pane mode (detail replacing the list under 900px) and the
  centred 760px column are removed.
- Title bar: `hiddenInset`, traffic lights vertically centred in the 52px
  band at the top of the sidebar. The sidebar's top 52px and the toolbar are
  window-drag regions; every control inside them is no-drag.
- When the sidebar is hidden the toolbar gains 88px of left padding so its
  controls clear the traffic lights.

## 6. Navigation model

One piece of state, the **location**, drives everything:

```
{ section, query, sort, level, category, open: { type: 'word' | 'grammar-point', id } | null }
```

**Sections** (sidebar items, in order)

| Group | Item | Lists | Shortcut |
|---|---|---|---|
| Library | All | vocab + grammar notes | ⌘1 |
| Library | Vocabulary | kind `vocab` | ⌘2 |
| Library | Grammar notes | kind `grammar` (from lessons) | ⌘3 |
| Library | Sentences | kind `sentence` | ⌘4 |
| Textbooks | one item per textbook in the index (today: Genki, Quartet I) | that textbook's vocab | — |
| Reference | Grammar guide | the Tofugu + custom grammar points | ⌘5 |

Sidebar items show a count where one is cheap to get (All, Grammar guide at
minimum). The current item uses `aria-current`.

**Selection.** The detail pane always shows the *open item*. New results
(new query, section, sort or filter) select the first row and open it, so
the only "nothing open" state is an empty list. This replaces today's
behaviour where clearing the search closed the detail: clearing now returns
to the section's browse list with its first row open.

**Links inside the detail pane** (word → grammar point, grammar point →
lesson note) open their target in the detail pane and leave the section and
the list exactly as they are. If the target happens to be a loaded row it
is selected; otherwise no row is selected until the user picks one. No
section switch, no page hunting, no new server parameter. The same rule
covers Back to a location whose item is not in the list's first page: the
item opens, the list shows from the top with no row selected.

**Query.** Changing section keeps the typed query and re-runs it in the new
section, as today's kind tabs do. This holds for the sidebar, ⌘1–⌘5 and the
fallback scope bar alike (the prototype's sidebar clears the query; that is
a prototype shortcut, not the design). Only the clear button and Esc empty
the field.

**History.** Back/forward (toolbar, ⌘[ / ⌘], Go menu) step through locations.
A new entry is pushed when the user clicks a row, changes section, or follows
a link inside the detail pane (word → grammar point, grammar point → lesson
note). Arrow-key movement and typing in the search field replace the current
entry instead of pushing, so Back never replays keystrokes. History is
in-memory only.

## 7. The panes

### 7.1 Toolbar (52px)

Leading: hide/show sidebar, back, forward, then a two-line title — section
name (13px bold) over a count line (11px muted), e.g. "All" /
"9,656 words · 19,795 entries".
Trailing: **Look up on Jisho** and **Open in Obsidian**, icon-only with
tooltips, disabled when nothing is selected or in the Grammar guide.

- Jisho opens `https://jisho.org/search/<term>` in the default browser.
- Open in Obsidian opens the note of the selection's most recent lesson
  occurrence, or its textbook file when it has no lesson occurrence, using
  `obsidian://open?path=<absolute file path>`.

### 7.2 List pane

Top to bottom: search field, scope bar (only when needed), list header, list.

- **Search field:** 28px, magnifier, clear button when non-empty.
  Placeholder "Search 日本語, かな, or English" ("Search grammar" in the
  Grammar guide). Searches as you type with the existing 100ms debounce and
  IME composition guards. It searches within the current section:
  All/Vocabulary/Grammar notes/Sentences map to the existing `kind`
  parameter; a textbook section adds the textbook filter (§11); the Grammar
  guide filters its already-loaded points client-side by title and
  description.
- **Scope bar:** in the Grammar guide, JLPT level: All, N5, N4, N3, N2,
  Lessons. In other sections it is absent, except when the sidebar is hidden,
  where it shows All / Vocab / Grammar / Sentences as the fallback switcher.
- **List header:** left, a pop-up showing the current order; right, a count.
  - Browsing words: order is Recently studied / あいうえお / Most seen /
    Chapter (Chapter for vocab only; default for textbook sections).
  - Searching: a plain "Best match" label, count "N found" (the server
    returns at most 50 results; N is the number returned).
  - Grammar guide: the pop-up is the category filter ("All categories" plus
    the existing categories). This replaces the four wrapped rows of
    uppercase category tabs.
- **Rows** are two lines, about 52px:
  - line 1: term (15px semibold) and reading (12px muted; hidden when the
    term is longer than 9 characters);
  - line 2: cleaned gloss (12.5px), one line, ellipsis;
  - trailing: first textbook tag (with "+N" when there are more), and
    "N lessons" or, for a single lesson, its month ("May 2024").
  - Nothing in a row may clip mid-glyph; long content truncates with an
    ellipsis.
- **Grouping:**
  - Search in All: groups "Words", "Grammar guide", "Sentences", in that
    order, each keeping server order; empty groups are omitted.
  - Chapter order: groups "Lesson N".
  - Sentences: groups by month ("December 2026"). Sentence rows are keyed
    by entry id (a few share a normalised term); their detail is fetched by
    normalised term as today.
- **Paging:** the next page loads automatically when the list is scrolled
  near its end. The "Load more" button is removed.
- **Selected row:** solid accent fill with white text while the list or the
  search field has focus; a neutral grey fill when focus is elsewhere or the
  window is inactive. Hover does not change a row's appearance.
- **Empty:** "No matches for “query”" centred in the list; the detail pane
  shows a one-line hint that Esc clears the search.

### 7.3 Detail pane — word, grammar note, sentence

Header:

- headword at 46px in the headword font (28px when longer than 9
  characters), reading beside it in the accent colour at 17px;
- gloss at 19px in the definitions font;
- one meta line: part of speech · textbook tags · "N lessons" ·
  "May 2024 – Dec 2026" (first to last seen). Absent parts are omitted.

The header renders at once from the row; the sections below fill in when the
detail request returns. While a new selection loads, the previous sections
are replaced by nothing (no spinner, no stale content from another word).

Sections, each a 12px semibold muted heading with a count and a hairline:

1. **Textbook** — one row per distinct chapter label (§9). The vault holds
   two Genki folders that index the same chapter as `Genki L07` and
   `Genki L7`; only the first occurrence is shown and it is the one Open in
   Obsidian uses.
2. **Studied on** — only when more than two lesson occurrences are "plain"
   (the line is just the word and its gloss, with no children and no parent):
   those collapse into a wrapping strip of dates.
3. **Lesson notes** (or **Lessons** when nothing was collapsed) — the
   remaining lesson occurrences.
4. **Mentioned in** — first 8, with "Show all N" expanding in place. The
   headword is highlighted inside each sentence where it appears literally.
   N is what the server returns (it caps mentions at 100); no new totals.
5. **Related grammar** — the existing grammar-reference links; following one
   opens that point in the Grammar guide and pushes history.

Occurrence rows are a two-column grid: a 104px left cell and the content.

- Left cell: the lesson date ("Dec 14, 2026") or the textbook tag with the
  Japanese part of its section name beneath. The cell is a button that opens
  that occurrence's note in Obsidian (designer's call; not in the prototype).
- Content: Japanese line (15px, line-height 1.9, furigana as ruby), English
  beneath (13px, secondary colour). Children are indented 16px below. A
  nested occurrence shows its parent line above it in muted 13px, then the
  matched line indented.

### 7.4 Detail pane — grammar guide article

Title at 34px in the headword font, description at 17px in the definitions
font, then a meta line (JLPT tag, first category, "From your lessons" tag).
Then "From your lessons" links (existing behaviour), then the article blocks
restyled to the new scale: headings 17px bold, paragraphs 14px/1.75, examples
in a bordered 4px-radius block with Japanese over English, formulas and
tables as today.

A heading with no content before the next heading (or the end) is dropped;
this removes the stray "Grammar Equations" heading. "Table of Contents"
stays filtered out.

### 7.5 Settings panel

Opened by the Settings item at the bottom of the sidebar or by ⌘, (app
menu). A 336px non-modal panel anchored beside the sidebar's foot, so the
list is covered but the detail pane stays visible as a live preview. It
closes on Esc, on a click outside, or on a second click of Settings. When
the sidebar is hidden and ⌘, is used, the panel sits at the window's
bottom-left corner instead.

| Setting | Options | Default |
|---|---|---|
| Theme **(owner)** | 瑠璃と月, 若草, 桔梗, ポニョ, 辞書 — swatches drawn in the current appearance | 瑠璃と月 |
| Appearance | Auto (follow system) / Light / Dark | Auto |
| Headword font **(owner)** | Textbook, Mincho, Gothic, Klee — each button shows 永 in its face | Textbook |
| Japanese text font **(owner)** | Gothic, Rounded, Textbook, Mincho — each shows あ | Gothic |
| English definitions | Serif / Sans | Serif |
| Text size | Small / Default / Large — scales list and detail content, not chrome | Default |

All settings apply immediately and persist in `localStorage`, read before
first paint so there is no flash. An existing stored `theme` of `dark` or
`light` migrates to the matching Appearance; no stored value means Auto.
The header's gear and moon buttons, and the petal animation, are removed.

## 8. Visual system

**Colour.** Each palette × appearance supplies seven base tokens; every other
colour is derived, so a palette is only ever seven values.

| Token | Role |
|---|---|
| `bg` | list pane; base for sidebar and toolbar tints |
| `content` | detail pane background |
| `ink`, `muted` | primary and tertiary text |
| `line` | hairlines |
| `accent` | selection, links, readings, focus |
| `accent2` | textbook tags, search-hit highlight tint |

The ten value sets are the existing ones in `web/src/styles.css`, unchanged,
mapped `--bg → bg` and `--surface → content`, with one exception: 辞書 light
uses `content #ffffff` and `bg #f4f5f6` so the reading pane is the white one.

Derived (as in the prototype): sidebar = bg darkened toward ink (93/7 light;
bg 84% + black in dark); toolbar = bg 96% + ink; secondary text = ink 70% +
muted; strong hairline = line 70% + muted; selection fill = accent in light,
accent 50% + bg in dark, always with white text; search-hit highlight =
accent2 26% over content. JLPT tag colours keep their existing light and
dark values.

Every text/background pair must reach 4.5:1, including the placeholder (the
current one is about 2.1:1) and text on both selection fills. The
prototype's formulas do not achieve this everywhere: `muted` on the sidebar
and toolbar tints, secondary text on the selection, and `muted`/`accent2`
on the grey unfocused selection fall to 3.6–4.5 in several palettes. Where
the three rules conflict, they yield in this order:

1. The seven base values of each palette never change.
2. 4.5:1 is met for every pair in all ten combinations.
3. The derivations above are starting points and give way: change a tint
   percentage, or point small chrome text at the secondary-text token
   instead of `muted`, and on a selected row use the row's primary text
   colour for all of its text. New derived tokens are fine; new base values
   are not.

**Type.** Chrome uses the system font at 13px. Japanese uses system-installed
faces only; the bundled Noto Sans JP dependency is removed.

| Choice | Stack |
|---|---|
| Gothic | Hiragino Sans |
| Rounded | Hiragino Maru Gothic ProN |
| Mincho | Hiragino Mincho ProN |
| Textbook | YuKyokasho Yoko → YuKyokasho → Klee → Hiragino Mincho ProN |
| Klee | Klee → YuKyokasho → Hiragino Mincho ProN |
| Serif (definitions) | New York / `ui-serif` → Iowan Old Style → Georgia |

Textbook and Klee were confirmed present on the owner's Mac; the fallbacks
cover a Mac without them. Whether `ui-serif` resolves to New York inside
Electron's Chromium must be checked; Iowan Old Style is the acceptable
result if it does not. `lang="ja"` is set on every piece of Japanese text; the page itself stays
`lang="en"` because the chrome is English.

**Geometry.** Chrome follows the Mac: 6px radius on buttons, segmented
controls and the selected row, 7px on the search field. Content keeps the
app's sharp identity: 1px hairlines, 3px radius on tags, 4px on example
blocks. The only shadow is the settings panel's.

**Icons.** One inline-SVG set, 1.4px stroke, drawn on 16px (sidebar) and 18px
(toolbar) grids. No text-character icons anywhere.

**Motion.** Only 120ms colour transitions on controls. The headword "stamp",
the row cascade, the spring-scale presses and the petal are removed.
`prefers-reduced-motion` disables the remaining transitions.

## 9. Content typesetting

Pure functions in `web/src/lib/`, each unit-tested, used by every view:

- **Gloss cleaning** → `{ text, pos }`. Strips the part-of-speech codes the
  search ranker already whitelists (`n.`, `u-v.`, `ru-v.`, `irr-v.`, `adv.`,
  `adj.`, `i-adj.`, `na-adj.`, `exp.`, `suf.`, `pre.`, `pref.`, `part.`,
  `pron.`, `conj.`, `int.`, `num.`, `ctr.`) plus the others present in the
  index (`い-adj.`, `な-adj.`, `vt.`), with or without surrounding
  `*`, strips marker glyphs (◎ ○ ● ★ ☆) and stray asterisks, and returns the
  first code as a readable label ("noun", "ru-verb", "expression" …). It
  must not eat ordinary words that end in a period ("Thank you."). The list
  is whatever codes the live index actually contains; check it against the
  data, because a code left visible is an anti-goal failure.
- **Source label.** `Genki L07` and `Genki L7` both become "Genki 7";
  `Genki G` (the greetings chapter, which has no lesson number) becomes
  "Genki Greetings"; a word's tags are de-duplicated by label.
- **Line splitting.** A raw note line splits into Japanese and English at
  the first dash that is followed by whitespace; the English half goes
  through gloss cleaning.
- **Furigana.** Extend the existing `parseFurigana`: `漢字（かな）` already
  becomes ruby over the kanji run; additionally a mixed run such as
  `お母さん（おかあさん）` becomes ruby over the whole run when the reading
  starts with the run's leading kana and ends with its trailing kana.
  Parenthesised non-kana text is left alone, as today.
- **Dates.** Lesson dates display as "Dec 14, 2026"; months as "May 2024".
- **Plain-occurrence test** for the "Studied on" collapse (§7.3).

## 10. Keyboard and accessibility

| Key | Action |
|---|---|
| ↑ / ↓ | move the selection, from the search field or the list |
| ⌘F or / | focus and select the search field |
| Esc | close Settings; otherwise clear the search |
| ⌘1–⌘5 | sections (§6) |
| ⌘[ / ⌘] | back / forward |
| ⌃⌘S | hide/show sidebar |
| ⌘, | Settings |

- Tab order: sidebar → search → list → detail. The list is one tab stop
  (`role="listbox"`, rows `role="option"`, `aria-activedescendant`).
- Every control has a visible focus ring (3px, accent at 55%).
- All existing IME composition guards stay.

## 11. Server changes

No schema change. Additions to existing routes, each with tests:

- `GET /api/browse`: accept `kind=all` (vocab + grammar rows of `words`,
  same sorts except Chapter); accept optional `textbook=<name>` with
  `kind=vocab`, returning only words that have an entry from that textbook.
- `GET /api/search`: accept the same optional `textbook` filter.
- `GET /api/status`: add `counts` (`vocab`, `grammar`, `sentence`),
  `textbooks` (`[{ name, count }]`, names as they appear before the
  chapter suffix, e.g. "Genki", "Quartet I"; `Genki G` belongs to "Genki",
  not to a textbook of its own), and `vaultPath`.
- Chapter order inside a textbook section uses that textbook's chapter for
  each word, not the stored `chapter_sort` (which reflects only a word's
  first textbook; 178 words are in both Genki and Quartet I). The greetings
  chapter sorts first under a "Greetings" group.

## 12. Shell changes

- Window: sizes from §5, traffic-light position for the 52px band, bounds
  persistence.
- Preload gains `openExternal(url)` and `setAppearance(mode)`.
  - The main process opens only `obsidian://open?…` and
    `https://jisho.org/…` URLs and ignores anything else.
  - `setAppearance` sets `nativeTheme.themeSource` (`system`/`light`/`dark`)
    so native menus and scrollbars match the Appearance setting.
  - In the browser dev flow, links fall back to ordinary navigation.
- Menu: View gets the five sections (⌘1–⌘5), Show/Hide Sidebar (⌃⌘S) and
  Search (⌘F); a new Go menu has Back and Forward; a new Word menu has Look
  Up on Jisho and Open in Obsidian. Every toolbar item therefore has a menu
  equivalent. Toggle Developer Tools appears only in unpackaged builds.

## 13. Testing and verification

- Unit tests (vitest) for every function in §9, for the history model in §6
  (push vs replace, back/forward bounds), and for result grouping.
- Server tests for each addition in §11, following `src/app.test.ts`.
- The existing 148 tests stay green; `npm run typecheck` stays clean.
- UI behaviour is verified by a one-off browser pass driven by the builder
  (nothing committed, no new dependency) and by updating
  `docs/superpowers/manual-checklist.md` to the new window: all ten
  palette × appearance combinations with their contrast ratios computed,
  each section, search with IME, keyboard only, sidebar hidden, the 960px
  minimum width, settings persistence across relaunch, both toolbar actions
  in the packaged app.
- Done means `npm run app:build` produces an app that passes that checklist.

## 14. Left to the builder

- Component and file breakdown of the UI (today's `App.tsx` holds all state
  in 514 lines; splitting it is expected), and how the stylesheet is
  organised.
- SQL for the textbook filter and counts.
- Native `<select>` versus a custom menu for the two list-header pop-ups,
  provided keyboard and screen-reader behaviour is correct.
- How Text size is implemented, and exact spacing where this document gives
  none — match the prototype.
- Suggested order: content helpers → server additions → shell → UI rebuild
  → keyboard/accessibility pass and checklist.
