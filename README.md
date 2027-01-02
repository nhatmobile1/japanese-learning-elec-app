# Japanese Learning (macOS app)

One desktop app for 2+ years of italki lesson notes, Genki/Quartet/Minna no Nihongo vocabulary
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
`DB_PATH`, `PORT`, `HOST` (set `HOST=0.0.0.0` for the Tailscale phone flow),
`DICT_PATH`, `DICT_CHOICES_PATH`.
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

## Songs

A song is a `.md` file directly in the vault's `songs/` folder (not one starting
with `_` or `.`). It is listed under **Songs** in the sidebar and has its own
page: the lyrics with readings above the kanji and the English under each line,
and the words of the song. The app only reads the file. This made-up note shows
the format:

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

- **Title:** the first `# ` heading. `artist:` in the frontmatter is optional.
- **Lyrics:** a `[!quote]` callout, one `sung text - English` per line. A bare
  `>` line separates stanzas. The sung text is shown exactly as typed.
- **Words:** the `[!example]` and `[!tip]` callouts. Their lines become words of
  your notes, but never replace the main line or the kind of a word that a lesson
  or a textbook has.
- The lyric lines are shown on the song's page only; search does not find them.

A word's page lists the songs it is in, and a song's title there opens the song.
The index is rebuilt once at the first start after this change. Lyrics are kept
for private study, so keep the vault's remote private.

## Dictionary data

A vocabulary word's page has two sections from the dictionary files of the
Electronic Dictionary Research and Development Group (EDRDG). **Dictionary**
shows the meanings, the other spellings and readings, and an example sentence.
**Kanji** shows each kanji's meanings, readings, stroke count, grade and parts.
When a word fits several dictionary entries, you choose one on its page. Those
words are listed under **Dictionary review** in the sidebar.

Under each kanji the page also lists your other vocabulary words written with
it, most studied first. Press one to open it.
A verb or adjective that has a dictionary entry also gets a **Forms** table of
its conjugations, worked out by rule from the entry's word type. A few verbs
have a row that is well formed but that people do not say.

Dictionary details come from the JMdict/EDICT and KANJIDIC dictionary files and the KRADFILE and RADKFILE kanji component files. These files are the property of the Electronic Dictionary Research and Development Group, and are used in conformance with the Group's licence.
(<https://www.edrdg.org/edrdg/licence.html>)

Example sentences come from the Tanaka Corpus, maintained by the Tatoeba project, and are used under the Creative Commons Attribution 2.0 France licence.
(<https://tatoeba.org/>)

The SKIP codes stored with the kanji data were developed by Jack Halpern (Kanji Dictionary Publishing Society) and are used with his permission.
(<https://www.kanji.org/>)

### Build the data

    npm run dict:build -- [--names] [--all-sentences] [--offline]

This downloads the files from `https://www.edrdg.org/pub/Nihongo/` into
`dict-data/downloads/` and builds `dict-data/reference.db` from them. The app
itself never uses the network. `dict-data/` is not committed, so a new checkout
needs this command before `npm run app:build`. A build that fails leaves the
earlier `reference.db` as it was.

- `--offline` downloads nothing and builds from the files already in
  `dict-data/downloads/`.
- `--names` adds the name dictionary (JMnedict).
- `--all-sentences` keeps all the example sentences for each word, not only the
  best few.

The app does not use what `--names` and `--all-sentences` add yet. The default
file is about 83 MB and builds in a few seconds once the downloads are in place.
With both switches it is about 290 MB.

### Refresh the data

About once a month:

1. `npm run dict:build`
2. `npm run app:build`
3. Quit the app (⌘Q; the red button only hides it) and open the new one.

Settings, under **Sources**, shows the date of the data and says when it is more
than a month old.

### Where the data is read from

The first of these that is set:

1. `DICT_PATH`
2. `dictPath` in `config.json`
3. the copy inside the built app
4. from source, `dict-data/reference.db`

In the built app, if the file named by `DICT_PATH` or `dictPath` is missing or
cannot be used, the app's own copy is used. With no usable file, word pages show
your notes only.

### Your choices

The entries you choose are saved in
`~/Library/Application Support/japanese-learning-app/dictionary-choices.json`,
or in `data/dictionary-choices.json` when run from source with `npm run dev`.
`DICT_CHOICES_PATH` or `dictChoicesPath` in `config.json` names another file.
This is the one file here that a backup would want: the dictionary data can be
built again, your choices cannot.

The app reads the file once, when it starts, and rewrites the whole file at each
save. Edit it by hand only while the app is closed, or the next save replaces
your edit. A file the app cannot read is never overwritten: saving a choice
fails until you repair or remove the file and restart the app.

Choices are made on this Mac. When `HOST` opens the app to other devices
(`HOST=0.0.0.0`), they can read it, but a save from them is refused and the page
shows "Couldn't save your choice."

## Importing Minna no Nihongo vocabulary

A development tool, separate from the app, that turns the textbook's vocabulary
into note files: one per lesson and an index page. It writes only into the
folder you name.

Download the source file by hand from <https://github.com/vitto4/MinnaNoDS> at
version 1.1.2, and keep it outside this repository. Then:

    npm run minna:import -- --source <minna-no-ds.yaml> --out <folder> [--notes <copy of the index>] [--reference <reference.db>]

- `--out` must be a new or empty folder.
- `--notes` gives textbook words the spelling your notes use. It must be a copy
  of the app's index; a file under `Library/Application Support` is refused.
- `--reference` is the dictionary file, `dict-data/reference.db` if not given
  (see [Build the data](#build-the-data)).

The tool reads each lesson file back with the app's own parser. If anything is
unsettled or would be read differently, it lists the problems and writes
nothing. Otherwise it writes the files and `report.json`. Then, in this order:

1. Check the files and the report.
2. If the installed app was built before Minna no Nihongo was added, rebuild it
   first (`npm run app:build`). An older build files every Minna no Nihongo word
   under Quartet I.
3. Copy the `minna` folder into the vault's `vocabulary` folder, so that it
   becomes `vocabulary/minna/`. A `minna` folder anywhere else in the vault is
   not read.
4. Restart the app once after copying, so the word list is built in its usual
   order.

## The window

A three-pane Mac window: sidebar | list | detail, with a toolbar on top.
The sidebar picks a section — All · Vocabulary · Grammar notes · Sentences,
one entry per textbook (Genki, Quartet I, Minna no Nihongo), and the Grammar guide (your vault
notes, Tofugu and custom points; the last two can be filtered by JLPT level or
Lessons). The search box searches inside the current section and finds kanji,
kana and English. The toolbar has hide/show sidebar, Back/Forward, and Look up
on Jisho / Open in Obsidian for the open word. Every toolbar item is also in
the menu bar.

A word's page uses one, two or three columns by the width of the detail pane:
the dictionary, the kanji and your notes side by side in a wide window, one
column in a narrow one. Hiding the sidebar gives the pane more room.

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
