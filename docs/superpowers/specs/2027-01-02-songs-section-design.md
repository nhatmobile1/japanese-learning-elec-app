# Songs: a sing-along sheet and its words

Date: 2027-01-02

## 1. Intent

The owner learns Japanese songs by listening and singing along. Plain lyrics are hard to follow
against the music, so the owner types each line the way it is sung: spaces where the singer
breaks, stretched syllables where a note is held, and a kana reading on the kanji they do not
know. They want a place in the app to read such a sheet while the song plays, with the meaning
of each line at hand, and they want the song's vocabulary to become words in the app like any
other word in their notes.

## 2. Goals, non-goals, anti-goals

**Goals**

- A song is one note in the vault: its lines as sung, an English line for each, and its words.
- The app gains a "Songs" section that lists the songs and shows one as a sheet: each sung line
  exactly as typed, with readings above the kanji that have one, and its English under it.
- The English can be hidden and shown again with one control, and the choice is remembered.
- The song's words are listed on its page, and each opens its word page.
- A word listed in a song is a word of the notes: it is in All and Vocabulary, has its
  dictionary details, and its page names the song.

**Non-goals**

- No sound: the app does not play, fetch or link to music, and does not follow the song in time
  (no highlighted line, no scrolling by itself).
- No lyrics from anywhere but the owner's notes. The app looks nothing up.
- The lines of a song are not sentences of the notes in this version: they are not in the
  Sentences section, not found by the main search, and not listed as mentions on a word page.
- The app does not work out a song's words from its lines. The words are the ones written in
  the note.
- No editing in the app, no menu-bar item and no keyboard shortcut for the section.
- No romaji, as input or as display.

**Anti-goals**

- The app changing a sung line in any way: joining what the owner spaced, "correcting" a held
  note, moving a line break. The sheet is wrong the moment it differs from what was typed.
- A song changing a word the other notes already have: its main line (term, reading, meaning)
  and its kind (vocabulary or grammar) must keep coming from the lessons and textbooks. Songs
  use words loosely.
- Song notes changing what the Lessons, Textbooks or Sentences show. A word that is only in a
  song is a word of the notes and appears wherever such words appear (section 7); nothing else
  moves.

## 3. Constraints

- The app never writes to the vault. Song notes are written by hand or by an assistant that
  follows the vault's `_claude-formatting-guide.md`, which is the authority on line format and
  gains a section for songs (section 5.4).
- The notes index is a rebuildable copy of the vault. Its layout changes in this work
  (section 6.2); that is approved by approving this document.
- Tests and hand checks never touch the real vault, the owner's index or port 3456. Hand checks
  use a scratch copy of the vault and port 3470.
- Lyrics belong to their writers. They are kept for the owner's private study only: no lyric
  line goes into this repository (tests and documents use made-up lines), and the vault's remote
  stays private.
- Every Japanese string in the interface carries `lang="ja"`. Colours come from theme tokens
  only, text keeps a contrast of 4.5:1 in all ten palette sets, and the only motion is the
  120 ms `background-color` / `color` change the controls already have.

## 4. Approaches

1. **A note with a sheet and a word list; the sheet is read like a grammar-note page and the
   words are indexed (chosen).** The app already keeps the owner's grammar notes as pages held
   in memory beside the index (`NoteStore`), and indexes the lines of their callouts. A song
   works the same way: the sheet is a page, the word lines are index entries under a new source
   type. The sheet keeps its text untouched because it never passes through the word index.
2. **Everything in the index.** Each sung line becomes a sentence entry of a song source and the
   page is drawn from the index. The lines would then appear in Sentences, in search and as
   mentions, which sounds useful, but a sung line is spelled for singing (`どう　して`,
   `止まーあって`), so most of those matches would fail or mislead, and stanza breaks and exact
   spacing would need new columns. More change for a worse result.
3. **A page only, nothing indexed.** No change to the index, but a word that is only in a song
   would have no word page and no dictionary details, and a word page could not name the song.
   That misses half of what the owner asked for.

The owner saw a mock-up of approach 1 inside the app on 2027-01-02 (sidebar item, list of songs,
sheet with English under each line, the switch, the word list) and asked for it to be built as
shown.

## 5. The song note

### 5.1 Where and what

A song is a `.md` file directly in the vault's `songs/` folder (the folder name in any letter
case, as with the other folders). Files and folders starting with `_` or `.` are not read, and
neither is a file in a folder inside `songs/`. The file name is free and may be Japanese.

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
> -   雨（あめ）- rain
> -   忘れる（わすれる）- to forget

> [!tip]+ Grammar & Patterns
> -   〜ている - is doing
```

(The lines above are made up for this document.)

- **Title:** the first `# ` heading; a reading in full-width brackets after a kanji run is its
  reading. Without a heading, the file name without `.md`.
- **Artist:** the `artist:` value of the frontmatter. Optional.

### 5.2 The sheet

- The sheet is every bullet of every `[!quote]` callout, in file order. The text after the
  callout marker ("Lyrics", "Chorus") is free and not shown.
