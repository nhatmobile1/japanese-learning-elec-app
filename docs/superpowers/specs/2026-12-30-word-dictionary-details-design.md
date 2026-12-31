# Dictionary and kanji details on vocabulary words

Date: 2026-12-30
Status: approved by the owner on 2026-12-30, including the review of words whose entry the app
cannot identify (sections 5.1, 7.7 and 8.7), which the owner asked for and then confirmed the same
day together with the implementation plan.

## 1. Intent

A vocabulary word in the app shows only what the owner's notes hold: the word, its reading and one
English meaning. The owner wants each word to say more, the way a Jisho page does: every meaning,
the type of word, other spellings, and the kanji it is written with.

The extra detail comes from the free dictionary files published by the Electronic Dictionary
Research and Development Group (EDRDG). The app stays a view of the owner's own notes. The
dictionary adds detail to words the owner already has; it does not add words.

## 2. Goals

1. A vocabulary word shows a **Dictionary** section and a **Kanji** section, placed between the
   word's header and the owner's own sections (Textbook, Lessons, Mentioned in).
2. All dictionary data sits in **one reference file**, built by one command from the EDRDG
   downloads. It holds the whole word dictionary and every kanji, so a word from a new lesson gets
   its details as soon as the note is saved, with nothing to rebuild.
3. A dictionary entry is shown only when exactly one can be identified for the word, by the app's
   rules or by the owner's own choice. The app never guesses between entries.
4. A word that fits several dictionary entries is marked on its page and listed in one place, and
   the owner can say which entry it is. The answer is kept across restarts, re-indexing, dictionary
   refreshes and app updates.
5. Without the reference file the app works exactly as it does today.
6. The EDRDG licence is met: credits on screen, a Sources block in Settings, a README section and
   a refresh procedure.

## 3. Non-goals

- **Search is unchanged.** Searching "drawer" does not find 引き出し unless the owner's note says
  "drawer". Dictionary meanings are shown, never searched.
- Looking up a word that is not in the owner's notes.
- The names file (people, places, companies) and the full set of example sentences. The build
  command has a switch for each, both off.
- Undoing conjugation beyond the two cases in section 7.2 (する verbs and な adjectives). A word
  noted in its ます form gets no Dictionary section.
- Showing cross-references, antonyms or loanword origins. They are stored, not shown.
- JLPT levels for words, pitch accent, audio and stroke-order drawings. None is in these files.
- Downloading or refreshing dictionary data from inside the app.
- Grammar notes, sentences and Grammar guide pages. They are unchanged.
- Marking words that wait for a choice on the rows of the other lists (search results, Vocabulary,
  textbooks). The mark is on the word's page and in the review list (section 8.7).
- Changing an entry the app identified by itself. The chooser appears only where the app could not
  decide, and on words the owner has already decided.
- Backing up or syncing the owner's choices. They are one small file in the app's data folder.
- An iOS version.

## 4. Anti-goals

- Showing the wrong entry's meanings as if they belonged to the word.
- Romaji in any label the app writes (see `no romaji` in section 12).
- The dictionary replacing or reordering the word's header. The owner's own spelling, reading and
  meaning stay the headline.
- The running app reaching the network, or writing to the vault.
- A change to the notes index. `SCHEMA_VERSION` stays 3 and no table of the index changes.
- A slower start. Nothing is parsed or loaded at start beyond opening one file and reading the
  owner's choices.
- Losing or overwriting the owner's choices.

## 5. Approaches considered

Sizes were measured by building throwaway copies from the files downloaded on 2026-12-30.

| Approach | Size | Trade-off |
|---|---|---|
| Keep the six downloaded files separate and read them directly | 265 MB unpacked | Nothing to build, but three formats (XML, EUC-JP text, line-based text) and a 63 MB XML file to read on every start. |
| One file with everything | about 215 MB | Complete, but over half is names the word page never shows. |
| **One file with what the word page needs (picked)** | 73 MB measured; 83 MB as built with the two changes below | Whole word dictionary, all kanji with parts, up to three example sentences per word. A lookup took 0.04 ms. |
| One file holding only entries for the owner's words today | 4 MB | Small enough for git, but every new lesson's words would lack details until the file is rebuilt. |

The owner picked the third, with two changes:

1. Every field of the word dictionary and the kanji file is kept, not only the fields shown today,
   and the stroke count of each kanji part is kept.
2. The build command has two switches, one for names and one for all sentences, both off.

As built, the file is 83.1 MB and the build takes about 5 seconds once the downloads are in place.
With both switches on it is about 290 MB. Reaching 83 MB took a compact way of storing each entry
(section 6.3); the first build, which stored every field of every entry as plain JSON with empty
fields written out, was 172 MB.

The reference file is separate from the notes index. The index is rebuilt from the vault whenever
notes change; the reference changes only when the dictionary is refreshed.

### 5.1 Where the owner's choices are kept

A choice says "this word of mine is that dictionary entry". It has to outlive everything the app
rebuilds.

| Place | Why not, or why |
|---|---|
| In the note, in the vault | The app never writes to the vault, and a hand-written marker would have to be typed on every such line. |
| In the notes index | The index is rebuilt from the vault, and its tables are not to change. |
| In the reference file | The file is replaced whole on every dictionary refresh. |
| In the window's local storage, beside the theme settings | It is tied to the port the server happens to get, and the server, which does the matching, cannot read it. |
| **Its own small file in the app's data folder (picked)** | Survives re-indexing, refreshes and app updates. Costs the server its first write (section 7.7). |

## 6. The reference file

### 6.1 Sources

All from `https://www.edrdg.org/pub/Nihongo/` (each answered 200 over HTTPS on 2026-12-30).

