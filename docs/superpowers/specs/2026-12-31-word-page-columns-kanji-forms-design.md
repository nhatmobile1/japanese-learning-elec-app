# The word page: columns on wide windows, words sharing a kanji, and forms

Date: 2026-12-31

## 1. Intent

A word's page is one column, 640 px of content, pinned to the left of the detail pane. In a
full-screen window on a wide display the pane is about 2,030 px wide, so two thirds of it is
empty. The owner wants the page to use a wide window and to adjust as the window is made smaller,
and wants the extra room filled with two things that help with study: the owner's other words
that share a kanji with this one, and the forms of a verb or adjective.

## 2. Goals, non-goals, anti-goals

**Goals**

- The word page lays itself out in one, two or three columns by the width of the detail pane.
- Under each kanji of a word, the page lists the owner's other vocabulary words that use that
  kanji, each a link to its own page.
- A verb or adjective that has a dictionary entry shows a table of its forms.

**Non-goals**

- No change to the reference file or to `npm run dict:build`. Nothing new is downloaded.
- No stroke order and no pitch accent: the data in hand has neither.
- No forms for a word without a dictionary entry on its page, and none worked out for words that
  are not in the notes.
- No rows beyond section 6.2: no polite past, no たら, no ら-less potential.
- The word list keeps its 344 px. Widening it was offered and not taken up.
- No column that scrolls on its own or stays put while another scrolls: the page scrolls as one.

**Anti-goals**

- A wrong form. Where a class or a word is not certain, the table or the row is left out, never
  guessed.
- Romaji anywhere, labels included.
- The owner's notes pushed far down the page in a small window.
- Anything that looks different from today in a pane too narrow for two columns, other than the
  two new pieces of content.
- A column too narrow for its rows: a button cut off, a table or kanji row overlapping.
- A different reading order for the keyboard or VoiceOver.
- The app slowing down when the owner steps through the word list with the arrow keys.

## 3. Approaches considered

**For the empty space**

1. **Columns, dictionary beside notes (chosen).** Uses the width for something useful: the notes
   sit next to the dictionary. Applies only to words that have dictionary details.
2. **Kanji in a side column, as Jisho does.** Familiar, but kana words have no kanji, so the side
   column is often empty, and the notes stay below the dictionary.
3. **Centre the single column.** A few lines of CSS, but none of the width is used.

Set aside: stretching the one column to fill the pane (short rows with long gaps, sentences too
long to read comfortably).

**For what fills a third column**

1. **The owner's other words that share a kanji (chosen).** Entirely from the notes; ties a new
   word to known ones; applies to 7,336 of the 7,451 vocabulary words that have kanji.
2. **Forms of verbs and adjectives (chosen as well).** What the owner is studying; applies to
   about 1,370 of the 5,178 words that have a dictionary entry.
3. **Words studied the same day.** Small, but a textbook-only word would list its whole chapter.
4. **Kanji alone in its own column.** No new content, and some of the space stays empty.

## 4. The layout

The rule is measured on the detail pane, not the window, so hiding the sidebar counts. The pane
has 40 px of padding on each side, and columns are 56 px apart.

**The groups.** A word page has a header (word, reading, meaning, textbook tag, lesson count,
dates) and up to three groups of sections:

- **A, the dictionary:** the Dictionary section; and the Forms section when the page also has a
  Kanji section.
- **B, the kanji:** the Kanji section, with the owner's words under each kanji (section 5). When
  the page has no Kanji section, the Forms section sits here instead.
- **C, the notes:** Textbook, Studied on, Lessons or Lesson notes, Mentioned in, Related grammar.

A group with nothing to show does not exist for that page.

**The columns.**

| Detail pane | Columns allowed | Each column |
|---|---|---|
| under 1,100 px | one | as today |
| 1,100 to 1,749 px | two | equal, 482 px at the narrowest, 760 px at the widest |
| 1,750 px and over | three | equal, 519 px at the narrowest, 760 px at the widest |

- The allowed columns form a grid that is the same for every page at a given pane width. A page
  fills the grid from the left, one group to a column, and uses no more columns than it has
  groups; columns it does not fill stay empty.