- A line is `sung text - English`, split by the same separator rule as every other line of the
  vault. The English is optional: a line without it is shown with nothing under it.
- The sung text is kept character for character: full-width and half-width spaces, several
  spaces in a row, stretched syllables, and readings only where they were typed.
- A new stanza starts at a bare `>` line inside a callout and at the start of each further
  `[!quote]` callout. A repeated stanza is typed again in full.
- A nested bullet in a `[!quote]` callout of a song is reported as unparsed and not shown.

### 5.3 The words

- The words are the bullets of the `[!example]` callouts (vocabulary) and `[!tip]` callouts
  (grammar), read exactly as in a lesson note, nested examples included.
- As in a lesson note, a bullet in any other kind of callout and a non-bullet line in a known
  callout are reported as unparsed (a bare `>` line is not a line). Headings and text outside
  callouts are ignored.
- Words are written in dictionary form with the usual readings, so they join the words the
  notes already have. A word may be in a song and in a lesson; the notes never drop duplicates.

### 5.4 The formatting guide

`_claude-formatting-guide.md` gains "File type 4 — Songs (`songs/*.md`)" with the rules of 5.1
to 5.3, a rule that the sung text is typed exactly as the owner gives it, and the checklist line
for it. It is added to the vault with the first song note, on the owner's word (section 8).

## 6. The app

### 6.1 Reading song notes

- `routeFile` gains a fourth route for a `.md` file directly in `songs/`.
- One parser reads a song file and returns three things: the page (title, title reading, artist,
  stanzas of lines, each line its sung text and its English or none), the word entries, and the
  unparsed lines.
- The pages are held in memory beside the index, in a store of their own that works as
  `NoteStore` does: loaded at start, updated by the watcher when a song file is added, changed
  or removed. A page's address is `song-` plus the file name when that is made of `a-z`, `0-9`
  and `-`, else `song-` plus a short hash of the file name (the rule `noteSlug` has), so a
  Japanese file name works and the address is never shown.
- Two files whose names differ only in letter case are one file renamed; of two different files
  that would share an address, the one that sorts first keeps it and the other is skipped with a
  warning, as for grammar notes.

### 6.2 The index

- The word entries of a song carry the new source type `song`; their source reference is the
  song's title without its reading. Lines of the sheet are not put in the index.
- `entries.source_type` must allow `song`, so the index layout version goes from 4 to 5. As at
  every such change, the index is dropped and rebuilt from the vault at the first start of the
  new build. Nothing is lost: the index holds nothing the vault does not.
- **A song line is never a word's main line while another note has one.** `rebuildWords` picks
  the main line (term, reading, meaning) from the word's lines that are not from a song, by the
  rule it has today, and looks at the song lines only when there is no other. A word that is
  only in songs takes its main line from them.
- **The same holds for a word's kind.** Vocabulary or grammar is decided by the majority rule of
  today over the lines that are not from a song; the song lines decide only for a word that has
  no other line. A song can therefore never move a word out of a textbook's list or take its
  dictionary details away.
- In a word's list of sources, songs come after the textbooks and the lessons.
- Song lines count toward a word's number of occurrences, as any line does. They do not count
  as lessons.

### 6.3 The server

- `GET /api/songs`: every song, sorted by title in Japanese order: address, title, title
  reading, artist, file, number of lines and number of word lines.
- `GET /api/songs/:slug`: one song: the same facts, its stanzas, and its word lines in file
  order (top-level bullets only), each with what is needed to show it (term, reading and meaning
  as written in the song) and to open its word (the word as the list rows carry it). A bad
  address is refused and an unknown one is not found, as for grammar points.
- `/api/unparsed` covers song files, since their unparsed lines go to the same table.

### 6.4 The Songs section

- **Sidebar.** "Songs" is the last item of the Library group, with a note icon in the style of
  the others and the number of songs. It is shown while the vault has at least one song, or
  while it is the open section; an app without song notes looks as it does today.
- **Toolbar.** The title is "Songs"; under it the number of songs ("1 song", "3 songs"), and
  "2 of 3" while a search narrows the list.
- **List.** One row per song: the title with its reading beside it, the artist under it, and
  the number of words at the right ("12 words"). The search field says "Search songs" and
  narrows the list by title, title reading or artist as it is typed; there is no level switch
  and no sort. The first row opens by itself, as in the Grammar guide. With no match the list
  says so in the words the other sections use.
- The list of songs is loaded when the app starts and again each time the section is entered,
  as the Grammar guide's list is.

### 6.5 The song page

From top to bottom, as in the mock-up:

1. **Title** in the headword face, at the size of a Grammar guide title. Its reading, if it has
   one, is above it as ruby.
2. **Artist**, if the note names one.
3. **A line of facts and the switch.** At the left the "Your notes" tag and the file's path in
   the vault, as on a grammar-note page. At the right a two-part switch, "With English" and
   "Japanese only", built as the app's other two-part switches are.