| File | Format | Used for |
|---|---|---|
| `JMdict_e.gz` | gzip, XML, UTF-8 | Word entries: written forms, readings, meanings, tags. 219,590 entries. |
| `kanjidic2.xml.gz` | gzip, XML, UTF-8 | Kanji: meanings, readings, stroke count, school grade and the rest. 13,108 kanji. |
| `kradfile.gz` | gzip, text, EUC-JP | Kanji to parts. 6,355 kanji. |
| `radkfile.gz` | gzip, text, EUC-JP | Stroke count of each part, and the 22 stand-in parts (section 6.4). 253 parts. |
| `examples.utf.gz` | gzip, text, UTF-8 | Example sentence pairs with a word index. 151,816 pairs. |
| `JMnedict.xml.gz` | gzip, XML, UTF-8 | Names. Only with the names switch. 743,712 entries. |

Downloaded files are untrusted data. They are parsed, never executed, and the XML reader must not
fetch external entities.

### 6.2 The build command

`npm run dict:build`

1. Downloads the five files (six with `--names`) into `dict-data/downloads/`, replacing older
   copies. The request carries a generic client name and no personal detail.
2. Builds `dict-data/reference.db.tmp`, then renames it to `dict-data/reference.db`. A reference
   file that is already there stays untouched until the new one is complete.
3. Prints, per source, the file's date and the number of records stored, then the size of the
   reference file.

A source's date is the one the file states about itself where it has one (`JMdict created:` in the
JMdict header comment, `date_of_creation` in the KANJIDIC2 header). The other files state none;
their date is the `Last-Modified` the server sent with the download, recorded beside the file so
an `--offline` build still knows it.

A throwaway build of all of this in Python took under 15 seconds, so the command needs no progress
display beyond a line per source.

Switches:

- `--names` also stores the names file.
- `--all-sentences` stores every example pair and every word link instead of the best three per word.
- `--offline` skips the download and builds from the files already in `dict-data/downloads/`.

The build stops with an error, leaving the previous reference file in place, when a download
fails, a file cannot be read, or a count is implausibly low: fewer than 150,000 word entries,
10,000 kanji, 5,000 kanji with parts, or 100,000 example pairs. This guards against a cut-off
download.

`dict-data/` is added to `.gitignore`. Neither the downloads nor the reference file is committed:
the file is above GitHub's 50 MB warning size and each refresh would add another copy to history.

The build code is TypeScript in this repo and its tests run under `npm test`. It may add one
development-only dependency for reading XML as a stream. Nothing new ships in the packaged app's
code.

### 6.3 What is stored

The reference file is a SQLite database, opened read-only by the app. Table and column names are
the builder's to set; what must be stored and found is this:

- **Word entries.** One row per JMdict entry holding the complete entry: every written form with
  its information and priority tags, every reading with its tags and any restriction to particular
  written forms, and every sense with its part-of-speech tags, meanings (with the gloss type where
  given), restrictions to forms or readings, field, miscellaneous and dialect tags, notes,
  cross-references, antonyms and loanword sources. Nothing in an entry is dropped.
- **Tags as codes.** JMdict writes tags as XML entities (`&v1;`, `&vt;`, `&uk;`, `&rK;`). The file
  stores the code (`v1`), not the long English text the entity expands to. That text contains
  romaji ("futsuumeishi", "keiyodoshi") and must never reach the screen. A separate table keeps
  each code with the source's own description, for reference.
- **Part of speech per sense.** The file's own format notes say a sense with no part of speech
  takes the one from the sense before it. Today's file lists one on every sense, so this is a
  safety net: the build stores each sense with its effective part of speech. Other tags are taken
  as each sense lists them.
- **Form lookup.** Every written form and every reading of every entry, findable by exact text and
  by text with katakana folded to hiragana, each pointing at its entry.
- **Kanji.** One row per KANJIDIC2 character holding the complete character record.
- **Kanji parts.** For each kanji in KRADFILE, its parts in file order, each stored both as the
  file writes it and as it is displayed (section 6.4). For each part, its stroke count from RADKFILE.
- **Example sentences.** Japanese and English text of each stored pair with its two id numbers,
  and links from a word to the pairs that use it. A link carries the reading or the entry number
  where the index gives one, and whether the example is checked. By default only the best three
  links per word, reading and entry number are kept, and only the pairs they point to. Best means:
  checked before unchecked, then the shorter Japanese sentence, then the earlier pair in the file.
- **Build record.** When the file was built, each source's own date, which switches were on, and a
  format number the app checks (section 7.1).
- **Names**, only with `--names`: one row per entry and a form lookup like the one for words.

How it is stored, as built. An entry and a kanji record are each one JSON text with the same field
names the reader hands out, written compactly: empty lists, `false` and missing values are left
out, a meaning with no gloss type is a bare string, and the small repeated records of a kanji
(codes, dictionary references, readings, meanings) are short lists. Nothing is dropped; the reader
puts every field back. The form lookup is keyed by text, kind and entry with no separate row id,
and the katakana-folded text is kept in a second table that holds a row only where folding changes
the text. These choices are what bring the file from 172 MB to 83 MB.