- Three columns: A, B, C. Two columns with three groups: A above B on the left, C on the right.
  Two groups: one column each. One group, or one column allowed: everything in one column in the
  order Dictionary, Forms, Kanji, Textbook, Studied on, Lessons, Mentioned in, Related grammar.
- That order is also the order the sections are written in the page, at every width, so the
  keyboard and VoiceOver meet them in the same order as today.
- Columns stop growing at 760 px. Wider than that, the grid as a whole is centred in the pane.
- **One left edge.** Every page in the pane starts at the left edge of the grid's first column:
  a word with three groups, a word with one, a word still loading or showing an error, a grammar
  note, a guide article. The header of a word therefore does not move sideways when the owner
  steps from one word to the next, or while a page loads. An earlier draft centred the
  one-column pages; that made the header jump on every step, so it was dropped. The cost is that
  a page with little to show leaves the right of a wide pane empty.
- The header spans the columns the page uses.
- There is no vertical line between columns: each section's heading rule is enough.
- A change of column count is immediate, with no animation, and does not reset a "Show all"
  that has been pressed.
- With the sidebar showing, the pane is 1,100 px wide when the window is 1,642 px wide, and
  1,750 px when the window is 2,292 px. With the sidebar hidden: 1,444 and 2,094 px. A 14-inch
  MacBook in full screen keeps one column unless the sidebar is hidden; a 16-inch one gets two;
  the owner's full-screen window gets three, each about 612 px.

**Text size.** Every width in this section is for the Regular text size. The Small and Large
settings scale the page by 0.92 and 1.13, and each width here is multiplied by the same factor,
so a column never holds less text than at Regular. At Large, two columns begin at a pane of
1,243 px and three at 1,978 px; at Small, at 1,012 and 1,610 px.

**Every other page** (grammar notes, grammar guide articles, Settings) keeps one column of at
most 720 px, at the shared left edge. In a pane too narrow for two columns it is exactly as today.

## 5. The owner's words that share a kanji

Under each kanji in the Kanji section, after its facts line, the page lists the owner's other
words that are written with that kanji.

- **Which words.** Rows of the `words` table of kind `vocab` whose `term` contains the character,
  leaving out the word the page is about. Grammar items are not listed.
- **Order.** Most studied first: the order the word list calls "frequency" (`lesson_count`
  descending, then `occurrence_count` descending, then `norm_term`).
- **What shows.** A small heading, "Your words with 遅" and the count, then the first five words.
  A "Show all N" button, where N is the count, reveals the rest in place. Each row is one line:
  the word, its reading when it has one, and its meaning as the word list shows it, cut with an
  ellipsis when it does not fit. When the word and its reading alone are wider than the row, the
  reading is cut with an ellipsis too and the meaning is left out; the word itself is never cut
  unless it is wider than the row.
- **A row is a link.** Pressing it opens that word's page the way a "Related grammar" link opens
  its page, so Back returns. Each word is sent with everything a row of the word list carries, so
  the page it opens has its full header at once (textbook tag, lesson count, dates).
- A kanji no other word uses shows no heading and no list.
- The Kanji section's own limit stays: four kanji, then "Show all N".
- The lists come with the word's page: `GET /api/word/:normTerm` sends every word of every list,
  in order. There is no second request and so nothing that can fail to load.
- **Speed.** On the owner's index (9,392 vocabulary words) the lists must add no more than 10 ms
  to the word route for a word with four kanji, measured. A typical kanji is in about 20 other
  words and the most used in 217.

## 6. Forms

A table of the word's own conjugations, in a section headed "Forms" that sits after Dictionary.

### 6.1 Which words get a table

The server works the table out when the page is asked for, because only the server knows which
dictionary form the note matched. Nothing is stored. A word gets a table when all of these hold:

1. Its page shows a dictionary entry (the outcome is `auto` or `chosen`). A word waiting for a
   choice, a dismissed one and a word with no match get none.
