# Japanese Learning (macOS app)

One desktop app for 2+ years of italki lesson notes, Genki/Quartet vocabulary
(indexed read-only from the Obsidian vault), and the full grammar reference
(Tofugu + custom points from the sibling japanese-grammar-app repo).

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
Grammar data reads live from `~/Documents/projects/japanese-grammar-app/data`
when present, else the bundled `grammar-data/` fallback
(refresh with `node scripts/copy-grammar-data.mjs`).

## The window

A three-pane Mac window: sidebar | list | detail, with a toolbar on top.
The sidebar picks a section — All · Vocabulary · Grammar notes · Sentences,
one entry per textbook (Genki, Quartet I), and the Grammar guide (Tofugu +
custom points, filtered by JLPT level or Lessons). The search box searches
inside the current section and finds kanji, kana and English. The
toolbar has hide/show sidebar, Back/Forward, and Look up on Jisho / Open in
Obsidian for the open word. Every toolbar item is also in the menu bar.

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