Format notes for the example file, from EDRDG's "Sentence-Dictionary Linking" page and checked
against the file: pairs are an `A:` line (Japanese, a tab, English, then `#ID=n_n`, which is
taken off the English and kept as the pair's two ids) followed by a `B:` line of space-separated
words. A word is written `headword(…)[sense number]{form in the sentence}~`. Every part after the
headword is optional and the parts come in that order. The parenthesised part is either a kana
reading or `#` and a JMdict entry number (`が(#2028930)`); 72,979 of the file's 1,194,919 words
use the entry-number form. A trailing `~` marks a good, checked example of the word. The page
also mentions a `|` and digit after some words, to be ignored; today's file has none.

### 6.4 Stand-in parts

KRADFILE and RADKFILE were made for a character set that lacks some parts, so they write 22 parts
as a different character that merely contains the part. RADKFILE marks these with a third field on
the part's line. Showing them as written would be wrong: 休 would list 化 as a part when the part
is 亻. The build stores the part to display:

| File writes | Display | File writes | Display | File writes | Display |
|---|---|---|---|---|---|
| 化 | 亻 | 扎 | 扌 | 杰 | 灬 |
| 个 | 𠆢 | 汁 | 氵 | 礼 | 礻 |
| 并 | 丷 | 犯 | 犭 | 疔 | 疒 |
| 刈 | 刂 | 艾 | 艹 | 禹 | 禸 |
| 乞 | 𠂉 | 邦 | 阝 | 初 | 衤 |
| 込 | 辶 | 阡 | 阝 | 買 | 罒 |
| 尚 | ⺌ | 老 | 耂 | 滴 | 啇 |
| 忙 | 忄 | | | | |

For 13 of the 22, RADKFILE's third field is the JIS X 0212 code of the real part (`刈 2 3331`).
A test decodes each of those codes and checks it against this table. The build fails if RADKFILE
marks a stand-in this table does not have, so a changed file cannot slip a wrong part through.

Every other part is shown as the file writes it, including the few written with a katakana or
full-width character (ノ, ハ, マ, ユ, ヨ, ｜). Parts that become equal after substitution are
listed once.

### 6.5 Where the file lives

It follows the pattern the grammar data already uses, fallback included.

- New config value `dictPath`, resolved as `DICT_PATH` from the environment, then `dictPath` in
  `config.json`, then `DICT_FALLBACK_PATH` from the environment, then `./dict-data/reference.db`.
- New config value `dictFallbackPath`: `DICT_FALLBACK_PATH` from the environment, or none.
- The Electron shell passes `DICT_FALLBACK_PATH` as `dict-data/reference.db` under the same root it
  uses for `grammar-data`.
- `electron-builder.yml` copies `dict-data/reference.db` into the app's resources, and only that
  file: the downloads folder is not packaged. Packaging must still succeed when the file is absent.

So from source the app reads the file the build command wrote, and the packaged app reads its own
bundled copy. An owner who wants a refresh to reach the installed app without repackaging can set
`dictPath` in `config.json` to the repo's file.

### 6.6 Refreshing

The licence requires "a procedure for regular updating of the data", and gives monthly as its
example. The procedure is: run `npm run dict:build`, then `npm run app:build`, then restart the
app. The README documents it and Settings shows how old the data is (section 8.5). The running app
keeps reading the file it opened; a new file is picked up at the next start.

## 7. Server

### 7.1 Opening the reference file

At start the server opens a reference file read-only. A file is usable when it exists, opens, and
carries the format number this version of the app expects. The server tries `dictPath` first and,
when that file is not usable, `dictFallbackPath`, as `resolveGrammarDataPath` does for the grammar
data. It logs one warning for each file it had to pass over, naming the file and the reason.

With no usable file the server runs without one: every reference result is empty and the app
behaves as it does today. Because a fallback can be older than the file the owner meant to use,
Settings always shows the date of the data in use (section 8.5).

A file that opened can still fail on a later read (a damaged page, a stored row that cannot be
unpacked). That costs the word page its dictionary details and nothing else: the server logs one
warning and sends the word's notes with an empty reference result. This was added after the final
review.

### 7.2 Finding the entry for a word

Inputs are the word's term, reading and meaning from the `words` table.

**The written form** is the term with furigana groups, `［…］` asides, leading and trailing `〜`/`～`
and all whitespace removed. `上手（じょうず）` gives `上手`.

**Candidates.**

- Written form contains a kanji: entries with a written form equal to it. When the word has a
  reading, only candidates that have that reading are kept, comparing with katakana folded to
  hiragana. If none has it, all are kept.
- Written form has no kanji: entries with a reading equal to it, together with entries with a
  written form equal to it (JMdict has written forms without kanji, such as Ｔシャツ). If there is
  none, entries with a reading equal to it after folding katakana to hiragana on both sides.
- When some candidates match through a search-only form (tags `sK`, `sk`) and others do not, the
  search-only matches are dropped.

**Choosing.**

- One candidate: that entry.
- Several: each is scored by how many meaning words it shares with the word's own meaning. The
  highest score wins. On a tie, a candidate whose matched form is common (section 7.3) beats one
  that is not. If the top score is zero, or two candidates are still level, there is no entry.
- Meaning words are taken from the owner's meaning the way `cleanGloss` reads it (part-of-speech
  codes and marks removed), then: lower case, runs of the letters a to z of three or more letters,
  minus a short list of filler words (the, and, for, with, something, someone and the like), with
  a final s, es, ed or ing removed. An entry's meaning words come from all its meanings the same way.

**Shortened forms.** Only when there are no candidates at all:

- Written form ends in `する` or `します`: the ending is removed (from the reading too, when it ends
  the same way) and candidates are found as above, keeping only entries tagged `vs`, the tag for
  a noun that takes する.
- Written form ends in `な`: the ending is removed likewise, keeping only entries tagged `adj-na`.
- Choosing then works as above. An entry found this way is flagged, so the page can show which
  dictionary word it is (section 8.2).

**The owner's choice.** The candidate set is what the rules above leave: the candidates, or the
shortened-form candidates when there were none. When it has two or more members, a choice the
owner saved for the word (section 7.7) decides before any scoring:

- a saved entry number that is in the candidate set is the word's entry;
- a saved "none of these" means the word has no entry;
- a saved entry number that is not in the candidate set is ignored, and the rules above apply.

A saved choice is also ignored when the candidate set has fewer than two members.

**Outcome.** Every vocabulary word ends in exactly one of five outcomes, which the API names
(section 7.6):

| Outcome | Meaning | Entry |
|---|---|---|
| `none` | No candidate. | none |
| `auto` | The rules identified one entry. | that entry |
| `ambiguous` | Two or more candidates, no winner, no saved choice that applies. | none |
| `chosen` | The owner's saved entry. | that entry |
| `dismissed` | The owner saved "none of these". | none |