4. **The sheet.** Stanzas with a clear gap between them. Each line is the sung text in the
   Japanese text face at 23 px with readings above the kanji that have one, and under it the
   English in the definitions face at 14 px in the secondary text colour. The English sits
   closer to its own line than to the next one. Spaces are shown exactly as typed
   (`white-space: pre-wrap`); a line too long for the column wraps.
5. **"Words in this song"** with their number: one row per word line, the term with its reading
   above it and the meaning written in the song. A row opens the word's page, as a row of "From
   your lessons" does on a Grammar guide page. The section is left out when the song has no
   word lines.

- **Japanese only** hides every English line and closes the gaps they leave. The choice is kept
  in the same place as the appearance settings and holds for every song.
- **Width.** In a narrow pane the page is one column of at most 640 px, as every page is. Where
  the word page shows two columns or more, the song page shows two: the sheet at the left and
  the word list at the right, which stays in view while the sheet scrolls.
- **Text size** and the two font settings apply as they do on every page.
- A song that cannot be loaded shows the error line the other pages show.

### 6.6 The word page

- A word listed in a song gets a "Songs" section after its lesson sections: one row per song
  line, showing the line as written in the song and the song's title. The title opens the song
  in the app, as a "Related grammar" link opens a Grammar guide page. Song lines are not also
  listed in the "Lessons" section.
- Nothing else on the page changes. List rows keep their tags as they are: a song is not a
  textbook and gets no tag in a list.

## 7. Side effects to know about

A word line of a song is a line of the notes, so the rules the app has for such lines apply to it
unchanged. Four follow from that and are left as they are:

- A word that is new to the notes through a song can appear in Dictionary review, like any new
  vocabulary word.
- The number beside All, Vocabulary and Grammar notes grows by the words that are only in songs.
- A grammar pattern that is only in a song is listed under "From your lessons" on the matching
  Grammar guide page, as a pattern from a grammar note is today.
- A song's word line, or an example nested under it, can be listed under "Mentioned in" on the
  page of another word it contains, with the song's title as its tag. And a search in English
  that matches the meaning written in a song shows that meaning on its row, as search shows
  whichever line matched; the word's stored main line is not changed by it.

Two more:

- "Open in Obsidian" on a word page opens the newest lesson that has the word, else the first
  other note; a word that is only in a song opens the song note.
- A song page that is open does not change by itself when its note is edited; it is read again
  when the song is opened again, as a Grammar guide page is.

## 8. Order of work

1. Build and review on a branch; merge on the owner's word.
2. The owner rebuilds the app (`npm run app:build`). The build they have now ignores a `songs/`
   folder, so the order of this step and the next does not matter.
3. On the owner's word: the formatting guide gains its songs section, and the first song note is
   written from the sheet the owner typed, with the one spelling fix already agreed. Three
   things in that note are the owner's to settle then, none of them changes the build: two
   places to check by ear, and whether the English is the owner's or a translation written for
   them.
4. The vault is committed and pushed only on the owner's word.

## 9. Checks

- A song file of every shape in 5.1 to 5.3 is read as written: spaces and stretched syllables
  untouched, stanzas where the breaks are, English optional, unparsed lines reported.
- A scratch vault with a song: nothing unparsed; the song is listed; its page shows every line;
  every word line opens its word; a word that is also in a lesson or a textbook keeps its main
  line; a word only in the song has its own page and names the song.
- Without a `songs/` folder the app shows no Songs item and everything else is as before.
- Upgrading an index at version 4 loses nothing.
- In a window, in a light and a dark theme: the sheet with and without English, the two-column
  page in a wide window, the switch remembered after a reload, contrast measured on the new
  text.
- `npm test`, `npm run typecheck` and `npm run build` pass.

## 10. Left to the builder

- Names of files, functions, routes' field names and CSS classes, and how the song store and
  the note store share code.
- The note icon's drawing, and exact margins, so long as the page matches the mock-up's order,
  sizes and colours given in 6.5.
- How the "Songs" section of a word page is ordered when a word is in several songs.
- Where the switch's choice is stored, so long as it is kept with the appearance settings and
  survives a restart.

## 11. Decided while writing, for the owner to check

The owner approved the mock-up. These points go beyond it and were decided by the writer:

1. The sung lines are shown on the song's page only: not in Sentences, not in the main search,
   not as mentions (section 2). The song's word lines are ordinary lines of the notes (7).
2. A song never changes the main line or the kind of a word the other notes have (6.2).
3. "Songs" is in the sidebar only while there is a song (6.4).
4. In a wide window the word list sits beside the sheet (6.5).
5. A word's page gets a "Songs" section whose title link opens the song (6.6).
6. Words that are only in a song appear wherever words of the notes appear, including
   Dictionary review and the Grammar guide's "From your lessons" (7).
7. No menu-bar item and no keyboard shortcut for the section (2).
8. A stanza break is a bare `>` line; a nested bullet among the lyrics is reported, not shown
   (5.2).