2. A class is found for it:
   - a note written with する or します on the end, matched by taking that off, is a **する-verb**.
     The exception: when the dictionary has an entry of its own spelled with する on that stem and
     that entry is not a plain する-verb (it carries `vs-s` or `vs-c`, or lacks `vs-i`), the word
     gets no table. 供します is 供する, a `vs-s` verb, and 供できる is not a form of it.
     A second exception, for a note that ends in します: when the dictionary has a `v5s` verb
     spelled as the stem followed by す, the note may be that verb's polite form, and it gets no
     table if the stem is written in kana (すごします is 過ごす) or if the matched noun is that
     verb's own stem form (引越 read ひっこし beside 引越す read ひっこす). 指示します keeps its table:
     指示 is read しじ and 指示す さししめす, so the する-verb is the one meant;
   - otherwise the class is the only supported word-type code of the first sense the page
     shows; a first sense with two different supported codes (勝つる is filed as `v1` and `v5r`)
     gives no table. A class that appears only in a later sense does not count: まだ is an adverb first and
     a な-adjective only in its fifth sense, and まだに is not a word.
3. The dictionary form ends the way its class does (a `v5k` word in く, an `adj-i` word in い, and
   so on). If it does not, there is no table.
4. It is not one of the words the rules are known not to fit:
   - a word whose senses carry `vs-c` as well (愛す, 達す), whatever its class;
   - a word ending in ござる (the dictionary files it under `v5r`, and its polite form is
     ございます);
   - a `v5r-i` word other than ある itself and words ending in がある (so 有る, 在る and つつある
     get no table);
   - a `v5k-s` word that ends in kana ゆく;
   - a `v5k` word that ends in 行く, 往く, 逝く, 征く, いく or ゆく (the dictionary files a few
     行く compounds under the plain class, and their past is 行った, not 行いた);
   - a `v5u-s` word that does not end in 問う, 訪う, 請う, 乞う or 恋う, and every `v5u-s` word
     in kana (与え給う and its like, whose forms the class does not give);
   - a `v5u` word that ends in たもう;
   - an `adj-i` word that ends in が, の, も or は followed by いい (食いつきがいい), which is an
     いい-adjective filed under the wrong class.

Supported codes: `v1`, `v1-s`, `v5b`, `v5g`, `v5k`, `v5k-s`, `v5m`, `v5n`, `v5r`, `v5r-i`, `v5s`,
`v5t`, `v5u`, `v5u-s`, `v5aru`, `vk`, `vs-i`, `adj-i`, `adj-ix`, `adj-na`.

Not supported, so no table: `vs-s` (愛する and its like) and `vz`, whose forms differ from word to
word; `v5uru`; every archaic class; `vs` on its own (a noun that can take する, noted without it);
and every code that is not a verb or adjective.

Measured on the owner's words with these rules: 1,368 tables (723 verbs, 157 nouns noted with
する or します, 188 い-adjectives, 300 な-adjectives). 34 words have their class only in a later
sense and get none.

Measured again on the finished build: 1,365 tables (720 verbs, 157 nouns noted with する or
します, 188 い-adjectives, 300 な-adjectives). The 1,368 above is a count by class alone; rules 3
and 4 withhold three of those words. The rules added while building (section 12) withhold none of
the owner's words today.

The forms are built on the dictionary form the note matched: for a する-verb that is the matched
noun followed by する; for a な-adjective it is the form without な.

### 6.2 The rows

**Verbs**, eleven rows, each with an affirmative and a negative cell:

| Row | Affirmative | Negative |
|---|---|---|
| Plain | dictionary form | ない |
| Polite | ます | ません |
| Past | た | なかった |
| て-form | て | なくて |
| Potential | potential | its ない |
| Passive | passive | its ない |
| Causative | causative | its ない |
| Causative-passive | causative-passive | its ない |
| Volitional | よう or おう | none: the cell is empty |
| ば-form | ば | なければ |
| Imperative | imperative | dictionary form and な |

**Adjectives**, five rows: Plain, Past, て-form and the conditional with both cells, and Adverb
with an affirmative cell only. The conditional row is labelled "ば-form" for an い-adjective and
"なら" for a な-adjective.

Row labels are English words, with kana where the name is Japanese ("て-form", "ば-form", "なら").

### 6.3 The rules

`S` is the dictionary form without its last kana, unless a line says otherwise.

**Five-step verbs** (`v5…`). The last kana picks a row of this table:

| Ends in | A | I | E | O | て | た |
|---|---|---|---|---|---|---|
| う | わ | い | え | お | って | った |
| く | か | き | け | こ | いて | いた |
| ぐ | が | ぎ | げ | ご | いで | いだ |
| す | さ | し | せ | そ | して | した |
| つ | た | ち | て | と | って | った |
| ぬ | な | に | ね | の | んで | んだ |
| ぶ | ば | び | べ | ぼ | んで | んだ |
| む | ま | み | め | も | んで | んだ |
| る | ら | り | れ | ろ | って | った |

| Row | Affirmative | Negative |
|---|---|---|
| Plain | the form itself | S A ない |
| Polite | S I ます | S I ません |
| Past | S た | S A なかった |
| て-form | S て | S A なくて |
| Potential | S E る | S E ない |
| Passive | S A れる | S A れない |
| Causative | S A せる | S A せない |
| Causative-passive | S A される; for a verb in す, S さ せられる | S A されない; S さ せられない |
| Volitional | S O う | |
| ば-form | S E ば | S A なければ |
| Imperative | S E | the form itself and な |

The causative-passive is the form Genki teaches: the short one (書かされる) for five-step verbs,
except those ending in す (話させられる). The long form of the others (書かせられる) is also correct
and is not shown.

Exceptions:

- `v5k-s` (行く, and words ending in 行く or いく): て and た are って and った.
- `v5u-s` (問う): て and た are うて and うた.
- `v5r-i` (ある): with `P` the form without its final ある, the negative cells of Plain, Past,
  て-form and ば-form are P ない, P なかった, P なくて and P なければ. Every other cell follows the
  る row (あります, ありません, あった, あって, あろう, あれば, あれ, あるな). The Potential, Passive,
  Causative and Causative-passive rows are left out, so the table has seven rows.
- `v5aru` (いらっしゃる, おっしゃる, くださる, なさる): Polite is S い ます and S い ません, and the
  imperative is S い. The same four rows are left out.

**One-step verbs** (`v1`). `S` is the form without る.

| Row | Affirmative | Negative |
|---|---|---|
| Plain | S る | S ない |
| Polite | S ます | S ません |
| Past | S た | S なかった |
| て-form | S て | S なくて |
| Potential | S られる | S られない |
| Passive | S られる | S られない |
| Causative | S させる | S させない |
| Causative-passive | S させられる | S させられない |
| Volitional | S よう | |
| ば-form | S れば | S なければ |
| Imperative | S ろ | S るな |

- `v1-s` (くれる): the imperative is S alone (くれ).

**来る** (`vk`). The form ends in 来る or くる; `S` is what comes before that. The kana changes
with the form:

| Row | Affirmative | Negative |
|---|---|---|
| Plain | くる | こない |
| Polite | きます | きません |
| Past | きた | こなかった |
| て-form | きて | こなくて |
| Potential | こられる | こられない |
| Passive | こられる | こられない |
| Causative | こさせる | こさせない |
| Causative-passive | こさせられる | こさせられない |
| Volitional | こよう | |
| ば-form | くれば | こなければ |
| Imperative | こい | くるな |

Written with the kanji, the first kana of each is 来: 来る, 来ない, 来ます, 来い.

**する** (`vs-i`, and a する-verb by 6.1). The form ends in する; `S` is what comes before it.

| Row | Affirmative | Negative |
|---|---|---|
| Plain | S する | S しない |
| Polite | S します | S しません |
| Past | S した | S しなかった |
| て-form | S して | S しなくて |
| Potential | S できる | S できない |
| Passive | S される | S されない |
| Causative | S させる | S させない |
| Causative-passive | S させられる | S させられない |
| Volitional | S しよう | |
| ば-form | S すれば | S しなければ |
| Imperative | S しろ | S するな |

- When が or を comes directly before する (気がする, 買い物をする), the Potential row is left out:
  気ができる is not the potential of 気がする.

**い-adjectives** (`adj-i`). `S` is the form without い.

| Row | Affirmative | Negative |
|---|---|---|
| Plain | S い | S くない |
| Past | S かった | S くなかった |
| て-form | S くて | S くなくて |
| ば-form | S ければ | S くなければ |
| Adverb | S く | |