Measured on the owner's 9,392 vocabulary words on 2026-12-30 with the code as built: 5,178 words
(55%) get an entry, which is 90% of textbook words and 38% of words that appear only in lesson
notes. 4,688 have a single candidate, 215 are chosen among several, 275 come through a shortened
form. 52 words have several candidates the note cannot choose between; they get no entry until the
owner chooses. Of those 52, 45 are written in kana only; 21 have two candidates, 15 have three to
five, 16 have six or more, and the largest has 27. 4,162 words have no candidate; most are phrases.
(A first measurement, taken with a throwaway script before the folded-kana fallback and the
whitespace rule above were added, gave 5,176 and 51.)

### 7.3 What an entry sends to the page

- **Common word**: true when the form that matched carries one of the priority tags `news1`,
  `ichi1`, `spec1`, `spec2`, `gai1`.
- **Senses**: in order, leaving out any sense restricted to written forms or readings that do not
  include the word's own. Each sense has its part-of-speech codes, its meanings, its field,
  miscellaneous and dialect codes, and its notes.
- **Also written**: the entry's other written forms, in order, leaving out search-only forms and
  the word's own form. Each carries its information codes (rare, outdated, irregular). When the
  word has a reading, forms that reading does not apply to are left out.
- **Also read**: the entry's readings other than the word's own, leaving out search-only readings
  and readings that do not apply to the word's written form. Each carries its information codes.
  When the word's reading matches none of the entry's readings, every reading appears here.
  The word's reading is looked for by exact text first and then with katakana folded to hiragana,
  because the notes index keeps every reading in hiragana. A reading found only by its fold is
  still listed here, so a kanji word the dictionary reads in katakana shows that katakana reading
  under "Also read": it is the one place the dictionary's spelling of the reading appears. The
  fold was added after the final review; before it, 56 of the owner's words were treated as having
  no reading of their own.
- **Dictionary spelling**: for an entry found through a shortened form, the matched form and its
  reading. When the shortened word was matched through a reading there is no separate reading to
  give, and the form is sent alone.
- **Example**: section 7.4.

### 7.4 Example sentence

A dictionary example is sent only when the owner's notes hold no example of the word. The notes
hold one when any of these is true:

- a line is nested under one of the word's own lines (an occurrence has children);
- a mention of the word has kind `sentence`;
- a mention of the word is itself a nested line (it has a parent).

A line's kind comes from the callout it sits in, not from what it says, so an example sentence
nested under a vocabulary bullet is stored as `vocab`. That is why nesting counts here as well as
kind. A mention that is a top-level vocabulary or grammar line does not count: it is another word
that happens to contain this one, as お引き出し contains 引き出し. In today's index 687 of the
9,392 vocabulary words have a line nested under one of their own.

The example is the best stored link, in this order of preference: links under the word's own
written form, when that is one of the entry's written forms; links under another written form of
the entry that is not search-only; links under one of the entry's readings, used only when the
entry has no written form with kanji. A kana word matched through a reading therefore starts at
the second step: a link filed under bare kana could belong to any word read that way. A link that
names a reading is used only when the entry has that reading, and a link that names an entry
number only for that entry. One example is sent. Among the usable links under one headword the
best is taken whichever group of headword, reading and entry number it was stored in: a sentence
checked by a person first, then the shorter sentence, then the order of the source file.

The example must agree with what section 7.3 sends, so that a sentence never illustrates a reading
or a meaning the page has left out. In the second step a written form is skipped when the word's
own reading does not apply to it, or when none of the senses sent applies to it. In the third step
only the word's own reading is used when the entry has it. A link that names a reading is used
only when that reading is the word's own, when the entry has it. Readings are compared with
katakana folded to hiragana. This paragraph was added during the build, after a review showed a
word read one way receiving a sentence for the entry's other reading; it cost 19 of the owner's
words an example that did not fit them.

### 7.5 Kanji

The distinct kanji of the written form, in order of first appearance, each looked up in the kanji
table. A character that is not there (々, 〆, a rare character) is skipped. Each kanji sends its
English meanings, kun readings, on readings, stroke count (the first, when the file gives
several), school grade and display parts. A part equal to the kanji itself is left out.

Kanji are sent whether or not an entry was found, so a phrase from a lesson still shows its kanji.

### 7.6 API

- `GET /api/word/:normTerm` gains a `reference` value: `null` when the word is not of kind
  `vocab`, when there is no `words` row, or when no reference file is open; otherwise an object
  with:
  - `match`: the word's outcome, one of the five names in section 7.2;
  - `dictionary`: the entry of section 7.3, or `null` when the outcome has no entry;
  - `candidates`: the list of section 7.7 when the outcome is `ambiguous`, `chosen` or
    `dismissed`, otherwise empty;
  - `kanji`: the list of section 7.5, possibly empty.

  Everything else in the response is unchanged.
- `GET /api/status` gains `reference`: `null` without a reference file, otherwise the build date,
  each source's name and date, and the two switches.
- `PUT /api/word/:normTerm/dictionary-choice` saves the owner's choice, and
  `GET /api/dictionary-review` lists the words that wait for one. Both are in section 7.7.

The server sends tag codes. The page turns codes into labels (section 8.4).

### 7.7 The owner's choices

**The file.** Choices are kept in `dictionary-choices.json`. New config value `dictChoicesPath`,
resolved as `DICT_CHOICES_PATH` from the environment, then `dictChoicesPath` in `config.json`,
then `dictionary-choices.json` inside `APP_DATA_DIR` when that is set, then
`data/dictionary-choices.json`. This is the order `dbPath` already follows, so the file sits
beside the notes index: in `~/Library/Application Support/japanese-learning-app/` for the
installed app, and in the git-ignored `data/` folder when the server runs from source.

```json
{ "version": 1, "choices": { "<norm_term>": 1234560, "<another norm_term>": null } }
```

