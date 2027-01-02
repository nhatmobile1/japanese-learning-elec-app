# Minna no Nihongo vocabulary: in the vault and under Textbooks

Date: 2027-01-01

## 1. Intent

The owner's notes hold the vocabulary of two textbooks, Genki and Quartet I, one file per lesson,
and the app lists each under Textbooks. The owner wants the vocabulary of a third textbook,
Minna no Nihongo elementary I and II, in the same place and shown the same way: just the words,
not the textbook's sentences or names, and without words that are outdated or that the owner
would never use. The words come from a public data file, MinnaNoDS.

## 2. Goals, non-goals, anti-goals

**Goals**

- The vault gains one vocabulary file per lesson of Minna no Nihongo, lessons 1–50 (book I is
  lessons 1–25, book II is 26–50), in the same line format as the Genki files.
- The app lists "Minna no Nihongo" once under Textbooks, with its 50 lessons. The two books
  number their lessons straight through, as Genki's two volumes do (lessons 1–23), and the
  owner's Genki is one entry for both volumes.
- A Minna no Nihongo word that is already in the notes joins that word instead of becoming a
  second one, and the word's page then names both sources.
- Verbs are written in dictionary form, so the Dictionary section and the Forms table work.

**Non-goals**

- No sentences, greetings or conversation lines from the textbook.
- No first-edition-only vocabulary, no French meanings, no romaji.
- No part-of-speech marks on the lines (the Quartet files have none either; the word page shows
  the dictionary's).
- No change to how an unrecognised textbook name is treated (section 7.1 says what that is).
- No support for "any textbook by name". A fourth textbook is a later, small change.
- The source data file is not added to this repository or to the vault.
- No change to the reference file, to `npm run dict:build`, or to the Genki and Quartet files.

**Anti-goals**

- A duplicate: わたし listed beside 私, or 食べます beside 食べる.
- A Minna no Nihongo word shown under Quartet I, even for a moment (section 8).
- A guessed dictionary form or a guessed spelling. Where the rules are not certain, the entry is
  settled by hand in a table, and the tool stops if an entry is neither ruled nor tabled.
- An entry of the textbook silently lost: every second-edition entry ends up in exactly one
  known place (section 5.2).
- The app writing to the vault.
- Romaji for Japanese words anywhere.

## 3. Constraints

- The app never writes to the vault. The tool of section 6 writes to an output folder; the files
  are copied into the vault by hand after the checks, and the vault is committed or pushed only
  on the owner's word.
- The vault's `_claude-formatting-guide.md` is the authority on line format.
- The notes index is a rebuildable copy of the vault (`indexVault` runs at every start when the
  vault is there). Its layout changes in this work (section 7.2); that is approved by approving
  this document.
- Tests and hand checks never touch the real vault, the owner's index or port 3456. Hand checks
  use a scratch copy of the vault and port 3470.
- The source says of itself: the word selection and translations belong to 3A Corporation, the
  file is for use beside the books, and not for commercial use. It has no licence. It is used
  here for the owner's private notes only.
- Every Japanese string in the interface carries `lang="ja"`; colours come from theme tokens.

## 4. Approaches

**The app.** Today a textbook file is Genki when its `textbook:` line contains "genki" and
Quartet otherwise, and the index allows only those two textbook sources.

1. **A third named textbook (chosen).** The parser, the index and the interface learn "minna"
   beside "genki" and "quartet", and the three names are kept in one list so a fourth is a small
   change. Costs a change to the index layout (section 7.2).
2. **Any textbook by name.** One generic textbook source whose name comes from the file. More to
   change and test now, for textbooks the owner does not have.
3. **File the words under the Quartet source with another label.** No index change, but the data
   would call a Minna no Nihongo word a Quartet word. Rejected.

**The vault files.**

1. **A small tool in this repository (chosen):** rules, a table of hand decisions, and tests. It
   can be run again, and every decision is written down where it can be read.
2. **A one-off script outside the repository.** Quicker, but nothing to review or re-run.
3. **By hand.** About 2,000 lines; not considered.

**Words left out by judgment.**

1. **Kept in each lesson file, in a folded section the app does not read (chosen).** The owner's
   daily-use Genki lists already work this way ("nothing is deleted"), and a word is restored by
   moving one line.
2. **Dropped entirely.** Simpler files, but the choice could only be checked against this
   document.

## 5. What goes into the vault

### 5.1 Source

MinnaNoDS version 1.1.2 (`github.com/vitto4/MinnaNoDS`, commit `19ceb01`), file
`minna-no-ds.yaml`: 2,692 entries in 50 lessons, each with `id` (lesson, number), `edition`,
`kanji` (or none), `kana`, `romaji` and meanings in English and French.

Only entries whose `edition` includes 2 are used: **2,193** (book I 1,052, book II 1,141). The
second edition is the one sold today, and it already dropped most of the dated vocabulary of the
first. `romaji` and the French meaning are never read.

### 5.2 Where each entry goes

Every one of the 2,193 entries goes to exactly one of these:

| Where | Which | About |
|---|---|---|
| Not imported | Whole sentences: the entry ends in 。？ or ！ | 111 |
| The lesson's folded "Left out" section | Names, and words judged outdated or of no use to the owner (5.3) | 125 |
| The lesson's Vocabulary list | Everything else | 1,957 entries, 1,978 lines |

An entry can give two lines (5.6). The tool reports the three counts and fails if they do not
add up to 2,193.

### 5.3 Left out by judgment

Decided entry by entry and recorded in the decisions table (section 6), each with its reason.

- **Names (114):** people, cities, districts and stations, landmarks, festivals, companies and
  shops (real or invented for the textbook), brands, titles, fictional characters. Examples:
  ニューヨーク, 富士山, 金閣寺, ドラえもん, IMC, 神戸病院, JR. **Countries, languages and
  nationalities stay in the vocabulary.**
- **Outdated or low use (11):** 船便, 航空便（エアメール）, 汽車, 汽船, 回覧, 朱, 交わる,
  西洋化する, ガスサービスセンター, iPS細胞, ヒト.

Words that were considered and stay: CD, DVD, ビデオ, 電子辞書, 網棚, 徐行, そろばん,
栓抜き, のし袋, お見合い, オリンピック, ワールドカップ, 江戸時代, 国連, ノーベル賞, 授賞する.

The cut is by kind of word, as in the owner's daily-use Genki lists, not by a frequency number.

The classifying is done: all 2,082 entries that are not sentences were read for this design, and
the full lists of this section, of 5.4.3, of 5.6 and of 5.7 are given in the plan, entry by
entry. The builder copies them into the decisions table and does not classify anything.

### 5.4 Dictionary form

The textbook prints verbs in ます form. Each is written in dictionary form:

1. A form is accepted only on proof: the reference file has a verb entry with that writing and
   reading, and the app's own `conjugate` gives back exactly the textbook's ます form as its
   polite form. Exactly one such form: use it (食べます → 食べる, 行きます → 行く,
   なさいます → なさる).
2. A noun with します whose noun is a する-noun in the reference file: 勉強します → 勉強する.
3. Anything else ending in ます is settled in the decisions table. Known today: seven entries
   with two proven forms (借ります → 借りる, できます → できる twice, 足ります → 足りる,
   つきます → つく twice, おります → おる), and nine phrases (お茶を たてます → お茶をたてる,
   似て います → 似ている, ～と いいます → ～という).
4. An entry ending in ます that no rule and no table row covers stops the tool.

This is applied to every ます entry, including the few whose ます form has a dictionary entry of
its own (います → いる, いただきます → いただく).

### 5.5 Spelling matched to the notes

The textbook writes many early words in kana (わたし, きのう, いっしょに) where the owner's notes
have kanji (私, 昨日, 一緒に), and sometimes the other way round. The app joins words only when
they are spelled alike, so:

1. If the entry's spelling, after 5.4, is already a vocabulary word of the notes, it is kept.
2. Otherwise, the app's own matcher is asked which dictionary entry the Minna no Nihongo word
   is. If it names exactly one, and a vocabulary word of the notes is that same one entry with
   the same reading, the line is written with the notes' spelling. A final な is ignored when
   comparing readings, but only for a line that carries ［な］: a な-adjective may take the
   notes' spelling, a noun never becomes a な-form. Of several such words in the notes, the one
   seen most often is used.
3. Otherwise the textbook's spelling is kept: the kanji form when the source has one, else kana.

Three limits on rule 2, added after the first run on the real source (section 11):

- A change that would give two lines of one entry the same spelling is dropped. The textbook's
  second spelling (暖かい、温かい) is the textbook's own.
- A な-adjective moved to a kana spelling keeps its ［な］ (`たいへん［な］`), and a word with a
  context note keeps the note (5.6).
- A decisions row can exempt an entry (`keepSpelling`). One does: 36-1 あいます［事故に～］,
  whose kanji for this sense is not the notes' 会う.

Six entries are spelled by hand in the decisions table, because the matcher cannot decide them
and the standard spelling is the one the notes use: 私, 本当, 他の, 二三日, 燃えるゴミ, ゴミ箱.

Where either side is undecided between dictionary entries, nothing is changed. That leaves a few
duplicates in place of wrong joins (～しか "only" must not become 鹿).

The notes are read from a copy of the index, never from the owner's own file, and the run
records every spelling it changed.

Measured on a copy of the vault from 2027-01-01 with the finished tool: 89 lines take the notes'
spelling by this rule, 1,316 words already in the vault gain a Minna no Nihongo line, and 485
words are new. (The estimate this design was approved with: 81 by this rule, about 520 new.)

### 5.6 Line format

One bullet per word, in a `[!example]` callout, as the formatting guide sets out. Spaces inside
the textbook's Japanese are removed. The meaning is the source's English, unchanged but for the
corrections of 5.7.

| Kind | Source | Line |
|---|---|---|
| Kanji word | 新聞 / しんぶん | `新聞（しんぶん） - newspaper` |
| Kana word | ナイフ | `ナイフ - knife` |
| Verb | 食べます / たべます | `食べる（たべる） - eat` |
| Verb with a note | 吸います［たばこを～］ | `吸う（［たばこを～］すう） - smoke [a cigarette]` |
| Kana verb with a note | かけます［電話を～］ | `［電話を～］かける - make [a telephone call]` |
| Adjective with a note | 多い［人が～］ / おおい［ひとが～］ | `多い（［人が～］おおい） - many [people], much` |
| な-adjective, kanji | 親切［な］ / しんせつ［な］ | `親切（しんせつ［な］） - helpful, kind, …` |
| な-adjective, kana | ハンサム［な］ | `ハンサム［な］ - handsome` |
| Counter or pattern | －歳 / －さい | `～歳（～さい） - － years old` |
| Phrase | 細かい お金 | `細かいお金（こまかいおかね） - small change` |

The textbook's dash in a counter (－) becomes ～ in the Japanese, as the Genki files write it;
the English keeps the source's dash.

**A kana word never gets a reading.** Its context note sits in front of the word, as the vault
already writes such words (`［～が］ぬれる`). This design was approved with the line
`かける（［電話を～］かける）`. On a scratch copy of the vault that line took over twelve of the
owner's own words: the app shows, as a word's main line, the first line that has both a reading
and a meaning, a kana word of the notes has no reading, and so する showed "put on [tie]".
Changed while building (section 11). Words written with kanji are as approved. The read-back
below also stops the run on any kana word that carries a reading.

**Where a note sits.** In a note, ～ stands for the word. A note that ends in ～ comes before
the word (`［人が～］`, `［電話を～］`), whatever kind of word it is; a note that begins with ～
follows it (`もし［～たら］`); an optional ending follows it too (`［な］`, `［さん］`). The rule
for verbs does the first by itself; three lines of lesson 12 that are not verbs are set in the
decisions table.

**A reading is written in hiragana when the word mixes katakana and kanji, and spelled out when
the word has digits** (`ノーベル賞（のーべるしょう）`, `１１０番（ひゃくとおばん）`): ten lines,
set in the decisions table. The app's parser does not read a reading that contains katakana or
digits (it drops or doubles it), and the read-back below stopped the first run on these ten.
Quartet's file already writes such words this way.

These are settled line by line in the decisions table, because no rule fits them all (about 45
entries):

- Two spellings with one reading (暑い、熱い / あつい): two lines, one per spelling.
- An alternative in brackets (だれ（どなた）; 牛乳（ミルク）): two lines with the same meaning,
  or one line with both readings for a counter (`～階（～かい、～がい）`).
- Two words joined by ／ (夫／主人): two lines.
- Latin letters (CD, ATM, DVD): the line carries the reading from the reference file,
  `CD（シーディー） - CD, compact disc`.

Every line the tool writes is read back with the app's own parser, and the run fails unless the
term, reading and meaning that come back are the ones intended.

### 5.7 Corrections to the source

Found while checking the file against the reference file; applied through the decisions table:

| Entry | Source | Written as |
|---|---|---|
| 21-19 放送 | English "[commodity] prices", copied from the entry before | "broadcasting" |
| 33-43 | 置きます "happen" | 起きる |
| 34-38, 36-32 | ー個, ー世紀 (a long-vowel mark for the dash) | ～個, ～世紀 |
| 35-36 みんなの 学校 | English and French swapped | the English (in "Left out") |
| 37-37 サウジアラビア | "Saudia Arabia" | "Saudi Arabia" |

### 5.8 Files

```
vocabulary/minna/minna.md              index page (not indexed: no chapter)
vocabulary/minna/minna-l01.md … minna-l50.md
```

A lesson file:

```markdown
---
tags: [japanese, vocabulary, minna, minna-l06]
textbook: Minna no Nihongo
chapter: L6
entry_count: 48
---

# Minna no Nihongo Lesson 6 — Vocabulary

[[minna|← Minna no Nihongo index]] · 48 words

---

> [!example]+ Vocabulary (48)
> -   食べる（たべる） - eat
> -   飲む（のむ） - drink

> [!note]- Left out of the app (4)
> -   大阪デパート（おおさかデパート） - a fictitious department store
```

Words keep the textbook's order. A lesson with nothing left out has no "Left out" callout. The
app reads only `[!example]` callouts in textbook files, so the folded callout is not indexed and
not flagged. `entry_count` is the number of Vocabulary lines. The index page follows
`quartet-1.md`: a table of the 50 lessons with their counts, marked where book II begins, and a
line naming the source and its version.

The formatting guide gains one line: a `textbook:` containing "minna" is Minna no Nihongo.

## 6. The import tool

A development tool in this repository, like the dictionary builder: `src/minna/`, run with
`npm run minna:import -- --source <minna-no-ds.yaml> --notes <copy of the index> --out <folder>`.
It is not part of the app and not in the built app.

- **Reads** the source file, the reference file (`dict-data/reference.db`) and, for 5.5, a copy
  of the notes index. Without `--notes` it skips 5.5 and says so.
- **Writes** the 51 files of 5.8 into `--out`, and a report: the counts of 5.2, every spelling
  changed under 5.5, every entry the decisions table settled, and every ambiguous match.
- **The decisions table** is a file in `src/minna/`: for each entry it settles, the `id`, the
  Japanese as the source has it, and the decision (left out and why; a dictionary form; the
  lines to write; a correction). The tool checks each row's Japanese against the source and
  stops if they differ, so a later version of the source cannot be mis-applied without notice.
- It refuses a source whose version is not 1.x.
- Reading YAML needs `js-yaml` as a development dependency (it is already installed as a
  dependency of another package).

## 7. The app

### 7.1 Recognising the textbook

`parseTextbookFile`: a `textbook:` containing "minna" (any case) is source type `minna`, with
the label `Minna no Nihongo` whatever else the line says, so the source of a lesson-6 word is
`Minna no Nihongo L6`. Genki and Quartet are recognised as today, and any other name still falls
to Quartet as today.

### 7.2 The index

- `source_type` allows `minna`. SQLite cannot change a table's check in place, so
  `SCHEMA_VERSION` becomes 4 and an older index has its `entries` table dropped on opening,
  beside the two it already drops; the start-up indexing fills it again from the vault.
- If the vault is missing on the first start after the upgrade, the app has no old index to
  serve and stops with its existing "vault not found" message.

### 7.3 Everywhere a textbook source is named

One list of textbook source types (`genki`, `quartet`, `minna`) in `src/lib/textbook.ts` is used
by the textbook counts (`src/app.ts`), the textbook word list (`src/search.ts`) and the chapter
sort key (`src/indexer.ts`). The interface's own `isTextbookSource` gains `minna`.

The chapter sort key gives Minna no Nihongo the prefix `3`, after Genki (`1`) and Quartet (`2`):
lesson 6 is `3-06`, lesson 31 is `3-31`.

### 7.4 What the owner sees

- **Sidebar:** Textbooks lists Genki, Minna no Nihongo, Quartet I (by name, as today), each
  with its word count.
- **The textbook's list:** grouped "Lesson 1" … "Lesson 50", as Genki's is.
- **The small tag on a list row and a word page:** `Minna 6`, `Minna 31`. The full name with a
  "+1" does not fit a list row, so the tag alone is shortened; headings keep the full name.
  The sidebar was meant to as well, but at its present width (198 px) it has room for 92 px of
  label and the name needs 114 px, so the sidebar shows "Minna no Ni…". Left as found for the
  owner to decide (section 11).
- **A word in two textbooks** shows both tags, and its page lists each lesson line under the
  textbook sources, as a Genki and Quartet word does today. The lines of one textbook are in
  lesson order, first lesson first. (Until this work they came in the text order of the source
  name, which nobody saw while a word was in one lesson: 135 Minna no Nihongo words are in
  several, and showed as lessons 9, 42, 41, 33. A Genki word in two lessons now reads 4, 8 where
  it read 8, 4.)
- **Two lines of one lesson for one word.** The textbook lists some verbs twice in a lesson with
  different notes (います［子どもが～］ and います［日本に～］ in lesson 11). Today the page shows
  one line for each lesson label and hides any other (`distinctTextbook`), which is what keeps a
  Genki word from showing twice for its full and daily-use files. That changes to: a second line
  under the same label is shown when its meaning, cleaned as the page cleans it, is different.
  Five Minna no Nihongo words gain a line this way (する, いる, 出る, 君, 焼ける). On the copy of
  the index, 1,679 of the 1,681 doubled Genki lines have the same meaning and stay as they are;
  two Genki words will show a second line.

"Minna no Nihongo" is the book's own title in Latin letters, used as "Genki" is. It is the one
place this work shows a Japanese phrase that way.

### 7.5 Side effects to know about

- For a word that is in Quartet I and Minna no Nihongo but not in Genki or a lesson note, the
  meaning shown at the top of the list row becomes the Minna no Nihongo one, because the index
  reads `minna-…` folders before `quartet-1`. Each source's own line still shows on the page.
  Measured: 243 words are in both textbooks; for 50 of them the list row's meaning changes, and
  two such words show Minna no Nihongo's spelling in place of Quartet's.
- New words the matcher cannot decide between dictionary entries appear in the Review list.
  Measured: 9 (the estimate was about 35).
- Five words that the notes list more often under grammar than under vocabulary gain a
  vocabulary line and so become vocabulary words, by the app's existing majority rule. Two of
  them have a Genki line and one a Quartet I line, so Genki counts 1,732 words where it counted
  1,730, and Quartet I 1,527 where it counted 1,526.
- 消しゴム shows Minna no Nihongo's reading and meaning as its main line, because the app's parser
  cannot read the katakana in the reading Genki's file gives it (5.6). A fix to the parser is a
  separate piece of work and would put Genki's line back.
- The app treats one spelling as one word, whatever its reading, and drops a leading or trailing
  ～ when comparing. So a counter joins its noun (～本 with 本), and thirteen spellings of this
  textbook cover two readings (何 as なん and なに; 開く as ひらく and あく; 人, 月, 日, 分, 中,
  間, 家, 君, 会社, ある, 本). Each line still shows on the word's page under its lesson. This is
  how the Genki counters behave today and is not changed; the tool's report lists these
  spellings.

## 8. Order of work

1. The app change (section 7) and the tool (section 6) are built, reviewed and merged.
2. **The owner rebuilds the app** (`npm run app:build`). A build from before this work files
   every Minna no Nihongo word under Quartet I.
3. The tool is run; its output is checked on a scratch copy of the vault (section 9).
4. On the owner's word, the 51 files are copied into the vault and the formatting guide gets
   its line. The running app picks them up within seconds; it is then restarted once, because
   a running app adds a new file's lines after all others and only a start reads the files in
   their usual order (which decides the side effects of 7.5).
5. The vault is committed and pushed only when the owner asks.

## 9. Checks

- **Tests** for the parser, the index upgrade from version 3, the sort key, the counts, the
  tag, the two-lines-of-one-lesson rule of 7.4, and each rule and table kind of the tool,
  including the read-back of 5.6.
- **The real source** through the tool: the counts of 5.2 add up; no entry stops the run; the
  changed spellings are read through by hand.
- **A scratch vault** (a copy of the real one with the 51 files added) served on port 3470:
  the unparsed list is the same as without the files; Genki and Quartet I keep their word
  counts, but for the words that change kind (7.5: plus 2 and plus 1); the new textbook shows
  its own; a word known to be in Genki and Minna no Nihongo is one word with both sources; no
  Minna no Nihongo word is under Quartet I; no word of the notes that has a meaning of its own
  from a lesson or from Genki shows a Minna no Nihongo meaning as its main line (7.5 names the
  one exception).
- **In a window:** the three textbooks in the sidebar, a lesson list, the tag in a list row at
  the narrowest window, a word page with two sources, in Light and Dark.
- `npm test`, `npm run typecheck` and `npm run build` clean.

## 10. Left to the builder

- The shape of the decisions table and of the report.
- File and function names inside `src/minna/`.
- The wording of the index pages and of the checklist and README lines.
- How the tool finds proven dictionary forms, provided rule 5.4.1 holds.

## 11. Changed while building

Decided by the builder after this design was approved, each from a run on the real source or on
a scratch copy of the vault. The sections above are already amended.

1. **A kana word carries its context note on the word and has no reading** (5.6). The approved
   line replaced the owner's own meaning of twelve everyday kana words in list rows.
2. **Ten readings are written in hiragana or spelled out** (5.6), because the app's parser does
   not read a reading with katakana or digits in it.
3. **Spelling matched to the notes has three limits and six hand-set spellings** (5.5). The
   first real run doubled six lines, turned one noun into a な-form, dropped ［な］ from one
   adjective and gave one verb a kanji that is wrong for its sense.
4. **Two counts move** (7.5, 9): Genki plus 2 and Quartet I plus 1, by the app's existing rule
   for a word that is both in grammar notes and in vocabulary lists.
5. **The sidebar cuts the name** to "Minna no Ni…" (7.4). Not changed: widening the sidebar
   alters every screen and moves the window widths at which the word page gains columns.
6. **A word's textbook lines are in lesson order** (7.4), from the final review.
7. **A note that ends in ～ comes before the word for every kind of word** (5.6): three lines of
   lesson 12, from the final review.
8. **The read-back stops on a kana word that carries a reading** (5.6), so that rule 1 cannot be
   broken by a later version of the source without notice.
9. **The app is restarted once after the files are copied** (8), and the README says to rebuild
   the app before copying.

Final numbers from the real source (MinnaNoDS 1.1.2): 2,193 entries = 111 not imported + 125
left out + 1,957 vocabulary entries, in 1,978 lines and 50 lesson files. On the scratch vault:
1,800 Minna no Nihongo words, 485 of them new; nothing unparsed; no word lost.