- `adj-ix`, read with a final いい (いい and words ending in it): the plain affirmative is the
  form itself; in every other cell the first い of the final いい is よ (よくない, よかった,
  よくて, よければ, よく). Written with kanji (良い read いい) the written forms follow the
  い-adjective table and the reading changes the same way.
- `adj-ix`, read with a final よい (心地よい, 良い read よい): the い-adjective table as it
  stands, with no change of reading.

**な-adjectives** (`adj-na`). `S` is the form itself.

| Row | Affirmative | Negative |
|---|---|---|
| Plain | S だ | S じゃない |
| Past | S だった | S じゃなかった |
| て-form | S で | S じゃなくて |
| なら | S なら | S じゃなければ |
| Adverb | S に | |

### 6.4 Readings

A cell shows the form as written. A reading is shown beside it only where the reading of a kanji
changes with the form, which is 来る written with its kanji and an `adj-ix` word written with
kanji and read with a final いい. The reading starts from the word's own reading; when the note
gives none, from the entry's first reading that applies to that written form (for 良い that can
be よい, and then the table is the plain い-adjective one). A word that would need a reading and
has neither gets no table. Nor does one whose reading does not fit what is written: the kana
written just before 来る, or before the last kanji of an いい-adjective, must be the end of the
reading's stem (あったま来る with the reading あたまにくる gets none).

### 6.5 The short table

In one or two columns a verb's table shows its first five rows (Plain, Polite, Past, て-form,
Potential) and a "Show all N" button, where N is the number of rows the table has. In three
columns the whole table shows and there is no button. A table of seven rows or fewer always shows
whole. The switch follows the pane's width as the window is resized.

### 6.6 What the table is not

The table is mechanical. For a few verbs a row is well formed but not something people say (the
potential of わかる or できる). The page does not know which, and shows the row.

## 7. Server and data

- `GET /api/word/:normTerm`: each kanji of `reference.kanji` gains its list of words, each in
  the shape a row of the word list has, and `reference.dictionary` gains the forms table or null.
  Both are absent in the same cases as the rest of `reference`: no reference file, or a word
  that is not vocabulary.
- A fault while reading the reference file still costs only the dictionary details, as now.
- No new route, no write, no change to the notes index (`src/db.ts`, `src/indexer.ts` and
  `src/watcher.ts` are not edited) and no change to the reference file's format.

## 8. Constraints carried over

- Colours only from theme tokens; text contrast 4.5:1 in all ten palette sets.
- Motion only on `background-color` and `color`, 120 ms. Layout changes are not animated.
- Every Japanese string inside `lang="ja"`; no romaji.
- The forms are a real table: column headings, row headings, and an empty cell that is empty,
  not a dash.
- Minimum window size stays 960 by 560.
- The running app never uses the network and never writes to the vault.
- Nothing from the owner's notes in code, fixtures, commits or documents.

## 9. Checking

- **Forms:** a test for every class with every cell compared against known conjugations, using
  ordinary dictionary words: 書く, 泳ぐ, 話す, 待つ, 死ぬ, 遊ぶ, 読む, 帰る, 買う, 行く, 問う, ある,
  いらっしゃる, 食べる, 見る, くれる, 来る in kanji and in kana, する, a noun noted with する and
  with します, 高い, いい, a word ending in いい, 良い read いい, 良い read よい, 心地よい, 静か,
  and a な-adjective noted with な. Also: no table for an unsupported class, for an ending that
  does not fit, for a word waiting for a choice, for a class met only in a later sense (まだ), and
  for each word of rule 4 in 6.1 (愛す, ござる, 有る, つつある, a word in kana ゆく,
  食いつきがいい); a table for 気がある; and no Potential row for 気がする.
- **Forms on the owner's words, numbers only:** how many words get a table (1,368 expected);
  every cell holds only kana, kanji and the long-vowel mark; every plain affirmative cell equals
  the dictionary form.
- **Words sharing a kanji:** tests over the fixture vault for the order, for leaving out the word
  itself, for vocabulary only, and for a kanji no other word uses. The 10 ms limit is measured on
  a scratch copy of the owner's index.