A key is the word's `norm_term`. A value is a JMdict entry number, which JMdict keeps stable from
one release to the next, or `null` for "none of these".

- The file is read once, at start. A missing file means no choices.
- Each save writes the whole file to a temporary file in the same folder and renames it over the
  old one, so a crash cannot leave half a file.
- A file that exists but cannot be read as version 1 is never overwritten, moved or deleted. The
  server logs a warning, runs with no choices, and answers every save with an error until the file
  is repaired or removed by hand.
- Nothing removes a choice except the owner changing it. A choice for a word that has left the
  notes, or for an entry that has left the dictionary, stays in the file and is ignored for as
  long as it does not apply (section 7.2).
- A choice is tied to the word as the index presents it. When a word has lines that differ (one
  with a reading and one without, say), `rebuildWords` shows the first suitable line it meets, and
  which line that is can differ between a live re-index and a restart. If that changes the
  candidate set so that the chosen entry is no longer in it, the choice sleeps and the word waits
  in the review list again; it applies again as soon as the entry is back in the set. This is
  accepted. Making the index's pick steady is a change to the indexer, outside this design.
- Choices are written nowhere else: not to the vault, the notes index or the reference file.

**Candidates sent to the page.** For a word whose outcome is `ambiguous`, `chosen` or `dismissed`,
every member of the candidate set, ordered with candidates whose matched form is common
(section 7.3) first and then by entry number. Each candidate carries:

- its entry number;
- its headword: the entry's first written form that is not search-only, or its first reading when
  it has no written form;
- its reading, absent when the headword is itself a reading: the reading the word matched through
  when the entry has it (the word's reading, or the word's written form for a kana word), otherwise
  the entry's first reading that applies to the headword;
- whether it is common, the part-of-speech codes of its first sense, the meanings of its first
  three senses, and its number of senses, all taken from the senses section 7.3 would send.

**Saving a choice.** `PUT /api/word/:normTerm/dictionary-choice` with the JSON body
`{ "entry": 1234560 }`, or `{ "entry": null }` for "none of these". On success the choice is
written to the file and the answer is the word's new `reference` value, exactly as
`GET /api/word/:normTerm` would now give it.

Until now the server has only answered reads. This is its first write, so it is narrow:

- A request that carries an `Origin` header is refused (403) unless that origin's host and port
  equal the request's own `Host` header; an `Origin` that cannot be read as an address is refused
  the same way. A page from another site, open in a browser on this Mac,
  cannot change a choice. The app's own window passes, because it sends its own address as both.
  The Vite dev page does not pass today: the proxy in `web/vite.config.ts` is written as a plain
  string, which makes Vite rewrite `Host` to the server's address while `Origin` stays the dev
  page's. The proxy entry becomes `{ target: 'http://localhost:3456', changeOrigin: false }`, so
  `Host` arrives as the dev page's own address and the rule holds unchanged.
- A request whose `Host` names a machine other than `localhost`, `127.0.0.1`, `[::1]` or the
  configured `host` is refused (403), which closes the same door to a look-alike domain that
  resolves to this Mac. One consequence is intended: when the server is bound to every address
  (`HOST=0.0.0.0`), another device can read as it can today but cannot save a choice, and a
  device reaching a configured address by some other name cannot either. Choices are made on
  this Mac.
- The request must come from this Mac: the other end of the connection is a loopback address or
  one of this Mac's own addresses (403 otherwise). The two header checks stop web pages; this one
  stops a program on another device that writes its own `Host` header. It was added after the final
  review showed a hand-made request passing the header checks when the server is bound to every
  address. A device that reaches a configured address by that address is refused as well.
- The word must have a `words` row of kind `vocab` (404 otherwise).
- A reference file must be open and the word's candidate set must have two or more members (409
  otherwise).
- The body must be exactly that shape, and a non-null `entry` must be the entry number of one of
  the word's candidates (400 otherwise).
- When the file cannot be written, or was unreadable at start, the answer is 500 and nothing changes.

Nothing but one word's choice can be written through this route, and no other route writes.

**The review list.** `GET /api/dictionary-review?page=N` answers `{ total, page, results }` in the
shape `/api/browse` uses for words: the vocabulary words whose outcome is `ambiguous`, most
recently studied first (the `recent` order), 100 to a page. Without a reference file it answers an
empty list. A word leaves the list when the owner chooses an entry or "none of these" for it, or
when a change to its note lets the rules identify one entry.

Answering needs the outcome of every vocabulary word. That pass runs on the first request, never
at start, and its result is kept until the notes index changes (the watcher re-indexes or removes
a file) or a choice is saved. A throwaway pass over all 9,392 words took 0.2 to 0.4 seconds in
Python. `/api/status` does not carry the count, so the sidebar's other counts never wait for the
pass.

## 8. UI

### 8.1 Placement

In the word pane, for a word of kind `vocab`, in this order: header, **Dictionary**, **Kanji**,
Textbook, Studied on, Lessons, Mentioned in, Related grammar. The two new sections arrive with the
rest of the word's detail and are absent while it loads. A section with nothing to show is absent,
with no placeholder. The Dictionary section has something to show for every outcome except `none`:
an entry (section 8.2), or the owner's choice to make or change (section 8.7).

```
引き出し  ひきだし
withdrawal
noun · Genki 13

Dictionary 3                                        JMdict
noun · [Common word]
1              drawer
2              withdrawal (of money from an account)
3              variety of knowledge and experience useful
               for handling things impromptu
Also written   引出し · 抽き出し rare · 抽斗 rare
Example        きれいなタオルは引き出しにありますよ。
               The clean towels are in the drawer.         Tatoeba

Kanji 2                                           KANJIDIC
引             pull, tug, jerk, admit, install, quote, refer to
               訓 ひく、ひける   音 イン
               4 strokes · taught in grade 2 · parts ｜ 弓
出             exit, leave, go out, come out, put out, protrude
               訓 でる、〜で、だす、〜だす、いでる、いだす   音 シュツ、スイ
               5 strokes · taught in grade 1 · parts ｜ 山 凵

Textbook 1
…
```

