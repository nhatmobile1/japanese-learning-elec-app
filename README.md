# Japanese Learning (macOS app)

One desktop app for 2+ years of italki lesson notes, Genki/Quartet vocabulary
(indexed read-only from the Obsidian vault), and the full grammar reference
(129 Tofugu points + 44 points from my own lessons, kept in `grammar-data/`).

## Run

Double-click **Japanese Learning.app** (built via `npm run app:build`,
found in `release/mac-arm64/`). The red button hides the window — the app and
its vault watcher keep running; click the Dock icon to bring it back; ⌘Q quits.

## Develop

    npm run dev          # server :3456 + hot-reload UI :5173 in a browser
    npm run app:dev      # the same app inside the Electron shell
    npm test             # parser + search + grammar + API tests
    npm run typecheck
    npm run app:build    # package Japanese Learning.app + dmg into release/

**Database:** the index lives in SQLite via Node's built-in `node:sqlite` module,
so there is no native addon to rebuild between Node and Electron.

## Config

Packaged app: `~/Library/Application Support/japanese-learning-app/config.json`

    { "vaultPath": "...", "grammarDataPath": "...", "port": 3456 }

Dev: env vars win over the file — `VAULT_PATH`, `GRAMMAR_DATA_PATH`,
`DB_PATH`, `PORT`, `HOST` (set `HOST=0.0.0.0` for the Tailscale phone flow).
Grammar data is read from `grammar-data/` in this repo (the packaged app
carries its own copy). Set `GRAMMAR_DATA_PATH` or `grammarDataPath` only to
point at a different folder; if that folder is missing, the app's own copy is
used.

## Grammar data

`grammar-data/` is the source of truth for the Grammar guide; it was moved here
from the older japanese-grammar-app repo, which is no longer read.

    grammar-data/
      tofugu_grammar_complete.json   index of the 129 Tofugu points (scraper-owned)
      custom_grammar.json            index of the 44 lesson points (generated — do not hand-edit)
      grammar_content/               one JSON file per grammar point (173 files)
    tools/grammar/                   maintenance scripts, with their own package.json

To add or edit a lesson point (ids 1001 and up, `source: "lessons"`):

1. Create or edit `grammar-data/grammar_content/<slug>.json` (copy the shape of
   `te-shimau.json`; furigana uses full-width parentheses: `食（た）べる`).
2. `cd tools/grammar && npm run validate-grammar` — must print
   `OK: 44 custom grammar files valid` (the count grows as you add points).
3. `npm run build-custom-index` — regenerates `grammar-data/custom_grammar.json`.
4. Restart the app (or `npm run dev`); grammar is indexed at start.

The other two scripts are rarely needed and rewrite many files, so read the
diff (`git diff grammar-data/`) after either:

- `npm run fetch-grammar` re-scrapes the Tofugu points. It overwrites the
  Tofugu index's content files and never touches the lesson points.
- `npm run generate-furigana` needs `npm install` in `tools/grammar` first
  (kuroshiro + kuromoji). **Do not re-run it casually:** it has an idempotency
  bug that duplicates malformed annotations (for example `聞（聞）`) in files
  it has already processed. Revert unwanted churn.

Both write their side files (a combined copy, a furigana report) to
`tools/grammar/out/`, which is git-ignored and not shipped with the app.

The 129 scraped explanations belong to **Tofugu** — personal study use only;
the original pages are the current version. The 44 lesson points are my own notes.

## Grammar notes from the vault

Each `.md` file directly in the vault's `grammar/` folder (not one starting
with `_` or `.`) is also a page in the Grammar guide, listed first and tagged
**Your notes**. The JLPT, Lessons and category filters leave these pages out.
The app only reads the files. To see an edit to the page that is open, open
another item and then the page again; to see a new or renamed note in the list,
re-enter the Grammar guide.

- **Title:** the first `# ` heading, else the file name.
- **Description:** `description:` in the frontmatter, else an all-italic line
  directly under the title.
- **Address:** `note-` plus the file name in lower case, or a short hash of the
  name if it has anything but `a-z`, `0-9` and `-`.
- **Markdown:** `##` and `###` headings, paragraphs, quotes and callouts, flat
  lists, fenced blocks and tables. Inside text: `**bold**`, `*italic*`,
  `` `code` ``, `<br>` and furigana as `漢字（かな）`; anything else shows as
  plain text.

The Grammar guide's search finds these pages by title and description only.
Search in **All** also finds single rows and columns of their tables: up to
three **Charts** hits above Words, each opening the page at that spot. A chart
hit opens by itself only when there are no other results.

A table is searchable if it has a header row with a `|---|` line under it, every
line starts and ends with `|`, and it is not inside a quote or callout. Without
the outer `|`s it shows as plain text. Leave the first header cell empty to make
a grid, where the first column labels the rows and is not searched:

    |   | 本（ほん）      |
    |---|-----------------|
    | 1 | 一本（いっぽん） |

A cell is matched mainly on its text before the first `<br>`, and `・`, `／` or
` / ` there separates alternatives.

## The window

A three-pane Mac window: sidebar | list | detail, with a toolbar on top.
The sidebar picks a section — All · Vocabulary · Grammar notes · Sentences,
one entry per textbook (Genki, Quartet I), and the Grammar guide (your vault
notes, Tofugu and custom points; the last two can be filtered by JLPT level or
Lessons). The search box searches inside the current section and finds kanji,
kana and English. The toolbar has hide/show sidebar, Back/Forward, and Look up
on Jisho / Open in Obsidian for the open word. Every toolbar item is also in
the menu bar.

| Key | Action |
|---|---|
| ↑ / ↓ | move the selection, from the search field or the list |
| ⌘F or / | focus search |
| Esc | close Settings, otherwise clear the search |
| ⌘1–⌘5 | All · Vocabulary · Grammar notes · Sentences · Grammar guide |
| ⌘[ / ⌘] | Back / Forward |
| ⌃⌘S | hide/show sidebar |
| ⇧⌘J / ⇧⌘O | Look up on Jisho / Open in Obsidian (app only) |
| ⌘, | Settings |

**Settings** (sidebar foot, or ⌘,): five themes (瑠璃と月, 若草, 桔梗, ポニョ, 辞書),
Appearance Auto/Light/Dark, headword and Japanese text fonts, serif or sans
English definitions, and text size. They are kept per machine and apply
before the window first paints.