- **Layout:** by hand in a real window with invented notes on a scratch port. Window widths 960,
  1280, 1512 with the sidebar showing and hidden, 1728 and 2560; Light and Dark. Pages: a verb
  with kanji, a kana verb, a noun with kanji, a kana noun, a word waiting for a choice, a word
  with no dictionary details, a word with many lessons, a grammar note with a chart, a grammar
  guide article, Settings. At each: the column count of section 4, nothing cut off or
  overlapping, no sideways scroll bar, the keyboard order unchanged. Stepping through a list
  with the arrow keys, the header's left edge is measured and does not move, from word to word,
  from a word to a grammar note, or while a page loads. The widths are checked again at the
  Small and Large text sizes.
- New text is measured for contrast in all ten palette sets.
- The manual checklist gains items for the three layouts, a kanji word link, and a forms table.

## 10. Build order

Three steps, each usable when it lands: the layout; the words sharing a kanji; the forms.

## 11. Left to the builder

Class names and markup; the names and exact shapes of the new payload fields; how the kanji lists
are computed within the 10 ms limit (a query for each kanji, or an index kept until the notes
change); the CSS (a container query on the detail pane is the expected tool, and it can also
drive the short table of 6.5); and the styling of the two new blocks within the existing rows,
headings and "Show all N" control.

## 12. Changes made while building

Decided by the builder on 2026-12-31 while the plan was carried out, each because a table would
otherwise have shown a wrong form. They are written into section 6.1 above; this is the list.

- **Three more kinds of word get no table** (6.1, rule 4): a `v5k` word ending in 行く, 往く, 逝く,
  征く, いく or ゆく; a `v5u-s` word that does not end in 問う, 訪う, 請う, 乞う or 恋う, and every
  `v5u-s` word in kana; a `v5u` word ending in たもう. The dictionary files a handful of rare or
  literary words under these classes, and the class's rules give them wrong forms. In the whole
  dictionary file this withholds 32 spellings (9, 22 and 1); none is among the owner's words today.
- **A word noted with します whose する-verb has its own special entry gets no table** (6.1,
  rule 2). 20 such spellings exist in the dictionary file (供します, 証します, 注します, 相対します,
  幸いします and kana spellings); none is among the owner's 157 する-words today.
- **Measured count:** 1,365 tables, not 1,368 (6.1). 18 cells hold 々, which is part of the
  dictionary form itself (section 9 says kana, kanji and the long-vowel mark).
- **A します note that may be a す-verb's polite form gets no table** (6.1, rule 2). In the
  dictionary file this withholds 15 kana spellings (すごします, とかします, けがします, ほごします and
  others) and 6 kanji spellings (引越します, 呼出します, 指差します, 持越します, 貸出します, 払戻します);
  36 kanji spellings with unrelated readings keep their table (指示します, 脱出します, 解明します).
  The cost: けがします is more often 怪我する than 汚す, and it gets no table either; noted as
  けがする or 怪我します it does. None of the owner's 22 します words is touched today.
- **A first sense with two supported classes gets no table** (6.1, rule 2): four spellings in
  the dictionary file (勝つる, かつる, 厭う, いとう), none of the owner's.
- **A reading that does not fit the written form gives no table** (6.4): one spelling of the 222
  that show readings (あったま来る).
- **A kanji-list row that is too narrow** (5) cuts the reading with an ellipsis and leaves the
  meaning out, instead of clipping the reading mid-character. Seen at the Large text size in the
  narrowest window, and at the Default size with a word of eight characters or more.
- **Left as they are,** each small and none showing wrong content: a word whose kanji is only
  inside a ［…］ aside is still listed under that kanji (2 of the owner's 9,392 words); while a
  page loads its header is one column wide and spans the page's columns once loaded, so a very
  long meaning can re-wrap; pressing "Show all N" leaves keyboard focus on the page, not on the
  newly shown rows; a する-verb in kana whose noun ends in が (けがする) shows no Potential row.
- **良い and readings** (6.4): a note 良い, read いい or よい, matches the dictionary's よい entry
  and gets the plain い-adjective table with no readings, as 6.4 says. Readings beside the cells
  are seen on an いい-adjective written with kanji, such as 格好良い, and on 来る.