### 8.2 Dictionary section

- Heading "Dictionary", the number of senses sent, and the credit "JMdict" at the right edge.
- A tag line: the part-of-speech labels of the first sense, then a "Common word" tag when the
  entry is common. For an entry found through a shortened form the line starts with the dictionary
  spelling and its reading (勉強 べんきょう), so it is clear which word the section describes.
- One row per sense: its number in the label column, its meanings joined with "; ". Below the
  meanings, when the sense has any, one small muted line with its field, miscellaneous and dialect
  labels and its notes. A sense whose part of speech differs from the sense before it shows its
  part-of-speech labels as a small muted line above its meanings.
- The first 5 senses are shown, then a "Show all N" button, the same control the Mentioned in
  section uses. Of the owner's matched words today, 252 have more than five senses; the longest
  has 28.
- A row "Also written" and a row "Also read", each present only when it has something to list.
  Each form is followed by its small muted label where it has one. When the word has no reading
  of its own, the second row is labelled "Reading".
- A row "Example" with the Japanese sentence, the English below it and the credit "Tatoeba".

### 8.3 Kanji section

- Heading "Kanji", the number of kanji, and the credit "KANJIDIC" at the right edge.
- One row per kanji: the character large in the label column; beside it the meanings joined with
  ", "; a line of readings; a line of facts.
- Readings: `訓` then the kun readings joined with "、", and `音` then the on readings. In a kun
  reading the part after the file's "." is okurigana and is shown muted; a leading or trailing "-"
  is shown as "〜". A group with no readings is absent.
- Facts, joined with " · ", each absent when unknown: "N strokes"; the grade; "parts" and the
  display parts. Grades 1 to 6 read "taught in grade N", grade 8 reads "taught in secondary
  school", grades 9 and 10 read "used in names".
- The first 4 kanji are shown, then "Show all N". Of the owner's words today, 121 have five or
  more distinct kanji.

### 8.4 Labels

The page owns a table from tag code to label. Rules:

- No label contains romaji. A test holds every label against a list of the romaji terms the
  source uses (godan, ichidan, nidan, yodan, futsuumeishi, keiyoushi, keiyodoshi, fukushi,
  rentaishi, kandoushi, jisho, ateji, gikun, jukujikun, yojijukugo, -ben).
- A code with no label is not shown. Raw codes and the source's own descriptions never reach the
  screen, so a refreshed dictionary that brings a new code shows nothing for it.
- Word types reuse the wording the app already has in `POS_LABELS`: noun, u-verb, ru-verb,
  irregular verb, adverb, い-adjective, な-adjective, expression, suffix, prefix, particle, pronoun,
  conjunction, interjection, number, counter. JMdict's `v1` codes are ru-verbs, its `v5` codes are
  u-verbs, and `vk`, `vs-i` and `vs-s` are irregular verbs.
- New word-type labels: する-verb (`vs`), の-adjective (`adj-no`), auxiliary, copula, and
  "transitive 他動詞" (`vt`) and "intransitive 自動詞" (`vi`).
- A sense's labels are listed in the file's order with repeats removed, so a noun that takes する
  reads "noun · する-verb".
- Miscellaneous codes get plain English labels: "usually written in kana" (`uk`), "honorific",
  "humble", "polite", "colloquial", "slang", "abbreviation", "archaic", "children's language" and
  the like. Dialect codes read as a region and the word "dialect". Field codes read as the plain
  English name of the field.
- Form codes: "rare" (`rK`, `rk`), "old" (`oK`, `ok`), "irregular" (`iK`, `ik`, `io`).
- Archaic verb classes and any code without an obvious plain label are left without one.

English text that comes from the dictionary itself (meanings, sense notes) is shown as written. It
can contain Japanese words English has borrowed, such as "sushi" or "kimono"; that is the
dictionary's English and is not filtered.

### 8.5 Sources in Settings

The Settings panel gains a block titled "Sources", after the existing blocks:

- The date of the dictionary data, as "Dictionary data from Dec 30, 2026". The date is the word
  dictionary's own (the JMdict source date in the build record), or the build date when the
  record has none.
- When that date is more than 31 days old: "More than a month old. Refresh it with
  `npm run dict:build`, then rebuild the app."
- Without a reference file: "Dictionary data is not installed. Build it with `npm run dict:build`."
  and nothing else from the list above.
- The acknowledgement: "Dictionary details come from the JMdict/EDICT and KANJIDIC dictionary
  files and the KRADFILE and RADKFILE kanji component files. These files are the property of the
  Electronic Dictionary Research and Development Group, and are used in conformance with the
  Group's licence." with a link to `https://www.edrdg.org/edrdg/licence.html`.
- "Example sentences come from the Tanaka Corpus, maintained by the Tatoeba project, and are used
  under the Creative Commons Attribution 2.0 France licence." with a link to `https://tatoeba.org/`.
- "The SKIP codes stored with the kanji data were developed by Jack Halpern (Kanji Dictionary
  Publishing Society) and are used with his permission." with a link to `https://www.kanji.org/`.

The three links open in the browser through `openExternal`. Today the shell would drop them:
`safeExternalUrl` in `electron/external.ts` allows only `https://jisho.org` and `obsidian://open`.
It gains exactly three more hosts, `https` only, with the existing refusals (credentials, ports,
backslashes) unchanged: `www.edrdg.org`, `tatoeba.org` and `www.kanji.org`. Its tests in
`electron/external.test.ts` cover each new host and a look-alike of each that must be refused.

### 8.6 Style

The app's look is settled; the new sections follow it and introduce no new visual idea.

- Sections use the existing `wd-sec` heading with its count. The credit sits at the right end of
  the heading row in the muted colour.
- Rows use the same two-column grid as the occurrence rows: a 104px label column, a 14px gap, a
  bottom rule in `--line`.
- Meanings use the gloss font, Japanese text the Japanese font, the kanji character the headword
  font, labels and facts the interface font.
- Text uses only `--ink`, `--ink2` and `--muted` on `--content`. If any other pair is introduced
  it is added to the contrast pairs in `web/src/lib/theme.test.ts`, which hold 4.5:1 in all ten
  palette sets.
- No cards, no coloured side stripes, no pills, no shadows, no new radius, no motion.
- Every Japanese string carries `lang="ja"`.

The throwaway mockup the owner approved used these sizes: tag line 12px; meanings 16px with 1.45
line height; Japanese rows 15px; example English 14px; kanji character 42px weight 500; reading
labels `訓`/`音` 11px weight 600; facts 12px. They are a starting point, not a requirement.

### 8.7 Words with several possible entries

The owner asked for these words to be marked so they can be reviewed and matched by hand. The mark
is in two places: a list in the sidebar, and the word's own page.

**The list.** The sidebar's Reference group gains an item "Dictionary review" under "Grammar
guide", with the number of words waiting. The item is present when that number is above zero, or
while its section is the open one, so it does not vanish under the owner as the last word is
settled. The page gets the number from the first page of `/api/dictionary-review`: once after
load, each time the section is entered, after each saved choice, and each time the window gains
focus. The last one matters because closing the app's window only hides it: without it, a word
from a new lesson would not raise the item until the page was next loaded, which can be days.

The section lists the waiting words as ordinary word rows, with the header label "Newest first"
that sections without a sort already use and the count "N words". Picking a row opens the word's
page as anywhere else. A query typed while the section is open searches the vocabulary exactly as
the Vocabulary section does; clearing it brings the waiting words back. An empty section reads
"Nothing here yet", as empty lists do today. The section is not added to the small section
switcher that stands in for the sidebar when it is hidden.

**The word's page**, by outcome. The example is invented, not from the owner's notes: a kana word
whose note gives two meanings, each of which fits a different entry.

```
かみ
paper, hair
2 lessons

Dictionary 3 possible entries                           JMdict
Your note fits more than one dictionary word. Choose the one you mean.
紙             かみ · noun · [Common word]
               paper                                Use this entry
髪             かみ · noun · [Common word]
               hair (on the head)                   Use this entry
神             かみ · noun · [Common word]
               god; deity; divinity; spirit
               and 5 more meanings                  Use this entry
               None of these

Kanji …
```

- `ambiguous`: heading "Dictionary", the number of candidates as "N possible entries", and the
  credit. One line of explanation: "Your note fits more than one dictionary word. Choose the one
  you mean." Then one row per candidate: the headword in the label column; beside it the reading,
  the part-of-speech labels and the "Common word" tag; below, the meanings of its first three
  senses, one line per sense, and "and N more meanings" when it has more. Each row has a "Use this
  entry" button. The first 6 candidates are shown, then "Show all N". After the rows, a "None of
  these" button.
- `chosen`: the section of 8.2 for the chosen entry, with one more row at its end: label "Your
  choice", and a "Change" button. "Change" replaces the section's body with the candidate rows
  above, and the heading's number becomes "N possible entries" while they show. The chosen
  candidate reads "Current choice" where the others have their button, and a "Cancel" button after
  "None of these" puts the entry back without saving.
- `dismissed`: heading "Dictionary" with the credit and no number, one line "You chose none of the
  dictionary's entries for this word.", and a "Change" button that opens the same candidate rows
  with "Cancel".
- `auto` and `none`: nothing new.

**Where the word is in the notes.** To choose, the owner may need to see the word in its lesson.
Whenever the candidate rows are showing (`ambiguous`, or after "Change"), a line under the
explanation reads "In your notes:" followed by up to three places the word appears: lessons
newest first, then other notes, then textbook chapters. Each place is the lesson's date
("Dec 14, 2026") or the chapter ("Genki 13"), shown as a button that opens that note in Obsidian.
It is the same control and the same link the "Studied on" dates already use, so it opens the
note's file and does not jump to the lesson inside it. When the word appears in more places than
are shown, the line ends "and N more below"; every place is listed in the sections further down
the page. Without a vault path the places are plain text. The owner asked for this link on
2026-12-30.

**Saving.** "Use this entry" and "None of these" send the choice (section 7.7). Until the answer
comes the section's buttons are disabled. On success the section shows the new outcome from the
answer, and the review list and its count are fetched again. The word stays open so the result can
be checked and changed; its row leaves the review list, which then has no selected row, as today
when the open item is not among the rows. On failure the section shows one line, "Couldn't save
your choice.", under the explanation line, and nothing else changes.

The four buttons use the look of the existing "Show all N" control. Each "Use this entry" button
has an accessible name that includes its candidate's headword and reading, so two candidates
written the same can be told apart without sight; its description is the candidate's first
meaning. Candidate headwords and readings carry `lang="ja"`.

## 9. Licence

From the EDRDG licence statement, read on 2026-12-30:

- JMdict, KANJIDIC2, KRADFILE and RADKFILE are under Creative Commons Attribution-ShareAlike 4.0.
  Commercial use is allowed and software using the files need not be open source.
- An app must acknowledge the files on a screen reached from a menu such as "About" or "Sources".
  A mention on a start screen alone is not enough. Section 8.5 is that screen; the credits on the
  section headings are extra.
- The usage and source must be acknowledged in the documentation, with a link to the licence. The
  README gains a "Dictionary data" section with the acknowledgement, the link, the build command,
  the switches and the refresh procedure. The same section says where the owner's choices file is
  (section 7.7), since it is the one thing here a backup would need.
- There must be a procedure for regular updating (section 6.6).
- Data derived from the files stays under the same licence. The reference file is not distributed
  today. If the app is ever given to someone else, the reference file goes with the same licence
  and credits.
- The SKIP codes in KANJIDIC2 belong to Jack Halpern, are under the same licence, and need the
  credit in section 8.5.

The licence statement does not cover the example sentences. Read on 2026-12-30:

- EDRDG's Tanaka Corpus page (an archived copy, last edited 2021-06-23) says the corpus began in
  the public domain, that the Tatoeba Project moved it to a Creative Commons Attribution licence
  in 2009, and that it "can be freely downloaded and used provided the source is attributed". The
  current EDRDG wiki says the corpus "is now maintained within the Tatoeba Project".
- Tatoeba's terms of use (in effect from 2022-04-24) give Creative Commons Attribution 2.0 France
  as the default licence for sentences and ask that the author of a sentence be named.

`examples.utf` carries each pair's Tatoeba ids but no author names. This version credits Tatoeba
on the Example row and in the Sources block, and keeps the ids. That is enough for an app that is
not distributed. If the app is ever given to someone else, each shown example should also link to
its Tatoeba page, which names the author; the stored ids make that possible.

## 10. Testing

Automated, under `npm test`, never touching the network:

- **Build.** From small fixture files in each source's format: an entry is stored complete; tags
  are stored as codes; a sense with no part of speech takes the one before it; EUC-JP text is
  decoded; the 22 stand-in parts are substituted and duplicates merged; example links keep the
  best three in the stated order; `--all-sentences` keeps all; `--names` adds names; a low count
  stops the build and leaves the earlier file in place.
- **Finding the entry.** Each rule of section 7.2 with a fixture reference file: one candidate;
  the reading narrowing candidates; the reading matching none; kana words including the katakana
  fold; several candidates settled by meaning words, by the common tag, and not settled; search-only
  matches dropped; する, します and な shortened forms with the word-type check; a term carrying
  furigana, an aside and a leading `〜`.
- **What is sent.** Sense restrictions; Also written and Also read with their exclusions; the
  common flag; the example held back by each of the three conditions of section 7.4 and sent when
  the only mention is a top-level vocabulary line; the example's order of preference, including a
  link that names a reading or an entry number; kanji order, skips and parts.
- **API.** `reference` on a vocab word, a grammar word, a missing word and with no reference file;
  `match` for each of the five outcomes; `reference` in status.
- **The owner's choices.** The file: missing; valid; a save that survives a reload and leaves no
  temporary file; keys for unknown words kept through a save; an unreadable file left byte for
  byte as it was, with saves refused. The rules of section 7.2: a saved entry in the candidate set
  wins over the scoring; a saved "none of these"; a saved entry outside the candidate set ignored;
  a choice ignored when there are fewer than two candidates; a choice that stops applying and
  applies again when its entry returns to the candidate set. Candidates: their order, headword,
  reading and three senses. Saving: the answer carries the new `reference`; each refusal (another
  site's `Origin`, a foreign `Host`, an unknown word, a grammar word, no reference file, fewer than
  two candidates, an entry that is not a candidate, a malformed body). The review list: its
  contents and order; paging; a word leaving after a choice; a word arriving after its note is
  re-indexed; empty without a reference file.
- **The page's logic.** In `web/src/lib`, where the web tests run: the list request for the review
  section with and without a query; navigation to and from the section; the places a word appears
  in the notes, in order and without repeats.
- **Opening.** The configured file used when usable; the fallback used when the configured file is
  missing, unreadable or has the wrong format number; neither usable.
- **External links.** The three new hosts allowed over `https`; look-alikes, `http` and other
  hosts still refused.
- **Labels.** No label contains a listed romaji term; an unknown code yields no label; kun reading
  formatting; grade wording.
- **Config.** The order in which `dictPath` is resolved.

By hand, added to `docs/superpowers/manual-checklist.md`: the build command against the real
downloads; a noun, a verb, a する-verb, a kana word and a phrase in the window in light and dark;
every stand-in part and the two parts outside the basic plane (𠆢, 𠂉) rendering as characters in
each font the owner can pick; Settings with fresh data, with data older than a month and with no
reference file; the packaged app with and without the reference file; choosing an entry, changing
it, choosing "none of these" and cancelling a change; the review count falling as words are
settled; a choice still there after a restart and after a dictionary refresh.

Tests and hand checks never touch the owner's own choices file. Tests use a temporary folder. A
hand check sets `DICT_CHOICES_PATH` to a scratch file, because the Electron shell run from source
shares the installed app's data folder.

## 11. Left to the builder

- Table and column names of the reference file, its format number and the indexes it needs.
- Which XML reader to use and where the build code and its tests sit in the repo.
- The full table of tag labels within the rules of section 8.4, and the list of filler words.
- The exact layout of the Sources block within the Settings panel's existing style.
- The names of the new fields in the API responses and their TypeScript types.
- How the `words`-side helpers the server needs (reading the owner's meaning the way `cleanGloss`
  does) are shared between `web/` and `src/`.
- The sidebar icon for "Dictionary review", where the "Use this entry" button sits in a candidate
  row, and how the page asks for the review list again after a save.
- How the server learns that the notes index changed, so it can drop the kept result of the
  review pass.

## 12. Constraints carried over

- No romaji anywhere the app writes text, as input or as display.
- The app never writes to the vault. The only file the running app writes for this feature is the
  owner's choices file.
- `SCHEMA_VERSION` stays 3; the notes index is not changed.
- Every Japanese string has `lang="ja"`.
- Text contrast of 4.5:1 in all ten palette sets.
- Colours in `ui.css` come only from theme tokens or `color-mix` of them.
- Motion only on `background-color` and `color`, 120 ms.
- IME guards on text inputs stay as they are.
- `npm run app:build` is run by the owner, not by the builder: it overwrites the build the owner uses.
- Nothing under `.superpowers/`, `.playwright-mcp/`, `release/`, `dist-electron/` or `dict-data/`
  is committed.
