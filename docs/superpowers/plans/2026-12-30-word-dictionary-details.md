# Dictionary and Kanji Details on Vocabulary Words Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a Dictionary section and a Kanji section on every vocabulary word, fed by one reference file built from the EDRDG downloads, and let the owner choose the entry for words that fit several.

**Architecture:** A build command (`npm run dict:build`) reads the EDRDG files into one read-only SQLite reference file, separate from the notes index. The server opens that file at start, finds the entry for a word by the rules of spec §7.2, and adds a `reference` value to the word response. The owner's hand-made choices live in one JSON file in the app's data folder, written through a single narrow `PUT` route. The UI renders two new sections in the word pane, a chooser for ambiguous words, a "Dictionary review" list in the sidebar, and a Sources block in Settings.

**Tech Stack:** TypeScript, Hono 4, `node:sqlite`, React 19 + Vite 8, vitest 4, Electron 43, tsx. One new development dependency: `sax` (already in `node_modules` at 1.6.0 through electron-builder).

**Spec:** `docs/superpowers/specs/2026-12-30-word-dictionary-details-design.md`

## Global Constraints

- No romaji in any text the app writes, as input or display. Tag **codes** (`v1`) travel through the reference file and the API; the source's English descriptions of tags ("Ichidan verb", "futsuumeishi") never reach the page.
- The notes index is untouched: `SCHEMA_VERSION` in `src/db.ts` stays `3`, and `src/db.ts`, `src/indexer.ts` and `src/watcher.ts` are not edited.
- The app never writes to the vault. The only file the running app writes for this feature is the owner's choices file. The reference file is opened read-only.
- The running app never uses the network. Only `npm run dict:build` downloads, with the header `User-Agent: dictionary-build` and no personal detail.
- Tests never use the network and never touch the owner's data: not the real vault, not `~/Library/Application Support/japanese-learning-app/`, not port 3456. Tests use temporary folders. Hand checks use a scratch folder, port 3470, and `DICT_CHOICES_PATH` pointing into the scratch folder; stop only the server you started, by pid.
- Fixture data is invented dictionary-style data (see "Fixture data"). Nothing is copied from the owner's notes into code, fixtures, commits or task reports.
- Never run `npm run app:build`: it overwrites the build the owner uses.
- Never commit anything under `.superpowers/`, `.playwright-mcp/`, `release/`, `dist-electron/` or `dict-data/`.
- Every Japanese string is inside an element with `lang="ja"`.
- Colours in `web/src/ui/ui.css` come only from theme tokens or `color-mix` of theme tokens. New text uses only `--ink`, `--ink2`, `--muted` or `--accent` on `--content`; any other pair is added to `PAIRS` in `web/src/lib/theme.test.ts` (4.5:1 in all ten palette sets).
- Motion: only `background-color` and `color`, 120 ms. No cards, coloured side stripes, pills, shadows or new radius in the new sections.
- IME guards (`e.isComposing || e.keyCode === 229`) are not touched.
- Exact values from the spec: priority tags that make a form common are `news1`, `ichi1`, `spec1`, `spec2`, `gai1`; search-only tags are `sK` and `sk`; build minimums are 150,000 word entries, 10,000 kanji, 5,000 kanji with parts, 100,000 example pairs; senses shown before "Show all" 5, kanji 4, candidates 6; data is "more than a month old" after 31 days.
- Commit messages end with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- Checks that must pass after every task: `npm test` and `npm run typecheck`.

## Amendments made during execution

The plan was executed on 2026-12-30 and 2026-12-31. Where the built code differs from a task's text
below, this list is the record; the spec was corrected in the same pass and is the authority.

- **Task 4, storage layout.** The schema block in Task 4 gave a file of 172 MB. As built: an entry
  and a kanji record are each one compact JSON text (`src/dict/pack.ts`: empty lists, `false` and
  missing values left out, a gloss with no type a bare string, a kanji's small records as short
  lists); `form(text, kind, seq)` is keyed by those three columns with no row id; folded text lives
  in `form_fold(fold, kind, seq)`, which holds a row only where folding changes the text; `kanji`
  is an ordinary table. Result: 83.1 MB. `name`, `name_form` and `name_form_fold` have the same shapes.
- **Task 3.** With `--all-sentences` every word link is kept (the first version removed repeats per
  sentence, which dropped 36,964 links). The Tanaka Corpus record count and its 100,000 minimum
  count the pairs read (151,816), not the pairs stored.
- **Task 4.** JMnedict's date comes from `dates.json`, and is null when the file is absent.
- **Task 5.** `src/app.ts` is also edited (`AppOptions.reference`), though the task's file list omits it.
- **Task 6.** The meaning-word ending rule tries `ing`, `ed`, `es`, `s` in that order and removes the
  first that ends the word and leaves at least three letters.
- **Task 7.** `spelling.reading` is null for a shortened word matched through a reading. The example
  must agree with the senses and forms sent (spec 7.4, last paragraph).
- **Task 9.** `ReviewIndex` takes the SQL order clause as a fourth constructor argument, so
  `src/dict/review.ts` does not import from `src/app.ts`. An `Origin` that cannot be parsed is
  refused with 403. A configured IPv6 `host` is compared in its bracketed form.
- **Task 10.** `gradeLabel` follows its test (1 to 6, 8, 9 and 10; anything else gives null).
  `formLabel` picks by the table's order: rare, then old, then irregular. In `kunParts` a trailing
  `-` becomes `〜` at the end of the okurigana when there is okurigana.
- **Task 12.** After "Change" the heading's count reads "N possible entries".
- **Task 13, Step 6.** The fixture date 2026-12-01 is not more than 31 days old before 2027-01-02, so
  the check expects no "More than a month old" line for it, and sees the line with a scratch copy of
  the reference file whose JMdict date is rewritten to 2026-10-01.
- **Task 14, Step 4.** The review list holds 52 words, not about 51 (spec 7.2 has the measured numbers).
- **Commit trailers.** A commit made by a subagent carries the trailer of the model that wrote it;
  the Fable line in Global Constraints applies to the controller's own commits.
- **Final review.** One fix wave followed the whole-branch review. The save route also requires
  the other end of the connection to be this Mac (`src/peer.ts`; spec 7.7). The word's own reading
  is found by exact text, then with katakana folded (spec 7.3). `Reference.links` orders best
  first across every stored group (spec 7.4). A failed save logs its reason and answers
  `{ error: 'choice not saved' }`. A read error in a reference file that opened gives the word
  page `reference: null` and one warning (spec 7.1). The save-error line sits under the
  explanation line, and each "Use this entry" button is named by headword and reading (spec 8.7).

## Review Focus

- **A broken reference file:** a zero-byte file, a file of random bytes, or a reference with another format number at `dictPath` leaves the app starting and behaving as it does without a reference; it never throws at start. (Task 5)
- **A cut-off download:** a gzip file truncated mid-stream stops the build with an error and leaves the previous `reference.db` byte for byte as it was, with no `.tmp` file behind. (Task 4)
- **A term that is nothing after cleaning:** a word whose term is only `〜`, only an aside (`［な］`) or only furigana gives the outcome `none`, never an exception and never a lookup of the empty string. (Task 6)
- **A hand-edited choices file:** entry numbers written as strings, `choices` as an array, a missing `version`, or valid JSON that is not an object are all "unreadable": no crash, no choices applied, file not overwritten, saves refused. (Task 8)
- **Words whose key needs escaping:** a word whose `norm_term` contains `%` or `/` gets `reference` on `GET` and a clean `409` on `PUT`, not a `404` or `500`. (Task 9)

## Fixture data

All of it lives in `tests/dictFixture.ts`. It is invented for the rules it exercises; two entries (1000130 and the 限 line) are deliberately unreal.

**JMdict** (`JMDICT_XML`): an XML document with the header comment `<!-- JMdict created: 2026-12-01 -->`, a DOCTYPE whose internal subset declares these entities in JMdict's own form (`<!ENTITY v1 "Ichidan verb">`): `n` "noun (common) (futsuumeishi)", `vs` "noun or participle which takes the aux. verb suru", `vt` "transitive verb", `vi` "intransitive verb", `adj-i` "adjective (keiyoushi)", `adj-na` "adjectival nouns or quasi-adjectives (keiyodoshi)", `v1` "Ichidan verb", `v5k` "Godan verb with 'ku' ending", `int` "interjection (kandoushi)", `abbr` "abbreviation", `uk` "word usually written using kana alone", `food` "food, cooking", `ksb` "Kansai-ben", `rK` "rarely used kanji form", `sK` "search-only kanji form". Seventeen entries; `[x]` is a priority tag, `(x)` an information tag:

| seq | written forms | readings | senses |
|---|---|---|---|
| 1000010 | 引き出し [ichi1][news1] · 引出し · 抽き出し (rK) · 抽斗 (rK) · 引きだし (sK) | ひきだし [ichi1] · ひきいだし restricted to 抽斗 | ① n: drawer ② n: withdrawal (of money from an account) ③ *no `<pos>` element*: variety of knowledge and experience useful for handling things impromptu |
| 1000020 | 紙 [ichi1] | かみ [ichi1] | ① n: paper |
| 1000030 | 髪 [ichi1] | かみ [ichi1] | ① n: hair (on the head) |
| 1000040 | 神 [ichi1] | かみ [ichi1] | ① n: god; deity; divinity; spirit |
| 1000050 | 加味 | かみ | ① n, vs, vt: seasoning; flavouring |
| 1000060 | 辛い [ichi1] | からい [ichi1] | ① adj-i: spicy; hot ② adj-i: salty |
| 1000070 | 辛い [ichi1] | つらい [ichi1] | ① adj-i: painful; bitter; heart-breaking |
| 1000080 | 勉強 [ichi1] | べんきょう [ichi1] | ① n, vs, vt: study ② n, vs, vi: diligence; working hard |
| 1000090 | 静か [ichi1] | しずか [ichi1] | ① adj-na: quiet; silent |
| 1000100 | *none* | テレビ [gai1] | ① n, misc abbr: television; TV |
| 1000110 | 拉麺 (rK) · 老麺 (rK) | ラーメン [gai1] | ① n, misc uk, field food, `<lsource xml:lang="chi">拉麺</lsource>`: ramen |
| 1000120 | 気付く [ichi1] · 気づく | きづく [ichi1] | ① v5k, vi: to notice; to recognize |
| 1000130 | 木付く · 気づく (sK) | きづく | ① v5k, vi: to stick to a tree |
| 1000140 | Ｔシャツ [gai1] | ティーシャツ [gai1] | ① n: T-shirt |
| 1000150 | 閉める [ichi1] · 締める [ichi1] | しめる [ichi1] | ① stagk 閉める, v1, vt, `<ant>開ける</ant>`: to close; to shut ② stagk 締める, v1, vt, `<xref>結ぶ</xref>`, `<s_inf>of a belt, tie, etc.</s_inf>`: to tie; to fasten |
| 1000160 | 上手 [ichi1] | じょうず [ichi1] · うわて · かみて | ① stagr じょうず, adj-na, n: skillful; good (at) ② stagr うわて, n: upper part ③ stagr かみて, n: `<gloss g_type="expl">stage left</gloss>` |
| 1000170 | *none* | おおきに | ① int, dial ksb: thank you |

**KANJIDIC2** (`KANJIDIC_XML`): header `<date_of_creation>2026-12-02</date_of_creation>`; six characters.

| literal | grade | stroke_count | on (`ja_on`) | kun (`ja_kun`) | meanings |
|---|---|---|---|---|---|
| 引 | 2 | 4 | イン | ひ.く, ひ.ける | pull, tug, jerk; plus `<meaning m_lang="fr">tirer</meaning>` |
| 出 | 1 | 5 | シュツ, スイ | で.る, -で, だ.す, -だ.す, い.でる, い.だす | exit, leave |
| 休 | 1 | 6 | キュウ | やす.む, やす.まる, やす.める | rest, day off; plus `<q_code qc_type="skip">1-2-4</q_code>` |
| 紙 | 2 | 10 | シ | かみ | paper |
| 辛 | 8 | 7 | シン | から.い, つら.い | spicy, bitter |
| 亘 | 9 | 6 then 5 (two `stroke_count` elements) | コウ | わた.る | span, range |

**KRADFILE** (`KRAD_TEXT`, written to disk as EUC-JP): a `#` comment line, then `引 : ｜ 弓`, `出 : ｜ 山 凵`, `休 : 化 木`, `紙 : 糸 氏 幺 小`, `辛 : 立 十 辛`, `限 : 阡 艮 邦`.

**RADKFILE** (`RADK_TEXT`, EUC-JP): a `#` comment line, then one `$` line per part followed by one line of kanji. The 22 stand-in lines exactly as the real file has them: `$ 化 2 js01`, `$ 个 2 js02`, `$ 并 2 js07`, `$ 刈 2 3331`, `$ 乞 2 js10`, `$ 込 3 6134`, `$ 尚 3 js04`, `$ 忙 3 3D38`, `$ 扎 3 3F37`, `$ 汁 3 4653`, `$ 犯 3 4A6D`, `$ 艾 3 js03`, `$ 邦 3 kozatoR`, `$ 阡 3 kozatoL`, `$ 老 4 js05`, `$ 杰 4 4944`, `$ 礼 4 504B`, `$ 疔 5 4D46`, `$ 禹 5 5072`, `$ 初 5 5C33`, `$ 買 5 5474`, `$ 滴 11 3557`. Ordinary lines: `$ ｜ 1`, `$ 十 2`, `$ 凵 2`, `$ 弓 3`, `$ 山 3`, `$ 幺 3`, `$ 小 3`, `$ 木 4`, `$ 氏 4`, `$ 立 5`, `$ 糸 6`, `$ 艮 6`, `$ 辛 7`.

**Examples** (`EXAMPLES_TEXT`, UTF-8, a tab between Japanese and English):

```
A: きれいなタオルは引き出しにありますよ。	The clean towels are in the drawer.#ID=100001_200001
B: 奇麗{きれいな} タオル は 引き出し~ に 有る{あります} よ
A: 彼は引き出しを開けた。	He opened the drawer.#ID=100002_200002
B: 彼(かれ)[01] は 引き出し を 開ける{開けた}
A: 引き出しの中に紙があります。	There is paper in the drawer.#ID=100003_200003
B: 引き出し の 中(なか) に 紙(かみ)~ が 有る{あります}
A: 引き出しに鍵をかけた。	I locked the drawer.#ID=100004_200004
B: 引き出し に 鍵 を 掛ける{かけた}
A: 髪を切りたい。	I want to cut my hair.#ID=100005_200005
B: 髪(かみ) を 切る{切り} たい
A: テレビを見ます。	I watch television.#ID=100006_200006
B: テレビ(#1000100) を 見る{見ます}
A: このカレーは辛い。	This curry is spicy.#ID=100007_200007
B: 此の{この} カレー は 辛い(からい)
```

**JMnedict** (`JMNEDICT_XML`): two entries in JMnedict's form, seq 5000010 (`<keb>田中</keb>`, `<reb>たなか</reb>`, `<name_type>&surname;</name_type>`, `<trans_det>Tanaka</trans_det>`) and 5000020 (`<keb>東京</keb>`, `<reb>とうきょう</reb>`, `&place;`, `Tokyo`), with `surname` and `place` declared as entities.

**Vault** (`makeDictVault(dir)`): one file `Lessons/2025/2025-07.md`:

```
---
month: 2025-07
---

## 2025-07-01

> [!example]+ Vocabulary
> -   引き出し（ひきだし）- drawer
> -   お引き出し（おひきだし）- withdrawal
> -   かみ - paper, hair
> -   紙（かみ）- paper
>     -   紙（かみ）を切（き）る - to cut paper
> -   髪（かみ）- hair
> -   辛い - tough
> -   勉強（べんきょう）する - to study
> -   テレビ - television
> -   たべもの - food
> -   上手（じょうず）- good at
> -   100％ - one hundred percent

> [!quote]+ Example Sentences
> -   髪（かみ）を切（き）りたい

> [!tip]+ Grammar & Patterns
> -   〜倍 - times
```

**Helpers** exported from `tests/dictFixture.ts`: `encodeEucJp(text: string): Buffer` (a test-only encoder: decode every two-byte sequence `A1–FE A1–FE` and every three-byte sequence `8F A1–FE A1–FE` with `new TextDecoder('euc-jp')`, keep a character→bytes map, pass ASCII through); `writeDictSources(dir: string, opts?: { names?: boolean }): void` (writes the gzipped source files under their real names plus `dates.json` holding `"kradfile.gz": "2026-11-20"`, `"radkfile.gz": "2026-11-20"`, `"examples.utf.gz": "2026-11-21"`); `makeFixtureReference(dir: string, opts?: { names?: boolean; allSentences?: boolean }): Promise<string>` (writes the sources into `dir/downloads`, builds `dir/reference.db` with every minimum set to 0, returns the path); `makeDictVault(dir: string): void`.

## Shared types

Task 1 creates `src/dict/types.ts` with these; later tasks import them.

```ts
export const REFERENCE_FORMAT = 1;
export const COMMON_TAGS = ['news1', 'ichi1', 'spec1', 'spec2', 'gai1'];
export const SEARCH_ONLY = ['sK', 'sk'];

export interface DictForm { text: string; info: string[]; pri: string[] }
export interface DictReading extends DictForm { restr: string[]; noKanji: boolean }
export interface DictGloss { text: string; type?: string }
export interface DictLoan { lang: string; text: string; type?: string; wasei?: boolean }
export interface DictSense {
  pos: string[]; stagk: string[]; stagr: string[]; gloss: DictGloss[];
  field: string[]; misc: string[]; dial: string[]; info: string[];
  xref: string[]; ant: string[]; lsource: DictLoan[];
}
export interface DictEntry { seq: number; kanji: DictForm[]; readings: DictReading[]; senses: DictSense[] }

export interface KanjiRecord {
  literal: string;
  codepoints: { type: string; value: string }[];
  radicals: { type: string; value: string }[];
  grade: number | null; strokes: number[]; freq: number | null; jlpt: number | null;
  variants: { type: string; value: string }[]; radNames: string[];
  dicRefs: { type: string; value: string; vol?: string; page?: string }[];
  queryCodes: { type: string; value: string; misclass?: string }[];
  groups: { readings: { type: string; value: string; onType?: string; status?: string }[]; meanings: { lang: string; value: string }[] }[];
  nanori: string[];
}

export interface ExamplePair { jaId: number; enId: number; ja: string; en: string }
export interface ExampleLink { headword: string; reading: string | null; seq: number | null; sense: number | null; form: string | null; checked: boolean }

/** What the API sends (spec §7.3, §7.5, §7.7). `web/src/types.ts` repeats these by hand in Task 10. */
export interface RefSense { pos: string[]; glosses: string[]; field: string[]; misc: string[]; dial: string[]; notes: string[] }
export interface RefForm { text: string; info: string[] }
export interface RefEntry {
  seq: number; common: boolean; senses: RefSense[];
  alsoWritten: RefForm[]; alsoRead: RefForm[];
  /** True when the word has no reading of its own among the entry's: the page labels the row "Reading". */
  readingsAreAll: boolean;
  /** Set only for an entry found through a shortened form. */
  spelling: { form: string; reading: string | null } | null;
  example: { ja: string; en: string } | null;
}
export interface RefCandidate { seq: number; headword: string; reading: string | null; common: boolean; pos: string[]; senses: string[][]; senseCount: number }
export interface RefKanji { literal: string; meanings: string[]; kun: string[]; on: string[]; strokes: number | null; grade: number | null; parts: string[] }
export type Outcome = 'none' | 'auto' | 'ambiguous' | 'chosen' | 'dismissed';
export interface WordReference { match: Outcome; dictionary: RefEntry | null; candidates: RefCandidate[]; kanji: RefKanji[] }
export interface ReferenceInfo { builtAt: string; dataDate: string; sources: { name: string; date: string | null; records: number }[]; names: boolean; allSentences: boolean }
```

---

### Task 1: Types, fixture and the JMdict reader

**Files:**
- Create: `src/dict/types.ts`, `src/dict/build/io.ts`, `src/dict/build/jmdict.ts`, `src/dict/build/sax.d.ts`, `tests/dictFixture.ts`
- Modify: `package.json`, `package-lock.json`
- Test: `src/dict/build/jmdict.test.ts`

**Interfaces:**
- Produces: everything in "Shared types".
- Produces, in `io.ts`: `gunzipText(file: string): AsyncIterable<string>` (a read stream piped through `zlib.createGunzip()` with `setEncoding('utf8')`); `gunzipBuffer(file: string): Buffer`; `decodeEucJp(buf: Uint8Array): string` (`new TextDecoder('euc-jp', { fatal: true })`).
- Produces, in `jmdict.ts`: `parseJmdict(source: AsyncIterable<string>, onEntry: (e: DictEntry) => void): Promise<{ created: string | null; tags: Map<string, string>; count: number }>`.
- Produces, in `tests/dictFixture.ts`: `JMDICT_XML` and `encodeEucJp` (the rest of the fixture arrives in Tasks 2 to 4 and 9).

- [ ] **Step 1: Add the dependency.** Run `npm install --save-dev sax@^1.6.0`. Write `src/dict/build/sax.d.ts` declaring module `sax` with only what is used: `parser(strict: boolean, opt?: { strictEntities?: boolean }): SAXParser`, and `SAXParser` with `ENTITIES: Record<string, string>`, `write(chunk: string): SAXParser`, `close(): SAXParser`, and the handlers `onopentag(tag: { name: string; attributes: Record<string, string> })`, `onclosetag(name: string)`, `ontext(text: string)`, `ondoctype(text: string)`, `oncomment(text: string)`, `onerror(err: Error)`. No `@types` package.
- [ ] **Step 2: Write `JMDICT_XML`** in `tests/dictFixture.ts` from the table in "Fixture data", in JMdict's element names (`entry`, `ent_seq`, `k_ele`/`keb`/`ke_inf`/`ke_pri`, `r_ele`/`reb`/`re_restr`/`re_inf`/`re_pri`, `sense`/`stagk`/`stagr`/`pos`/`xref`/`ant`/`field`/`misc`/`s_inf`/`lsource`/`dial`/`gloss`), tags written as entity references (`<pos>&n;</pos>`).
- [ ] **Step 3: Write the failing tests** in `src/dict/build/jmdict.test.ts`:

```ts
const one = async function* (s: string) { yield s; };
const run = async (src: AsyncIterable<string>) => { const entries: DictEntry[] = []; const r = await parseJmdict(src, (e) => entries.push(e)); return { r, by: (seq: number) => entries.find((e) => e.seq === seq)!, entries }; };
const { r, by, entries } = await run(one(JMDICT_XML));
expect(r.created).toBe('2026-12-01'); expect(r.count).toBe(17);
expect(r.tags.get('v1')).toBe('Ichidan verb'); expect(r.tags.size).toBe(15);
const e = by(1000010);
expect(e.kanji.map((k) => k.text)).toEqual(['引き出し', '引出し', '抽き出し', '抽斗', '引きだし']);
expect(e.kanji[0].pri).toEqual(['ichi1', 'news1']); expect(e.kanji[2].info).toEqual(['rK']); expect(e.kanji[4].info).toEqual(['sK']);
expect(e.readings[1]).toMatchObject({ text: 'ひきいだし', restr: ['抽斗'], noKanji: false });
expect(e.senses.map((s) => s.pos)).toEqual([['n'], ['n'], ['n']]); // the third has no <pos> and takes the one before it
expect(e.senses[2].gloss[0].text).toBe('variety of knowledge and experience useful for handling things impromptu');
expect(by(1000150).senses[0]).toMatchObject({ stagk: ['閉める'], pos: ['v1', 'vt'], ant: ['開ける'] });
expect(by(1000150).senses[1]).toMatchObject({ xref: ['結ぶ'], info: ['of a belt, tie, etc.'] });
expect(by(1000110).senses[0]).toMatchObject({ misc: ['uk'], field: ['food'], lsource: [{ lang: 'chi', text: '拉麺' }] });
expect(by(1000160).senses[2].gloss).toEqual([{ text: 'stage left', type: 'expl' }]);
expect(by(1000170)).toMatchObject({ kanji: [], senses: [{ pos: ['int'], dial: ['ksb'] }] });
expect(JSON.stringify(entries)).not.toMatch(/Ichidan|futsuumeishi|search-only|Kansai-ben/); // codes, never descriptions
```

Also: the same document fed in 7-character chunks gives entries deep-equal to the single-chunk run; a document cut off inside an `<entry>` rejects.

- [ ] **Step 4: Run** `npx vitest run src/dict/build/jmdict.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 5: Implement.** Use `sax.parser(true, { strictEntities: true })`. In `ondoctype`, for every `<!ENTITY name "description">` set `parser.ENTITIES[name] = name` and record the pair in `tags`: this is what makes `&v1;` arrive as the text `v1`. In `oncomment`, read `JMdict created: YYYY-MM-DD`. Text can arrive in pieces: accumulate until the closing tag. `onerror` rejects. A sense with no `<pos>` takes a copy of the previous sense's `pos`. `lsource` keeps `xml:lang` (default `eng`), `ls_type` and `ls_wasei === 'y'`; `gloss` keeps `g_type`. Nothing is fetched: sax has no external-entity support and none is added.
- [ ] **Step 6: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 7: Commit** `feat(dict): read JMdict entries with tags as codes`.

### Task 2: Kanji, parts and stand-ins

**Files:**
- Create: `src/dict/build/kanji.ts`, `src/dict/build/parts.ts`
- Modify: `tests/dictFixture.ts`
- Test: `src/dict/build/kanji.test.ts`, `src/dict/build/parts.test.ts`

**Interfaces:**
- Consumes: `KanjiRecord`, `decodeEucJp`, `encodeEucJp`.
- Produces: `parseKanjidic(source: AsyncIterable<string>, onKanji: (k: KanjiRecord) => void): Promise<{ created: string | null; count: number }>`.
- Produces, in `parts.ts`: `STAND_INS: Record<string, string>` (the 22 pairs of spec §6.4); `jis212(code: string): string | null`; `parseKrad(text: string): Map<string, string[]>`; `parseRadk(text: string): Map<string, { strokes: number; mark: string | null }>`; `combineParts(krad: Map<string, string[]>, radk: Map<string, { strokes: number; mark: string | null }>): { kanjiParts: Map<string, { written: string; display: string }[]>; parts: Map<string, { display: string; strokes: number }> }`.
- Produces, in the fixture: `KANJIDIC_XML`, `KRAD_TEXT`, `RADK_TEXT`.

- [ ] **Step 1: Write the failing tests.** `res` is what `parseKanjidic` resolves to over `KANJIDIC_XML`, and `k(ch)` the record it produced for a character.

```ts
// kanji.test.ts
expect(res).toEqual({ created: '2026-12-02', count: 6 });
expect(k('引')).toMatchObject({ grade: 2, strokes: [4] });
expect(k('引').groups[0].readings.filter((r) => r.type === 'ja_kun').map((r) => r.value)).toEqual(['ひ.く', 'ひ.ける']);
expect(k('引').groups[0].meanings).toEqual([{ lang: 'en', value: 'pull' }, { lang: 'en', value: 'tug' }, { lang: 'en', value: 'jerk' }, { lang: 'fr', value: 'tirer' }]);
expect(k('亘')).toMatchObject({ grade: 9, strokes: [6, 5] });
expect(k('休').queryCodes).toContainEqual({ type: 'skip', value: '1-2-4' });

// parts.test.ts
expect(decodeEucJp(Buffer.from('b5d9203a20b2bd20ccda', 'hex'))).toBe('休 : 化 木');
expect(decodeEucJp(encodeEucJp(KRAD_TEXT))).toBe(KRAD_TEXT);
expect(Object.keys(STAND_INS)).toHaveLength(22);
const coded = { 刈: '3331', 込: '6134', 忙: '3D38', 扎: '3F37', 汁: '4653', 犯: '4A6D', 杰: '4944', 礼: '504B', 疔: '4D46', 禹: '5072', 初: '5C33', 買: '5474', 滴: '3557' };
for (const [ch, code] of Object.entries(coded)) expect(jis212(code)).toBe(STAND_INS[ch]);
expect(jis212('js01')).toBeNull();
expect(STAND_INS).toMatchObject({ 化: '亻', 个: '𠆢', 并: '丷', 乞: '𠂉', 尚: '⺌', 艾: '艹', 邦: '阝', 阡: '阝', 老: '耂' });
const p = combineParts(parseKrad(KRAD_TEXT), parseRadk(RADK_TEXT));
expect(p.kanjiParts.get('休')).toEqual([{ written: '化', display: '亻' }, { written: '木', display: '木' }]);
expect(p.kanjiParts.get('限')).toEqual([{ written: '阡', display: '阝' }, { written: '艮', display: '艮' }, { written: '邦', display: '阝' }]);
expect(p.parts.get('化')).toEqual({ display: '亻', strokes: 2 });
expect(p.parts.get('滴')).toEqual({ display: '啇', strokes: 11 });
expect(() => combineParts(new Map(), parseRadk('$ 丸 3 js99\n丸\n'))).toThrow(/stand-in/);
```

- [ ] **Step 2: Run** both test files. Expected: FAIL.
- [ ] **Step 3: Implement.** `parseKanjidic` uses sax like Task 1 and keeps every field of a `<character>`: `cp_value`, `rad_value`, `grade`, every `stroke_count`, `variant`, `freq`, `rad_name`, `jlpt`, `dic_ref` (with `m_vol`, `m_page`), `q_code` (with `skip_misclass`), each `rmgroup`'s `reading` (with `on_type`, `r_status`) and `meaning` (`m_lang`, default `en`), and `nanori`. The date is the header's `date_of_creation`. `parseKrad` reads `kanji : part part …` lines and skips `#` lines. `parseRadk` reads only the `$ part strokes [mark]` lines. `combineParts` gives a part with a mark the display from `STAND_INS` and throws `unknown stand-in <character>` when the table lacks it; every other part displays as written. `jis212` turns four hex digits into the bytes `8F`, `hi | 0x80`, `lo | 0x80` and decodes them as EUC-JP.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(dict): read KANJIDIC2 and kanji parts with stand-ins replaced`.

### Task 3: Example sentences and the best three per word

**Files:**
- Create: `src/dict/build/examples.ts`
- Modify: `tests/dictFixture.ts` (`EXAMPLES_TEXT`)
- Test: `src/dict/build/examples.test.ts`

**Interfaces:**
- Consumes: `ExamplePair`, `ExampleLink`.
- Produces: `parseBToken(token: string): ExampleLink | null`; `parseExamples(text: string): { pair: ExamplePair; links: ExampleLink[] }[]`; `selectLinks(all: { pair: ExamplePair; links: ExampleLink[] }[], keepAll: boolean): { pairs: ExamplePair[]; links: (ExampleLink & { pair: number })[] }` where `pair` indexes the returned `pairs` and links with the same headword, reading and seq are in best-first order.

- [ ] **Step 1: Write the failing tests.**

```ts
expect(parseBToken('彼(かれ)[01]')).toEqual({ headword: '彼', reading: 'かれ', seq: null, sense: 1, form: null, checked: false });
expect(parseBToken('奇麗{きれいな}')).toMatchObject({ headword: '奇麗', form: 'きれいな', reading: null });
expect(parseBToken('テレビ(#1000100)')).toMatchObject({ headword: 'テレビ', reading: null, seq: 1000100 });
expect(parseBToken('紙(かみ)~')).toMatchObject({ headword: '紙', reading: 'かみ', checked: true });
expect(parseBToken('は|1')).toMatchObject({ headword: 'は' }); // a "|digit" suffix is ignored
expect(parseBToken('')).toBeNull();
const all = parseExamples(EXAMPLES_TEXT);
expect(all).toHaveLength(7);
expect(all[0].pair).toEqual({ jaId: 100001, enId: 200001, ja: 'きれいなタオルは引き出しにありますよ。', en: 'The clean towels are in the drawer.' });
const top = selectLinks(all, false);
const ids = (hw: string) => top.links.filter((l) => l.headword === hw && l.reading === null && l.seq === null).map((l) => top.pairs[l.pair].jaId);
expect(ids('引き出し')).toEqual([100001, 100002, 100004]); // checked first, then shorter, then earlier; 100003 is the fourth
expect(top.pairs).toHaveLength(7);
expect(selectLinks(all, true).links.filter((l) => l.headword === '引き出し')).toHaveLength(4);
// only pairs some kept link points to are stored
const five = [1, 2, 3, 4, 5].map((n) => ({ pair: { jaId: n, enId: n, ja: '猫'.repeat(n), en: 'cat' }, links: [{ headword: '猫', reading: null, seq: null, sense: null, form: null, checked: false }] }));
expect(selectLinks(five, false).pairs.map((p) => p.jaId)).toEqual([1, 2, 3]);
```

Also: a pair whose `A:` line has no `#ID=` is skipped; a `B:` line with no preceding `A:` line is skipped; Windows line endings parse the same.

- [ ] **Step 2: Run** the test file. Expected: FAIL.
- [ ] **Step 3: Implement.** A token is `headword(…)[nn]{form}~` with every part after the headword optional and in that order; the parenthesised part is a reading, or `#` and digits for an entry number. The grouping key for "best three" is headword, reading and seq together. Order within a key: checked before unchecked, then fewer characters in the Japanese sentence (count code points), then the earlier pair in the file.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(dict): read example sentences and keep the best three per word`.

### Task 4: The reference file and the build command

**Files:**
- Create: `src/dict/schema.ts`, `src/dict/build/names.ts`, `src/dict/build/build.ts`, `src/dict/build/cli.ts`
- Modify: `tests/dictFixture.ts`, `package.json` (script), `.gitignore`
- Test: `src/dict/build/build.test.ts`

**Interfaces:**
- Consumes: Tasks 1 to 3.
- Produces, in `schema.ts`: `createReferenceSchema(db: DatabaseSync, names: boolean): void` creating exactly:

```sql
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);           -- format, built_at, sources, names, all_sentences
CREATE TABLE tag (code TEXT PRIMARY KEY, description TEXT NOT NULL);
CREATE TABLE entry (seq INTEGER PRIMARY KEY, data TEXT NOT NULL);         -- JSON DictEntry
CREATE TABLE form (text TEXT NOT NULL, fold TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('k','r')));
CREATE INDEX form_text ON form(text);
CREATE INDEX form_fold ON form(fold);
CREATE TABLE kanji (literal TEXT PRIMARY KEY, data TEXT NOT NULL);        -- JSON KanjiRecord
CREATE TABLE kanji_part (kanji TEXT NOT NULL, pos INTEGER NOT NULL, written TEXT NOT NULL, display TEXT NOT NULL, PRIMARY KEY (kanji, pos));
CREATE TABLE part (written TEXT PRIMARY KEY, display TEXT NOT NULL, strokes INTEGER NOT NULL);
CREATE TABLE sentence (id INTEGER PRIMARY KEY, ja_id INTEGER NOT NULL, en_id INTEGER NOT NULL, ja TEXT NOT NULL, en TEXT NOT NULL);
CREATE TABLE sentence_link (headword TEXT NOT NULL, reading TEXT, seq INTEGER, sense INTEGER, form TEXT, checked INTEGER NOT NULL, sentence INTEGER NOT NULL);
CREATE INDEX sentence_link_headword ON sentence_link(headword);
-- only when names is true:
CREATE TABLE name (seq INTEGER PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE name_form (text TEXT NOT NULL, fold TEXT NOT NULL, seq INTEGER NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('k','r')));
CREATE INDEX name_form_text ON name_form(text);
```

  `fold` is `kataToHira(text)` from `src/lib/japanese.ts`. `sentence_link` rows are inserted in best-first order, so `ORDER BY rowid` is the stored order. `meta.sources` is a JSON array of `{ name, date, records }` with the names `JMdict`, `KANJIDIC2`, `KRADFILE`, `RADKFILE`, `Tanaka Corpus` and, with names, `JMnedict`.
- Produces, in `build.ts`: `SOURCE_FILES = { jmdict: 'JMdict_e.gz', kanjidic: 'kanjidic2.xml.gz', krad: 'kradfile.gz', radk: 'radkfile.gz', examples: 'examples.utf.gz', names: 'JMnedict.xml.gz' }`; `BASE_URL = 'https://www.edrdg.org/pub/Nihongo/'`; `MINIMUMS = { entries: 150_000, kanji: 10_000, kanjiWithParts: 5_000, pairs: 100_000 }`; `buildReference(opts: { downloadsDir: string; outFile: string; names?: boolean; allSentences?: boolean; minimums?: typeof MINIMUMS; now?: Date }): Promise<{ sources: { name: string; date: string | null; records: number }[]; bytes: number }>`; `download(downloadsDir: string, names: boolean, fetchFn?: typeof fetch): Promise<void>`.
- Produces, in `names.ts`: `parseJmnedict(source: AsyncIterable<string>, onName: (n: { seq: number; kanji: string[]; readings: string[]; translations: { types: string[]; text: string[] }[] }) => void): Promise<{ count: number }>`.
- Produces, in the fixture: `JMNEDICT_XML`, `writeDictSources`, `makeFixtureReference`.
- Produces: `npm run dict:build` = `NODE_OPTIONS=--no-warnings=ExperimentalWarning tsx src/dict/build/cli.ts`, with the switches `--names`, `--all-sentences`, `--offline`.

- [ ] **Step 1: Write the failing tests** in `build.test.ts`, each in its own temporary folder, opening the result with `new DatabaseSync(file, { readOnly: true })`:

```ts
const file = await makeFixtureReference(dir);
const n = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
expect(n('SELECT COUNT(*) AS n FROM entry')).toBe(17);
expect(JSON.parse((db.prepare('SELECT data FROM entry WHERE seq = 1000010').get() as { data: string }).data).kanji).toHaveLength(5);
expect(db.prepare("SELECT seq FROM form WHERE fold = 'らーめん' AND kind = 'r'").all()).toEqual([{ seq: 1000110 }]);
expect(db.prepare("SELECT seq FROM form WHERE text = '気づく' AND kind = 'k' ORDER BY seq").all()).toEqual([{ seq: 1000120 }, { seq: 1000130 }]);
expect(db.prepare("SELECT description FROM tag WHERE code = 'v1'").get()).toEqual({ description: 'Ichidan verb' });
expect(n('SELECT COUNT(*) AS n FROM kanji')).toBe(6);
expect(db.prepare("SELECT written, display FROM kanji_part WHERE kanji = '休' ORDER BY pos").all()).toEqual([{ written: '化', display: '亻' }, { written: '木', display: '木' }]);
expect(db.prepare("SELECT display, strokes FROM part WHERE written = '化'").get()).toEqual({ display: '亻', strokes: 2 });
expect(db.prepare("SELECT s.ja_id FROM sentence_link l JOIN sentence s ON s.id = l.sentence WHERE l.headword = '引き出し' ORDER BY l.rowid").all().map((r) => r.ja_id)).toEqual([100001, 100002, 100004]);
const meta = Object.fromEntries(db.prepare('SELECT key, value FROM meta').all().map((r) => [r.key, r.value]));
expect(meta).toMatchObject({ format: '1', names: '0', all_sentences: '0' });
expect(JSON.parse(meta.sources)).toEqual([
  { name: 'JMdict', date: '2026-12-01', records: 17 }, { name: 'KANJIDIC2', date: '2026-12-02', records: 6 },
  { name: 'KRADFILE', date: '2026-11-20', records: 6 }, { name: 'RADKFILE', date: '2026-11-20', records: 35 },
  { name: 'Tanaka Corpus', date: '2026-11-21', records: 7 }]);
expect(n("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'name'")).toBe(0);
```

Also:
  - `allSentences: true` stores 4 links for 引き出し and `all_sentences` `'1'`; `names: true` stores 2 `name` rows, a `name_form` row for `たなか`, `names` `'1'` and a sixth source `{ name: 'JMnedict', date: null, records: 2 }`.
  - With the real `MINIMUMS` the build rejects with a message matching `/too few/` that names what was short; a file already at `outFile` is byte-identical afterwards and no `reference.db.tmp` remains.
  - **Review Focus:** with `JMdict_e.gz` cut to its first half the build rejects, the earlier `outFile` is byte-identical and no `.tmp` remains.
  - `download` with a fake `fetchFn`: requests exactly the five URLs `BASE_URL + name` (six with names), each with the header `User-Agent: dictionary-build`; writes the bodies; writes `dates.json` mapping each file name to the `Last-Modified` header as `YYYY-MM-DD`; when one response is `503` it rejects naming that file, and an older copy of that file is still there unchanged.
- [ ] **Step 2: Run** the test file. Expected: FAIL.
- [ ] **Step 3: Implement `buildReference`.** Build into `outFile + '.tmp'` (deleting a stale one first), inside one transaction, then check the counts against `minimums`, close, and `fs.renameSync` over `outFile`. On any error close and delete the `.tmp` and rethrow. JMdict's and KANJIDIC2's dates come from the files themselves; the other three from `dates.json` in `downloadsDir` (`null` when it has none). `download` writes each body to `<name>.part` and renames it when complete.
- [ ] **Step 4: Implement the CLI.** `cli.ts` reads the three switches (any other argument prints a usage line and exits with status 2), downloads into `dict-data/downloads/` unless `--offline`, builds `dict-data/reference.db`, and prints one line per source (`JMdict  2026-12-30  219,590 records`) and the file's size in MB. On an error it prints the message and exits with status 1. Add the script to `package.json` and `dict-data/` to `.gitignore`.
- [ ] **Step 5: Run** `npm test` and `npm run typecheck`. Expected: all pass. Do not run `npm run dict:build` here; the real download is Task 14.
- [ ] **Step 6: Commit** `feat(dict): build the reference file from the EDRDG downloads`.

### Task 5: Config, opening the reference file, and the shell

**Files:**
- Create: `src/dict/reference.ts`
- Modify: `src/config.ts`, `src/server.ts`, `electron/main.ts`, `electron-builder.yml`
- Test: `src/config.test.ts`, `src/dict/reference.test.ts`

**Interfaces:**
- Consumes: `makeFixtureReference`, `REFERENCE_FORMAT`, `ReferenceInfo`, `DictEntry`, `KanjiRecord`.
- Produces, in `AppConfig`: `dictPath: string`, `dictFallbackPath: string | null`, `dictChoicesPath: string`; in `FileConfig`: `dictPath?: string`, `dictChoicesPath?: string`.
- Produces, in `reference.ts`:

```ts
export interface StoredLink { headword: string; reading: string | null; seq: number | null; checked: boolean; ja: string; en: string }
export class Reference {
  readonly file: string;
  readonly info: ReferenceInfo;
  seqsByText(text: string, kind: 'k' | 'r'): number[];   // exact text, ascending seq
  seqsByFoldedReading(fold: string): number[];           // readings whose fold equals `fold`, ascending seq
  entry(seq: number): DictEntry | null;
  kanji(literal: string): KanjiRecord | null;
  parts(literal: string): string[];                      // display parts in file order, repeats removed
  links(headword: string): StoredLink[];                 // stored (best-first) order
  close(): void;
}
export function openReference(primary: string, fallback: string | null, warn?: (message: string) => void): Reference | null;
```

- [ ] **Step 1: Write the failing tests.**

```ts
// config.test.ts
expect(loadConfig({})).toMatchObject({ dictPath: './dict-data/reference.db', dictFallbackPath: null, dictChoicesPath: 'data/dictionary-choices.json' });
const bundled = { DICT_FALLBACK_PATH: '/app/Resources/dict-data/reference.db' };
expect(loadConfig(bundled)).toMatchObject({ dictPath: bundled.DICT_FALLBACK_PATH, dictFallbackPath: bundled.DICT_FALLBACK_PATH });
expect(loadConfig(bundled, { dictPath: '/from/file.db' }).dictPath).toBe('/from/file.db');
expect(loadConfig({ ...bundled, DICT_PATH: '/from/env.db' }, { dictPath: '/from/file.db' }).dictPath).toBe('/from/env.db');
expect(loadConfig({ APP_DATA_DIR: '/tmp/appdata' }).dictChoicesPath).toBe(path.join('/tmp/appdata', 'dictionary-choices.json'));
expect(loadConfig({ APP_DATA_DIR: '/tmp/appdata' }, { dictChoicesPath: '/f.json' }).dictChoicesPath).toBe('/f.json');
expect(loadConfig({ DICT_CHOICES_PATH: '/e.json' }, { dictChoicesPath: '/f.json' }).dictChoicesPath).toBe('/e.json');

// reference.test.ts
const ref = openReference(good, null)!;
expect(ref.info).toMatchObject({ dataDate: '2026-12-01', names: false, allSentences: false });
expect(ref.seqsByText('辛い', 'k')).toEqual([1000060, 1000070]);
expect(ref.seqsByFoldedReading('らーめん')).toEqual([1000110]);
expect(ref.entry(1000020)!.kanji[0].text).toBe('紙'); expect(ref.entry(42)).toBeNull();
expect(ref.kanji('休')!.strokes).toEqual([6]); expect(ref.kanji('々')).toBeNull();
expect(ref.parts('休')).toEqual(['亻', '木']); expect(ref.parts('限')).toEqual(['阝', '艮']); expect(ref.parts('紙')).toEqual(['糸', '氏', '幺', '小']);
expect(ref.links('引き出し').map((l) => l.ja)).toEqual(['きれいなタオルは引き出しにありますよ。', '彼は引き出しを開けた。', '引き出しに鍵をかけた。']);
expect(ref.links('テレビ')[0]).toMatchObject({ seq: 1000100, reading: null });
```

Opening, each with a `warn` spy:
  - a usable `primary` is used and nothing is warned;
  - a missing `primary` with a usable `fallback` gives the fallback and one warning that contains the primary's path;
  - **Review Focus:** a zero-byte file, a file of 4,096 random bytes, and a reference whose `meta.format` was rewritten to `'2'` are each passed over with one warning naming the file, and none of them throws;
  - neither usable gives `null`; when `fallback` equals `primary` the file is tried and warned about once, not twice.
- [ ] **Step 2: Run** both test files. Expected: FAIL.
- [ ] **Step 3: Implement.** `dictPath` resolves as `env.DICT_PATH ?? file.dictPath ?? env.DICT_FALLBACK_PATH ?? './dict-data/reference.db'`; `dictFallbackPath` as `env.DICT_FALLBACK_PATH ?? null`; `dictChoicesPath` as `env.DICT_CHOICES_PATH ?? file.dictChoicesPath ?? (env.APP_DATA_DIR ? path.join(env.APP_DATA_DIR, 'dictionary-choices.json') : 'data/dictionary-choices.json')`. `Reference` opens with `new DatabaseSync(file, { readOnly: true })` and prepares its statements once. `info.dataDate` is the JMdict source's date, or the first ten characters of `built_at` when that is null.
- [ ] **Step 4: Wire the server and the shell.** In `src/server.ts`, after the grammar block: `const reference = openReference(config.dictPath, config.dictFallbackPath, (m) => console.warn('[server] ' + m))`, log `[server] dictionary data from <file> (<dataDate>)` or `[server] no dictionary data: word pages show notes only`, and pass `reference` to `createApp` (the option is added to `AppOptions` here as `reference?: Reference | null`; routes use it from Task 9). In `electron/main.ts` add `DICT_FALLBACK_PATH: path.join(ROOT, 'dict-data', 'reference.db')` to `serverEnv()`. In `electron-builder.yml` add under `extraResources`:

```yaml
  - from: dict-data
    to: dict-data
    filter:
      - reference.db
```

- [ ] **Step 5: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(dict): open the reference file with a bundled fallback`.

### Task 6: Finding the entry for a word

**Files:**
- Create: `src/dict/match.ts`
- Modify: `web/src/lib/content.ts` (export `POS_LABELS`)
- Test: `src/dict/match.test.ts`, `web/src/lib/content.test.ts`

**Interfaces:**
- Consumes: `Reference`, `DictEntry`, `Outcome`, `COMMON_TAGS`, `SEARCH_ONLY`; `kataToHira`, `hasKanji`, `stripReadings` from `src/lib/japanese.ts`.
- Produces:

```ts
export interface OwnWord { term: string; reading: string | null; gloss: string | null }
export interface Candidate { entry: DictEntry; form: string; kind: 'k' | 'r'; common: boolean }
export interface MatchResult {
  outcome: Outcome;
  entry: DictEntry | null;        // set for 'auto' and 'chosen'
  matched: Candidate | null;      // the candidate that became the entry
  candidates: Candidate[];        // the candidate set: common first, then ascending seq
  shortened: boolean;             // the set came from the する/します/な rules
  written: string;                // the word's written form, before any shortening
  form: string;                   // the form looked up (the stem when shortened)
  reading: string | null;         // the reading used for narrowing (the stem's when shortened)
}
export const OWN_POS_CODES: string[];
export function writtenForm(term: string): string;
export function meaningWords(text: string | null): Set<string>;
/** `choice`: undefined = nothing saved, null = "none of these", a number = a saved entry number. */
export function matchWord(ref: Reference, word: OwnWord, choice?: number | null): MatchResult;
```

- [ ] **Step 1: Write the failing tests** against `makeFixtureReference`. `m(term, reading, gloss, choice?)` calls `matchWord` and `seqs` maps `candidates` to their seq.

```ts
expect(writtenForm('上手（じょうず）')).toBe('上手');
expect(writtenForm('〜［お］上手（じょうず） ')).toBe('上手');
expect([...meaningWords('*n.* drawers and the closing of things')]).toEqual(['drawer', 'clos', 'thing']);
expect(meaningWords(null).size).toBe(0);

expect(m('引き出し', 'ひきだし', 'drawer')).toMatchObject({ outcome: 'auto', entry: { seq: 1000010 }, shortened: false });
expect(m('辛い', 'からい', 'x')).toMatchObject({ outcome: 'auto', entry: { seq: 1000060 } });       // the reading narrows two to one
expect(seqs(m('辛い', 'にがい', 'tough'))).toEqual([1000060, 1000070]);                              // a reading no candidate has keeps all
expect(m('辛い', null, 'spicy food')).toMatchObject({ outcome: 'auto', entry: { seq: 1000060 } });   // settled by meaning words
expect(m('辛い', null, 'tough')).toMatchObject({ outcome: 'ambiguous', entry: null });               // top score zero
expect(m('かみ', null, 'paper')).toMatchObject({ outcome: 'auto', entry: { seq: 1000020 } });
expect(seqs(m('かみ', null, 'paper, hair'))).toEqual([1000020, 1000030, 1000040, 1000050]);          // common first, then seq
expect(m('かみ', null, 'paper, hair').outcome).toBe('ambiguous');                                    // level, both common
expect(m('かみ', null, 'flavouring spirit')).toMatchObject({ outcome: 'auto', entry: { seq: 1000040 } }); // level; only 神 is common
expect(m('テレビ', null, 'television')).toMatchObject({ outcome: 'auto', entry: { seq: 1000100 }, matched: { kind: 'r' } });
expect(m('らーめん', null, 'ramen')).toMatchObject({ outcome: 'auto', entry: { seq: 1000110 } });   // katakana folded on both sides
expect(m('Ｔシャツ', null, 'shirt')).toMatchObject({ outcome: 'auto', entry: { seq: 1000140 }, matched: { kind: 'k' } });
expect(m('気づく', 'きづく', 'to notice')).toMatchObject({ outcome: 'auto', entry: { seq: 1000120 } }); // the search-only match is dropped
expect(seqs(m('気づく', 'きづく', 'to notice'))).toEqual([1000120]);
expect(m('引きだし', null, 'drawer')).toMatchObject({ outcome: 'auto', entry: { seq: 1000010 } });  // search-only is kept when it is the only match
expect(m('勉強する', 'べんきょうする', 'to study')).toMatchObject({ outcome: 'auto', entry: { seq: 1000080 }, shortened: true, form: '勉強', reading: 'べんきょう' });
expect(m('勉強します', null, 'to study')).toMatchObject({ outcome: 'auto', entry: { seq: 1000080 }, shortened: true });
expect(m('静かな', 'しずかな', 'quiet')).toMatchObject({ outcome: 'auto', entry: { seq: 1000090 }, shortened: true });
expect(m('紙な', null, 'x').outcome).toBe('none');             // 紙 is not tagged adj-na
expect(m('引き出しする', null, 'x').outcome).toBe('none');      // 引き出し is not tagged vs
expect(m('たべもの', null, 'food')).toMatchObject({ outcome: 'none', candidates: [] });

// the owner's choice
expect(m('かみ', null, 'paper, hair', 1000030)).toMatchObject({ outcome: 'chosen', entry: { seq: 1000030 } });
expect(m('かみ', null, 'paper', 1000030)).toMatchObject({ outcome: 'chosen', entry: { seq: 1000030 } }); // a choice beats the scoring
expect(m('かみ', null, 'paper, hair', null)).toMatchObject({ outcome: 'dismissed', entry: null });
expect(m('かみ', null, 'paper, hair', 1000010).outcome).toBe('ambiguous');   // not in the set: ignored
expect(m('引き出し', 'ひきだし', 'drawer', null).outcome).toBe('auto');       // fewer than two candidates: ignored
```

**Review Focus:** `m('〜', null, 'x')`, `m('［な］', null, 'x')` and `m('（かな）', null, 'x')` each give `outcome: 'none'` with `candidates: []`, and a `Reference` whose `seqsByText` is spied on is never asked for `''`.

In `web/src/lib/content.test.ts`: `expect([...OWN_POS_CODES].sort()).toEqual(Object.keys(POS_LABELS).sort())` (import `OWN_POS_CODES` from `../../../src/dict/match`), so the two lists cannot drift.

- [ ] **Step 2: Run** `npx vitest run src/dict/match.test.ts web/src/lib/content.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement**, following spec §7.2 line by line.
  - `writtenForm`: `stripReadings`, then remove `［…］` asides, then leading and trailing `〜`/`～`, then all whitespace.
  - `meaningWords`: drop whitespace-separated tokens that `cleanGloss` treats as part-of-speech codes (a token matching `/^\*?([^\s*]+)\.\*?$/` whose captured code is in `OWN_POS_CODES`); lower-case; take runs of `a–z` of three or more letters; drop the filler words `the and for with from that this something someone somebody one ones not you your are was has have its etc into out off about`; then remove the first of `ing`, `ed`, `es`, `s` that ends the word, when at least three letters remain. An entry's meaning words are the same function over all its glosses joined by spaces.
  - Candidates, kanji form (`hasKanji`): `seqsByText(form, 'k')`; with a reading, keep those having a reading equal to it after `kataToHira` on both sides, or all when none has it. Without kanji: `seqsByText(form, 'r')` together with `seqsByText(form, 'k')`; when both are empty, `seqsByFoldedReading(kataToHira(form))`. A candidate's `form` is the entry's form or reading that matched and `kind` says which; `common` is whether that form carries a tag in `COMMON_TAGS`. When some candidates matched through a form tagged `sK`/`sk` and others did not, drop the former.
  - Choosing: one candidate is the entry. Otherwise score = size of the intersection of meaning words; top score 0 means no winner; one candidate at the top wins; several at the top with exactly one of them common, that one wins; otherwise no winner.
  - Shortened forms, only when the first candidate set is empty: a form ending `する` or `します` loses it (the reading too, when it ends the same way) and keeps only entries with `vs` in some sense's `pos`; a form ending `な` likewise with `adj-na`. A form that would become empty is not tried.
  - The choice is consulted only when the final set has two or more members, before scoring.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(dict): find the dictionary entry for a vocabulary word`.

### Task 7: What an entry sends to the page

**Files:**
- Create: `src/dict/present.ts`
- Test: `src/dict/present.test.ts`

**Interfaces:**
- Consumes: `matchWord`, `MatchResult`, `OwnWord`, `Reference`, the `Ref*` types.
- Produces:

```ts
export function hasOwnExample(occurrences: { children?: unknown[] }[], mentions: { kind: string; parent_id: number | null }[]): boolean;
export function entryPayload(ref: Reference, m: MatchResult, withExample: boolean): RefEntry | null;   // null unless m.entry is set
export function candidatePayload(m: MatchResult): RefCandidate[];   // [] unless the outcome is ambiguous, chosen or dismissed
export function kanjiPayload(ref: Reference, written: string): RefKanji[];
export function wordReference(ref: Reference, word: OwnWord, choice: number | null | undefined, ownExample: boolean): WordReference;
```

- [ ] **Step 1: Write the failing tests.** `p(term, reading, gloss, withExample = true)` is `entryPayload(ref, matchWord(ref, { term, reading, gloss }), withExample)`.

```ts
const d = p('引き出し', 'ひきだし', 'drawer')!;
expect(d).toMatchObject({ seq: 1000010, common: true, readingsAreAll: false, spelling: null });
expect(d.senses).toHaveLength(3);
expect(d.senses[0]).toEqual({ pos: ['n'], glosses: ['drawer'], field: [], misc: [], dial: [], notes: [] });
expect(d.alsoWritten).toEqual([{ text: '引出し', info: [] }, { text: '抽き出し', info: ['rK'] }, { text: '抽斗', info: ['rK'] }]); // no search-only form, not the word's own
expect(d.alsoRead).toEqual([]);                                        // ひきいだし does not apply to 引き出し
expect(d.example).toEqual({ ja: 'きれいなタオルは引き出しにありますよ。', en: 'The clean towels are in the drawer.' });
expect(p('引き出し', 'ひきだし', 'drawer', false)!.example).toBeNull();
expect(p('引出し', 'ひきだし', 'drawer')).toMatchObject({ common: false, example: { ja: 'きれいなタオルは引き出しにありますよ。' } }); // its own form has no priority tag; the example comes from another written form
expect(p('抽斗', null, 'drawer')).toMatchObject({ readingsAreAll: true, alsoRead: [{ text: 'ひきだし', info: [] }, { text: 'ひきいだし', info: [] }] });
expect(p('抽斗', 'ひきいだし', 'drawer')!.alsoWritten).toEqual([]);     // no other form takes that reading
expect(p('閉める', 'しめる', 'to close')!.senses.map((s) => s.glosses)).toEqual([['to close', 'to shut']]); // the sense kept for 締める is left out
expect(p('締める', 'しめる', 'to tie')!.senses[0]).toMatchObject({ glosses: ['to tie', 'to fasten'], notes: ['of a belt, tie, etc.'] });
expect(p('上手', 'じょうず', 'good at')).toMatchObject({ senses: [{ glosses: ['skillful', 'good (at)'] }], alsoRead: [{ text: 'うわて' }, { text: 'かみて' }] });
expect(p('上手', null, 'good at')!.senses).toHaveLength(3);
expect(p('かみ', null, 'paper')).toMatchObject({ seq: 1000020, alsoWritten: [{ text: '紙', info: [] }], alsoRead: [], readingsAreAll: false });
expect(p('かみ', null, 'paper')!.example).toMatchObject({ ja: '引き出しの中に紙があります。' });   // found under the entry's written form 紙
expect(p('ラーメン', null, 'ramen')!.senses[0]).toMatchObject({ misc: ['uk'], field: ['food'] });
expect(p('勉強する', 'べんきょうする', 'to study')).toMatchObject({ seq: 1000080, spelling: { form: '勉強', reading: 'べんきょう' } });
expect(p('テレビ', null, 'television')!.example).toEqual({ ja: 'テレビを見ます。', en: 'I watch television.' }); // an entry-number link, entry without kanji
expect(p('辛い', 'からい', 'spicy')!.example).toMatchObject({ ja: 'このカレーは辛い。' });
expect(p('辛い', 'つらい', 'painful')!.example).toBeNull();            // the only link names the reading からい
expect(p('たべもの', null, 'food')).toBeNull();

const c = candidatePayload(matchWord(ref, { term: 'かみ', reading: null, gloss: 'paper, hair' }));
expect(c.map((x) => x.seq)).toEqual([1000020, 1000030, 1000040, 1000050]);
expect(c[0]).toEqual({ seq: 1000020, headword: '紙', reading: 'かみ', common: true, pos: ['n'], senses: [['paper']], senseCount: 1 });
expect(c[3]).toMatchObject({ headword: '加味', common: false, pos: ['n', 'vs', 'vt'] });
expect(candidatePayload(matchWord(ref, { term: '辛い', reading: null, gloss: 'tough' })).map((x) => [x.headword, x.reading])).toEqual([['辛い', 'からい'], ['辛い', 'つらい']]);
expect(candidatePayload(matchWord(ref, { term: '引き出し', reading: 'ひきだし', gloss: 'drawer' }))).toEqual([]);

expect(kanjiPayload(ref, '引き出し')).toEqual([
  { literal: '引', meanings: ['pull', 'tug', 'jerk'], kun: ['ひ.く', 'ひ.ける'], on: ['イン'], strokes: 4, grade: 2, parts: ['｜', '弓'] },
  { literal: '出', meanings: ['exit', 'leave'], kun: ['で.る', '-で', 'だ.す', '-だ.す', 'い.でる', 'い.だす'], on: ['シュツ', 'スイ'], strokes: 5, grade: 1, parts: ['｜', '山', '凵'] }]);
expect(kanjiPayload(ref, '辛い')[0].parts).toEqual(['立', '十']);       // a part equal to the kanji is left out
expect(kanjiPayload(ref, '亘々亘')).toMatchObject([{ literal: '亘', strokes: 6, grade: 9, parts: [] }]); // distinct, 々 skipped, first stroke count
expect(kanjiPayload(ref, 'かみ')).toEqual([]);

expect(hasOwnExample([{ children: [{}] }], [])).toBe(true);
expect(hasOwnExample([{ children: [] }], [{ kind: 'sentence', parent_id: null }])).toBe(true);
expect(hasOwnExample([{ children: [] }], [{ kind: 'vocab', parent_id: 7 }])).toBe(true);
expect(hasOwnExample([{ children: [] }], [{ kind: 'vocab', parent_id: null }, { kind: 'grammar', parent_id: null }])).toBe(false);

expect(wordReference(ref, { term: 'かみ', reading: null, gloss: 'paper, hair' }, undefined, false)).toMatchObject({ match: 'ambiguous', dictionary: null, kanji: [] });
expect(wordReference(ref, { term: '紙', reading: 'かみ', gloss: 'paper' }, undefined, true)).toMatchObject({ match: 'auto', dictionary: { seq: 1000020, example: null }, candidates: [], kanji: [{ literal: '紙' }] });
```

- [ ] **Step 2: Run** the test file. Expected: FAIL.
- [ ] **Step 3: Implement** by spec §7.3 to §7.5 and the candidates paragraph of §7.7. Points the tests rely on:
  - The word's own form is `m.form`; its own reading is `m.reading`, or `m.form` itself when the match was through a reading. A reading "applies to" a written form when its `restr` is empty or contains that form.
  - Senses: leave out a sense whose `stagk` is non-empty and lacks the own form (only for a match through a written form), or whose `stagr` is non-empty and lacks the own reading (only when the own reading is one of the entry's). `notes` is the sense's `info`; `glosses` the gloss texts.
  - `alsoWritten`: forms without `sK`, minus the own form, minus forms the own reading does not apply to (when the own reading is one of the entry's). `alsoRead`: readings without `sk`, minus the own reading, minus readings that do not apply to the own written form. `readingsAreAll` is true when the match was through a written form and the own reading is null or not among the entry's readings.
  - `spelling` only when `m.shortened`: `m.form`, and the entry's reading equal to `m.reading` or else its first reading that applies.
  - Example, in order: (1) `ref.links(own form)` when the match was through a written form; (2) `ref.links` of each other written form without `sK`, in entry order; (3) `ref.links` of each reading, only when no written form of the entry satisfies `hasKanji`. A link with a `reading` is used only when the entry has that reading; a link with a `seq` only when it equals the entry's. The first usable link wins.
  - Candidate `headword`: the entry's first written form without `sK`, or its first reading when it has no written form. `reading`: `null` when the headword is a reading; otherwise the own reading when the entry has it, else the entry's first reading that applies to the headword. `pos`, `senses` (gloss texts of the first three) and `senseCount` come from the senses the rules above would send for that candidate.
  - Kanji: the distinct characters of `written` that `ref.kanji` knows, in order. `meanings` are those with `lang === 'en'`; `kun`/`on` the `ja_kun`/`ja_on` readings of all groups; `strokes` the first count; `parts` are `ref.parts(literal)` without the literal itself.
  - `wordReference` uses `m.written` for the kanji (so 勉強する lists 勉 and 強 when they are known) and passes `withExample = !ownExample`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(dict): shape entries, candidates and kanji for the word page`.

### Task 8: The owner's choices file

**Files:**
- Create: `src/dict/choices.ts`
- Test: `src/dict/choices.test.ts`

**Interfaces:**
- Produces:

```ts
export class ChoiceStore {
  constructor(file: string, warn?: (message: string) => void);
  /** False when the file exists but could not be read as version 1. */
  readonly writable: boolean;
  /** Starts at 0; rises by one with every successful `set`. */
  readonly version: number;
  /** undefined = nothing saved, null = "none of these", a number = an entry number. */
  get(normTerm: string): number | null | undefined;
  /** Throws when not writable or when the file cannot be written; the store's memory then stays as it was. */
  set(normTerm: string, entry: number | null): void;
}
```

- [ ] **Step 1: Write the failing tests**, each in a temporary folder:
  - A missing file: `writable` true, `get('かみ')` undefined, nothing warned, and no file is created by reading.
  - `set('かみ', 1000030)` then `set('辛い', null)`: the file's text parses to `{ version: 1, choices: { かみ: 1000030, 辛い: null } }`; a new `ChoiceStore` on the same file returns `1000030` and `null`; `version` is 2; the folder holds no other file (no leftover temporary file).
  - A file holding a key for a word the app does not know (`{ version: 1, choices: { 'gone word': 5 } }`) still holds it after an unrelated `set`.
  - The file's folder does not exist yet: `set` creates it.
  - **Review Focus:** for each of `{not json`, `[]`, `{"choices":{}}` (no version), `{"version":2,"choices":{}}`, `{"version":1,"choices":[]}`, `{"version":1,"choices":{"かみ":"1000030"}}` and `{"version":1,"choices":{"かみ":-1}}`: one warning naming the file, `writable` false, `get('かみ')` undefined, `set` throws, and the file's bytes are unchanged afterwards.
  - A write that fails (make the folder read-only with `fs.chmodSync(dir, 0o500)`, restore it in `finally`): `set` throws, `get` still returns the earlier value and `version` did not rise.
- [ ] **Step 2: Run** the test file. Expected: FAIL.
- [ ] **Step 3: Implement.** Read once in the constructor. Valid means: a plain object, `version === 1`, `choices` a plain object, every value `null` or a positive safe integer. `set` builds the next map, writes `JSON.stringify({ version: 1, choices }, null, 2)` to a temporary file in the same folder (`<name>.<pid>.tmp`), renames it over the real file, and only then replaces the map in memory and raises `version`. On failure it removes the temporary file and rethrows.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(dict): keep the owner's entry choices in their own file`.

### Task 9: The API

**Files:**
- Create: `src/dict/review.ts`
- Modify: `src/app.ts`, `src/server.ts`, `tests/dictFixture.ts` (`makeDictVault`)
- Test: `src/dict/api.test.ts`

**Interfaces:**
- Consumes: `Reference`, `ChoiceStore`, `matchWord`, `wordReference`, `hasOwnExample`.
- Produces, in `AppOptions` (beside `reference` from Task 5): `choices?: ChoiceStore | null`, `host?: string` (the configured bind address; default `'127.0.0.1'`).
- Produces, in `review.ts`: `class ReviewIndex { constructor(db: DatabaseSync, ref: Reference, choices: ChoiceStore | null); terms(): string[] }`, the `norm_term`s of vocabulary words whose outcome is `ambiguous`, in the `recent` order of `WORD_SORTS`.
- Produces, HTTP: `reference` on `GET /api/word/:normTerm` and on `GET /api/status`; `PUT /api/word/:normTerm/dictionary-choice`; `GET /api/dictionary-review?page=N`.

- [ ] **Step 1: Add `makeDictVault`** to the fixture (the file in "Fixture data").
- [ ] **Step 2: Write the failing tests** in `src/dict/api.test.ts`. Set-up: a temporary vault from `makeDictVault`, `openDb(':memory:')`, `indexVault`, a fixture reference, a `ChoiceStore` on a temporary file, `createApp(db, { reference, choices })`. `get(term)` fetches `/api/word/` + `encodeURIComponent(normalizeTerm(term))` and returns the JSON's `reference` (the key is the `norm_term`, so テレビ is asked for as てれび); `put(term, body, headers?)` sends `PUT …/dictionary-choice` for the same key with `Content-Type: application/json`. The block below runs top to bottom on one app; each bullet under "Also" starts from a fresh index, app and choices file.

```ts
expect(await get('引き出し')).toMatchObject({ match: 'auto', candidates: [], dictionary: { seq: 1000010, common: true, example: { ja: 'きれいなタオルは引き出しにありますよ。' } } });
expect((await get('引き出し')).kanji.map((k) => k.literal)).toEqual(['引', '出']);   // its only mention is the vocabulary line お引き出し, so the example is sent
expect((await get('紙')).dictionary.example).toBeNull();      // a line is nested under it
expect((await get('髪')).dictionary.example).toBeNull();      // a sentence mentions it
expect((await get('テレビ')).dictionary.example).toMatchObject({ ja: 'テレビを見ます。' });
expect(await get('かみ')).toMatchObject({ match: 'ambiguous', dictionary: null, kanji: [] });
expect((await get('かみ')).candidates.map((c) => c.seq)).toEqual([1000020, 1000030, 1000040, 1000050]);
expect(await get('辛い')).toMatchObject({ match: 'ambiguous' });
expect(await get('勉強する')).toMatchObject({ match: 'auto', dictionary: { seq: 1000080, spelling: { form: '勉強', reading: 'べんきょう' } } });
expect(await get('たべもの')).toEqual({ match: 'none', dictionary: null, candidates: [], kanji: [] });
expect(await get('倍')).toBeNull();                            // a grammar word
expect((await (await createApp(db).request('/api/word/' + encodeURIComponent('引き出し'))).json()).reference).toBeNull(); // no reference file
const status = await (await app.request('/api/status')).json();
expect(status.reference).toMatchObject({ dataDate: '2026-12-01', names: false, allSentences: false });
expect(status.reference.sources[0]).toEqual({ name: 'JMdict', date: '2026-12-01', records: 17 });
expect((await (await createApp(db).request('/api/status')).json()).reference).toBeNull();

// the review list
const review = async (q = '') => (await app.request('/api/dictionary-review' + q)).json();
expect(await review()).toMatchObject({ total: 2, page: 0 });
expect((await review()).results.map((r) => r.normTerm)).toEqual(['かみ', '辛い']);
expect((await review()).results[0]).toMatchObject({ term: 'かみ', gloss: 'paper, hair', kind: 'vocab', occurrenceCount: 1 });
expect(await review('?page=1')).toMatchObject({ total: 2, page: 1, results: [] });
expect(await (await createApp(db).request('/api/dictionary-review')).json()).toEqual({ total: 0, page: 0, results: [] });

// saving
const ok = await put('かみ', { entry: 1000030 });
expect(ok.status).toBe(200);
expect(await ok.json()).toMatchObject({ match: 'chosen', dictionary: { seq: 1000030 } });
expect(choices.get('かみ')).toBe(1000030);
expect((await get('かみ')).candidates).toHaveLength(4);        // still listed, so the choice can be changed
expect((await review()).results.map((r) => r.normTerm)).toEqual(['辛い']);
expect(await (await put('かみ', { entry: null })).json()).toMatchObject({ match: 'dismissed', dictionary: null });
expect((await review()).total).toBe(1);

// refusals
expect((await put('辛い', { entry: 1000060 }, { Origin: 'https://evil.example' })).status).toBe(403);
expect((await put('辛い', { entry: 1000060 }, { Host: 'evil.example:3456', Origin: 'http://evil.example:3456' })).status).toBe(403);
expect((await put('辛い', { entry: 1000060 }, { Host: 'localhost:5173', Origin: 'http://localhost:5173' })).status).toBe(200);
expect((await put('ない言葉', { entry: 1 })).status).toBe(404);
expect((await put('倍', { entry: 1 })).status).toBe(404);
expect((await put('引き出し', { entry: 1000010 })).status).toBe(409);   // one candidate
expect((await put('かみ', { entry: 1000010 })).status).toBe(400);       // not a candidate
for (const bad of ['{}', '{"entry":"1000020"}', '{"entry":1000020,"x":1}', '{"entry":1.5}', 'nonsense', '[]'])
  expect((await app.request('/api/word/' + encodeURIComponent('かみ') + '/dictionary-choice', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: bad })).status).toBe(400);
```

Also:
  - An app made without `reference` answers the `PUT` with `409`; an app whose `ChoiceStore` is not writable answers a well-formed `PUT` with `500` and its file is unchanged.
  - With `createApp(db, { reference, choices, host: '100.64.0.5' })`, a `PUT` with `Host: 100.64.0.5:3456` and a matching `Origin` is `200`; with `Host: 192.168.1.20:3456` it is `403`.
  - A word arriving and leaving: rewrite the vault file so `辛い - tough` reads `辛い - spicy`, call `reindexFile(db, vault, 'Lessons/2025/2025-07.md')`, and the review total drops by one with no other call; rewrite it back, re-index, and it returns.
  - A choice sleeping and waking: with `辛い` chosen as 1000060, rewrite its line to `辛い（つらい）- tough` and re-index: `get('辛い')` is `auto` with seq 1000070 (one candidate, the choice ignored); restore the line and re-index: `chosen` with 1000060 again.
  - **Review Focus:** `get('100%')` is `{ match: 'none', … }` with status 200, and `put('100%', { entry: 1 })` is `409`.
  - Every assertion in the existing `src/app.test.ts` still passes unchanged.
- [ ] **Step 3: Run** `npx vitest run src/dict/api.test.ts`. Expected: FAIL.
- [ ] **Step 4: Implement.**
  - `GET /api/word/:normTerm`: after the existing queries, `reference` is `null` unless `opts.reference` is set and the `words` row exists with `kind === 'vocab'`; otherwise `wordReference(ref, { term, reading, gloss }, choices?.get(normTerm), hasOwnExample(occurrences, mentions))`. The response's other fields are unchanged.
  - `GET /api/status`: add `reference: opts.reference?.info ?? null`.
  - `ReviewIndex.terms()`: one pass over `SELECT norm_term, term, reading, gloss FROM words WHERE kind = 'vocab' ORDER BY <WORD_SORTS.recent>`, keeping the terms whose `matchWord(...).outcome` is `ambiguous`. Keep the result together with a stamp made of `SELECT total_changes() AS n` on `db` and `choices.version`; recompute only when the stamp differs. (Every index write goes through this same connection, so the stamp moves whenever the watcher re-indexes, without touching `src/watcher.ts`.) Nothing is computed until the first call.
  - `GET /api/dictionary-review`: page clamp as in `/api/browse`; without a reference `{ total: 0, page: 0, results: [] }`; otherwise slice `terms()` by `PAGE_SIZE` and map each `words` row through the existing `wordToResult`.
  - `PUT /api/word/:normTerm/dictionary-choice`, checks in this order, each ending the request: (1) host and origin: take `Host` from the header, or from the request URL when the header is absent; its machine name, lower-cased and without the port, must be `localhost`, `127.0.0.1`, `[::1]` or `opts.host`, else `403`; when an `Origin` header is present, `new URL(origin).host` must equal that `Host` value, else `403`; (2) no `words` row of kind `vocab`: `404`; (3) no reference, or a candidate set of fewer than two: `409`; (4) the body is not valid JSON, is not an object with exactly the one key `entry`, or `entry` is neither `null` nor the seq of one of the candidates: `400`; (5) `choices` missing, not writable, or `set` throws: `500`. On success answer the word's new `reference` value, computed exactly as the `GET` computes it.
  - `src/server.ts`: `const choices = new ChoiceStore(config.dictChoicesPath, (m) => console.warn('[server] ' + m))`, made only when a reference is open; pass `reference`, `choices` and `host: config.host`.
- [ ] **Step 5: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 6: Commit** `feat(dict): serve dictionary details, the review list and saved choices`.

### Task 10: Labels and formatting (UI library)

**Files:**
- Create: `web/src/lib/dictLabels.ts`
- Modify: `web/src/types.ts`
- Test: `web/src/lib/dictLabels.test.ts`

**Interfaces:**
- Produces, in `web/src/types.ts`: `RefSense`, `RefForm`, `RefEntry`, `RefCandidate`, `RefKanji`, `Outcome`, `WordReference`, `ReferenceInfo`, copied from "Shared types"; `WordResponse.reference?: WordReference | null`; `Status.reference?: ReferenceInfo | null`.
- Produces, in `dictLabels.ts`: `posLabels(codes: string[]): string[]`; `senseTags(s: RefSense): string[]` (field, then misc, then dialect labels); `formLabel(info: string[]): string | null`; `kunParts(reading: string): { stem: string; okurigana: string }`; `gradeLabel(grade: number | null): string | null`; `isStale(dataDate: string, today: Date): boolean`; `ROMAJI_DENY: string[]`; `ALL_LABELS: string[]` (every label the module can produce, for the test).

- [ ] **Step 1: Write the failing tests.**

```ts
expect(posLabels(['n'])).toEqual(['noun']);
expect(posLabels(['n', 'vs', 'vt'])).toEqual(['noun', 'する-verb', 'transitive 他動詞']);
expect(posLabels(['v1', 'vt'])).toEqual(['ru-verb', 'transitive 他動詞']);
expect(posLabels(['v5k', 'vi'])).toEqual(['u-verb', 'intransitive 自動詞']);
expect(posLabels(['v5k-s'])).toEqual(['u-verb']); expect(posLabels(['vk'])).toEqual(['irregular verb']);
expect(posLabels(['vs-i'])).toEqual(['irregular verb']); expect(posLabels(['vs-s'])).toEqual(['irregular verb']);
expect(posLabels(['adj-i'])).toEqual(['い-adjective']); expect(posLabels(['adj-na', 'n'])).toEqual(['な-adjective', 'noun']);
expect(posLabels(['adj-no'])).toEqual(['の-adjective']); expect(posLabels(['aux'])).toEqual(['auxiliary']); expect(posLabels(['cop'])).toEqual(['copula']);
expect(posLabels(['n', 'n-suf', 'suf'])).toEqual(['noun', 'suffix']);          // repeats removed
expect(posLabels(['v2a-s', 'v4k', 'unc', 'brand-new-code'])).toEqual([]);       // archaic and unknown codes show nothing
expect(senseTags({ pos: [], glosses: [], notes: [], field: ['food'], misc: ['uk', 'abbr'], dial: ['ksb'] })).toEqual(['food', 'usually written in kana', 'abbreviation', 'Kansai dialect']);
expect(senseTags({ pos: [], glosses: [], notes: [], field: ['hanaf', 'zzz'], misc: ['surname'], dial: [] })).toEqual([]);
expect(formLabel(['rK'])).toBe('rare'); expect(formLabel(['ok'])).toBe('old'); expect(formLabel(['io'])).toBe('irregular');
expect(formLabel([])).toBeNull(); expect(formLabel(['ateji'])).toBeNull();
expect(kunParts('ひ.く')).toEqual({ stem: 'ひ', okurigana: 'く' }); expect(kunParts('かみ')).toEqual({ stem: 'かみ', okurigana: '' });
expect(kunParts('-だ.す')).toEqual({ stem: '〜だ', okurigana: 'す' }); expect(kunParts('で-')).toEqual({ stem: 'で〜', okurigana: '' });
expect([1, 6, 8, 9, 10, 7, null].map(gradeLabel)).toEqual(['taught in grade 1', 'taught in grade 6', 'taught in secondary school', 'used in names', 'used in names', null, null]);
expect(isStale('2026-12-01', new Date('2027-01-01T12:00:00'))).toBe(false);     // 31 days
expect(isStale('2026-12-01', new Date('2027-01-02T12:00:00'))).toBe(true);      // 32 days
for (const label of ALL_LABELS) for (const bad of ROMAJI_DENY) expect(label.toLowerCase()).not.toContain(bad);
expect(ROMAJI_DENY).toEqual(['godan', 'ichidan', 'nidan', 'yodan', 'futsuumeishi', 'keiyoushi', 'keiyodoshi', 'fukushi', 'rentaishi', 'kandoushi', 'jisho', 'ateji', 'gikun', 'jukujikun', 'yojijukugo', '-ben']);
```

- [ ] **Step 2: Run** the test file. Expected: FAIL.
- [ ] **Step 3: Implement** with exactly these tables; a code that is not in a table has no label.
  - **Word types:** `n` noun · `n-pr` proper noun · `n-adv` adverbial noun · `n-t` time noun · `n-pref`, `pref` prefix · `n-suf`, `suf` suffix · `pn` pronoun · `num` number · `ctr` counter · `prt` particle · `conj` conjunction · `int` interjection · `exp` expression · `adv` adverb · `adv-to` と-adverb · `adj-i`, `adj-ix` い-adjective · `adj-na` な-adjective · `adj-no` の-adjective · `adj-pn` pre-noun adjective · `adj-t` たる-adjective · `adj-f` used before a noun · `aux` auxiliary · `aux-v` auxiliary verb · `aux-adj` auxiliary adjective · `cop` copula · `v1`, `v1-s`, `vz` ru-verb · every code starting `v5` u-verb · `vk`, `vs-i`, `vs-s` irregular verb · `vs` する-verb · `vt` transitive 他動詞 · `vi` intransitive 自動詞.
  - **Miscellaneous:** `uk` usually written in kana · `abbr` abbreviation · `arch` archaic · `chn` children's language · `col` colloquial · `dated` dated · `derog` derogatory · `euph` euphemism · `fam` familiar · `fem` feminine · `form` formal · `hist` historical · `hon` honorific · `hum` humble · `id` idiom · `joc` humorous · `m-sl` manga slang · `male` masculine · `net-sl` internet slang · `obs` obsolete · `on-mim` sound or mimetic word · `poet` poetic · `pol` polite · `proverb` proverb · `quote` quotation · `rare` rare · `sens` sensitive · `sl` slang · `vulg` vulgar · `X` rude · `yoji` four-character idiom.
  - **Dialects:** `bra` Brazilian Japanese · `hob` Hokkaido dialect · `ksb` Kansai dialect · `ktb` Kanto dialect · `kyb` Kyoto dialect · `kyu` Kyushu dialect · `nab` Nagano dialect · `osb` Osaka dialect · `rkb` Ryukyu dialect · `thb` Tohoku dialect · `tsb` Tosa dialect · `tsug` Tsugaru dialect.
  - **Fields** (`hanaf` deliberately has none):

```
agric=agriculture anat=anatomy archeol=archeology archit=architecture art=art astron=astronomy audvid=audiovisual aviat=aviation
baseb=baseball biochem=biochemistry biol=biology bot=botany boxing=boxing Buddh=Buddhism bus=business cards=card games chem=chemistry
chmyth=Chinese mythology Christn=Christianity civeng=civil engineering cloth=clothing comp=computing cryst=crystallography dent=dentistry
ecol=ecology econ=economics elec=electrical engineering electr=electronics embryo=embryology engr=engineering ent=entomology
figskt=figure skating film=film finc=finance fish=fishing food=food gardn=gardening genet=genetics geogr=geography geol=geology
geom=geometry go=go (game) golf=golf gramm=grammar grmyth=Greek mythology horse=horse racing internet=Internet jpmyth=Japanese mythology
kabuki=kabuki law=law ling=linguistics logic=logic MA=martial arts mahj=mahjong manga=manga math=mathematics mech=mechanical engineering
med=medicine met=meteorology mil=military min=mineralogy mining=mining motor=motorsport music=music noh=noh ornith=ornithology
paleo=paleontology pathol=pathology pharm=pharmacology phil=philosophy photo=photography physics=physics physiol=physiology
politics=politics print=printing prowres=professional wrestling psy=psychiatry psyanal=psychoanalysis psych=psychology rail=railway
rommyth=Roman mythology Shinto=Shinto shogi=shogi ski=skiing sports=sports stat=statistics stockm=stock market sumo=sumo surg=surgery
telec=telecommunications tradem=trademark tv=television vet=veterinary vidg=video games zool=zoology
```

  - **Forms:** `rK`, `rk` rare · `oK`, `ok` old · `iK`, `ik`, `io` irregular. `formLabel` returns the first that applies.
  - `kunParts`: the part after the first `.` is okurigana; a leading or trailing `-` becomes `〜` on the stem.
  - `isStale`: more than 31 whole days between `dataDate` (local midnight) and `today`.
- [ ] **Step 4: Run** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(ui): plain labels for dictionary tags, with no romaji`.

### Task 11: Dictionary and Kanji sections

**Files:**
- Create: `web/src/ui/DictionarySection.tsx`, `web/src/ui/KanjiSection.tsx`, `tests/makeDictSandbox.ts`
- Modify: `web/src/ui/WordDetail.tsx`, `web/src/ui/ui.css`

**Interfaces:**
- Consumes: `WordReference`, `RefEntry`, `RefKanji`, `posLabels`, `senseTags`, `formLabel`, `kunParts`, `gradeLabel`; the existing `Section` heading markup and the `wd-more` control in `WordDetail.tsx`.
- Produces: `DictionarySection({ reference }: { reference: WordReference })` rendering the outcomes `auto` and `chosen` as spec §8.2 and nothing for the others (Task 12 adds them); `KanjiSection({ kanji }: { kanji: RefKanji[] })`; `tests/makeDictSandbox.ts`, run as `npx tsx tests/makeDictSandbox.ts <dir>`, which writes `<dir>/vault` with `makeDictVault` and `<dir>/reference.db` with `makeFixtureReference`.

- [ ] **Step 1: Render the sections.** In `WordDetail.tsx`, when `data.reference` is set, render `DictionarySection` then `KanjiSection` before the Textbook section; with no `reference` the pane is exactly as today. Both use the `wd-sec` heading with its count and put the credit (`JMdict`, `KANJIDIC`) at the right end of the heading row in `--muted`.
  - Dictionary: count = number of senses. Tag line: for a `spelling`, its form and reading first (both `lang="ja"`); then `posLabels` of the first sense joined with " · "; then "Common word" when `common`. One row per sense on the occurrence grid (104px label column, 14px gap, bottom rule `--line`): the sense number in the label column, the glosses joined with "; " in the gloss font; under them one small muted line of `senseTags` and the notes when there are any; above them a small muted line of `posLabels` when they differ from the previous sense's. First 5 senses, then a `wd-more` button "Show all N". Rows "Also written" and "Also read" (labelled "Reading" when `readingsAreAll`), each only when non-empty, forms joined with " · ", each followed by its `formLabel` in small muted text. A row "Example": the Japanese sentence (`lang="ja"`), the English under it, the credit "Tatoeba".
  - Kanji: count = number of kanji. One row per kanji: the character in the label column in the headword font; meanings joined with ", "; a readings line with `訓` then the kun readings joined with "、" (okurigana from `kunParts` in `--muted`) and `音` then the on readings, each group absent when empty; a facts line joined with " · " from "N strokes", `gradeLabel`, and "parts" followed by the parts, each absent when unknown. First 4 kanji, then "Show all N". All Japanese in `lang="ja"`.
  - A section with nothing to show is absent: no Dictionary section when `dictionary` is null, no Kanji section when the list is empty.
- [ ] **Step 2: Styles** in `ui.css`, new classes prefixed `dx-` and `kj-`. Starting sizes from the approved mockup: tag line 12px; meanings 16px with 1.45 line height in `var(--gloss)`; Japanese rows 15px in `var(--ja)`; example English 14px; kanji character 42px weight 500 in `var(--hw)`; the `訓`/`音` labels 11px weight 600; facts 12px. Only `--ink`, `--ink2` and `--muted` for text.
- [ ] **Step 3: Run** `npm test`, `npm run typecheck` and `npm run build`. Expected: all pass.
- [ ] **Step 4: Check in a real window.** `npx tsx tests/makeDictSandbox.ts <scratch>`, then `PORT=3470 VAULT_PATH=<scratch>/vault DB_PATH=<scratch>/check.db DICT_PATH=<scratch>/reference.db DICT_CHOICES_PATH=<scratch>/choices.json npx tsx src/server.ts`, open `http://127.0.0.1:3470` and confirm: 引き出し shows Dictionary (3 senses, "noun · Common word", Also written with two "rare" labels, the towel example with "Tatoeba") above Kanji (引 and 出 with readings, strokes, grade and parts) above Textbook/Lessons; 紙 and 髪 show no Example row; 勉強する starts its tag line with 勉強 べんきょう; 上手 shows "Also read"; たべもの and the grammar note 〜倍 look exactly as before; the page reads well in Light and Dark and in a narrow window. Stop the server by its pid. Record what was seen in the task report.
- [ ] **Step 5: Commit** `feat(ui): dictionary and kanji sections on vocabulary words`.

### Task 12: Choosing an entry and the Dictionary review list

**Files:**
- Modify: `web/src/lib/nav.ts`, `web/src/lib/request.ts`, `web/src/lib/viewModel.ts`, `web/src/api.ts`, `web/src/ui/useLibrary.ts`, `web/src/ui/Sidebar.tsx`, `web/src/ui/Icons.tsx`, `web/src/ui/DictionarySection.tsx`, `web/src/ui/WordDetail.tsx`, `web/src/ui/ui.css`, `web/vite.config.ts`
- Test: `web/src/lib/nav.test.ts`, `web/src/lib/request.test.ts`, `web/src/lib/viewModel.test.ts`

**Interfaces:**
- Consumes: the Task 9 routes; `RefCandidate`; `formatDate`, `isIsoDate`, `sourceLabel` and `isTextbookSource` from `web/src/lib/content.ts`; the `wd-date` button and `onOpenNote`/`canOpen` already in `WordDetail.tsx`.
- Produces: `Section` gains `'review'`; `ListRequest` gains `{ type: 'review' }`; in `api.ts`, `reviewApi(page: number, signal?: AbortSignal): Promise<BrowsePage<SearchResultWord>>` and `saveChoiceApi(normTerm: string, entry: number | null): Promise<WordReference>` (throws on a non-200 answer); `Library` gains `reviewCount: number | null` and `saveChoice(normTerm: string, entry: number | null): Promise<void>`; in `viewModel.ts`, `notePlaces(occurrences: Entry[]): { label: string; file: string }[]`; `DictionarySection` gains the props `saving: boolean`, `saveError: boolean`, `onChoose: (entry: number | null) => void`, `places: { label: string; file: string }[]`, `canOpen: boolean` and `onOpenNote: (file: string) => void`.

- [ ] **Step 1: Write the failing tests.**

```ts
// viewModel.test.ts — `occ(type, ref, file)` is an Entry with those three fields set
expect(notePlaces([
  occ('genki', 'Genki L13', 'Vocabulary/Genki/Genki-L13.md'), occ('lesson', '2026-11-03', 'Lessons/2026/2026-11.md'),
  occ('grammar-note', 'Counters', 'grammar/counters.md'), occ('lesson', '2026-12-14', 'Lessons/2026/2026-12.md'),
  occ('lesson', '2026-12-14', 'Lessons/2026/2026-12.md'),
])).toEqual([
  { label: 'Dec 14, 2026', file: 'Lessons/2026/2026-12.md' }, { label: 'Nov 3, 2026', file: 'Lessons/2026/2026-11.md' },
  { label: 'Counters', file: 'grammar/counters.md' }, { label: 'Genki 13', file: 'Vocabulary/Genki/Genki-L13.md' },
]); // lessons newest first, then other notes, then textbook chapters; the same place once
expect(notePlaces([])).toEqual([]);
// request.test.ts
expect(listRequest(loc({ section: 'review' }))).toEqual({ type: 'review' });
expect(listRequest(loc({ section: 'review', query: ' rain ' }))).toEqual({ type: 'search', q: 'rain', kind: 'vocab', textbook: null });
// nav.test.ts
expect(allowedSorts('review')).toEqual([]);
const s = navReducer(initialNav, { type: 'section', section: 'review' });
expect(current(s)).toMatchObject({ section: 'review', sort: 'recent', open: null });
expect(current(navReducer(s, { type: 'back' })).section).toBe('all');
```

- [ ] **Step 2: Run** `npx vitest run web/src/lib/nav.test.ts web/src/lib/request.test.ts web/src/lib/viewModel.test.ts`. Expected: FAIL.
- [ ] **Step 3: The dev proxy.** In `web/vite.config.ts` replace the string with `proxy: { '/api': { target: 'http://localhost:3456', changeOrigin: false } }`. (The string form makes Vite rewrite `Host`, and the save route would then refuse the dev page; see spec §7.7.)
- [ ] **Step 4: The list.** `useLibrary.ts`: a `review` request is paged like `words` through `reviewApi`, built into one untitled group of `wordRow`s, counted as "N words". Keep `reviewCount` from the `total` of page 0, fetched once after load, each time the section becomes `review`, after each successful save, and on every `focus` event of the window. `Sidebar.tsx`: in the Reference group, under "Grammar guide", an item "Dictionary review" with `reviewCount`, present only when `reviewCount > 0` or the current section is `review`; `sectionLabel('review')` returns the same text. Give it its own icon in `Icons.tsx`, drawn in the style of the existing ones. The section is not added to `KINDS` in `ListPane.tsx`.
- [ ] **Step 5: Saving.** `saveChoice` calls `saveChoiceApi`; on success it replaces `reference` in the detail data when the same word is still open, and refetches the review count and, when the section is `review`, its list. The open word stays open; do not dispatch a navigation. `WordDetail.tsx` holds `saving` and `saveError` for the open word and passes them down.
- [ ] **Step 6: The chooser** in `DictionarySection.tsx`, by outcome (spec §8.7):
  - `ambiguous`: heading "Dictionary", count "N possible entries", the credit; the line "Your note fits more than one dictionary word. Choose the one you mean."; one row per candidate with the headword in the label column, then its reading, `posLabels` and "Common word"; under that one line per sense (glosses joined with "; ") and "and N more meanings" when `senseCount` exceeds the lines shown; a button "Use this entry" whose accessible name is "Use this entry: " plus the headword. First 6 candidates, then "Show all N". After the rows a button "None of these".
  - `chosen`: the entry as in Task 11, plus a last row labelled "Your choice" holding a button "Change". "Change" swaps the body for the candidate rows; the chosen one reads "Current choice" where the others have their button; after "None of these" comes "Cancel", which restores the entry without saving.
  - `dismissed`: heading "Dictionary" with the credit and no count; the line "You chose none of the dictionary's entries for this word."; a button "Change" opening the same rows with "Cancel".
  - Where the word is in the notes: whenever the candidate rows are showing (`ambiguous`, or after "Change"), the line under the explanation reads "In your notes:" followed by the first three of `places`, each a `wd-date` button calling `onOpenNote(place.file)` with the title "Open this note in Obsidian" (plain text when `canOpen` is false), and then "and N more below" when `places` is longer. `WordDetail.tsx` passes `places = notePlaces(data.occurrences)`. `notePlaces` labels a place `formatDate(source_ref)` when the reference is an ISO date and `sourceLabel(source_ref)` otherwise, and treats two occurrences with the same file and reference as one place.
  - While `saving`, every button in the section is disabled. With `saveError`, the section shows the line "Couldn't save your choice." and is otherwise as before the click. The four buttons use the `wd-more` look. Headwords and readings carry `lang="ja"`.
- [ ] **Step 7: Run** `npm test`, `npm run typecheck` and `npm run build`. Expected: all pass.
- [ ] **Step 8: Check in a real window** with the Task 11 sandbox and server command (a fresh `<scratch>/choices.json` path): the sidebar shows "Dictionary review 2"; the section lists かみ and 辛い under "Newest first" with "2 words"; かみ shows four candidates with 加味 last and not marked common, and above them "In your notes: Jul 1, 2025" as a button (do not click it: it would open Obsidian on this Mac); "Use this entry" on 髪 turns the section into the entry for 髪 with "Your choice · Change", the count becomes 1, かみ leaves the list and stays open; "Change" then "Cancel" changes nothing; "Change" then "None of these" shows the dismissed line; choosing the last word leaves the item visible with "Nothing here yet" until another section is picked, after which it is gone; restarting the server keeps both choices; `<scratch>/choices.json` holds them; typing in the search field while in the section searches the vocabulary and clearing it brings the list back; with the sidebar hidden nothing breaks. Then stop the server, start it with `DICT_CHOICES_PATH` pointing at a file containing `{not json`, and confirm a click shows "Couldn't save your choice." and the file is unchanged. Stop the server by its pid. Record what was seen.
- [ ] **Step 9: Commit** `feat(ui): choose a dictionary entry and review words that wait for one`.

### Task 13: Sources in Settings and the three links

**Files:**
- Modify: `electron/external.ts`, `web/src/ui/SettingsPanel.tsx`, `web/src/ui/AppWindow.tsx`, `web/src/ui/ui.css`
- Test: `electron/external.test.ts`

**Interfaces:**
- Consumes: `Status.reference`, `isStale`, `formatDate` from `web/src/lib/content.ts`, `openExternal` from `web/src/ui/external.ts`.
- Produces: `SettingsPanel` takes `status: Status | null` beside `onClose`.

- [ ] **Step 1: Write the failing tests** by adding rows to the first table in `electron/external.test.ts`:

```ts
['https://www.edrdg.org/edrdg/licence.html', true], ['https://tatoeba.org/', true], ['https://www.kanji.org/', true],
['http://www.edrdg.org/edrdg/licence.html', false], ['https://edrdg.org.evil.com/', false], ['https://www.edrdg.org.evil.com/', false],
['http://tatoeba.org/', false], ['https://tatoeba.org.evil.com/', false], ['https://evil.com/tatoeba.org', false],
['http://www.kanji.org/', false], ['https://www.kanji.org.evil.com/', false], ['https://www.kanji.org:8443/', false],
['https://user:pw@tatoeba.org/', false], ['https://www.edrdg.org\\@evil.com/', false],
```

- [ ] **Step 2: Run** `npx vitest run electron/external.test.ts`. Expected: FAIL on the three allowed rows.
- [ ] **Step 3: Implement.** In `safeExternalUrl` the `https` branch accepts the host names `jisho.org`, `www.edrdg.org`, `tatoeba.org` and `www.kanji.org`; every existing refusal stays. Update the function's comment, which says "two kinds of link".
- [ ] **Step 4: The Sources block**, after the "Text size" group in `SettingsPanel.tsx`, using the existing `Group` heading style with the label "Sources". `AppWindow.tsx` passes `lib.status`. Content, with `r = status?.reference`:
  - `r` set: "Dictionary data from Dec 30, 2026" (`formatDate(r.dataDate)`); when `isStale(r.dataDate, new Date())`, the line "More than a month old. Refresh it with `npm run dict:build`, then rebuild the app." Then the three acknowledgements, each followed by its link, a button that calls `openExternal`:
    - "Dictionary details come from the JMdict/EDICT and KANJIDIC dictionary files and the KRADFILE and RADKFILE kanji component files. These files are the property of the Electronic Dictionary Research and Development Group, and are used in conformance with the Group's licence." → `https://www.edrdg.org/edrdg/licence.html`
    - "Example sentences come from the Tanaka Corpus, maintained by the Tatoeba project, and are used under the Creative Commons Attribution 2.0 France licence." → `https://tatoeba.org/`
    - "The SKIP codes stored with the kanji data were developed by Jack Halpern (Kanji Dictionary Publishing Society) and are used with his permission." → `https://www.kanji.org/`
  - `r` null (and `status` loaded): only "Dictionary data is not installed. Build it with `npm run dict:build`."
  - Text 12px in `--ink2`, command names in the existing code style if one exists in `ui.css`, links in `--accent`. The panel already scrolls when it is taller than the window.
- [ ] **Step 5: Run** `npm test`, `npm run typecheck` and `npm run build`. Expected: all pass.
- [ ] **Step 6: Check in a real window** with the Task 11 sandbox: Settings shows "Dictionary data from Dec 1, 2026" and, because the fixture date is old, the "More than a month old" line; the three paragraphs and links are there and the panel scrolls; started with `DICT_PATH=<scratch>/missing.db`, it shows only the "not installed" line and every word page is as it was before this feature. Do not click the three links in this check; their addresses are covered by the external-link tests. Stop the server by its pid. Record what was seen.
- [ ] **Step 7: Commit** `feat(ui): credit the dictionary sources in Settings`.

### Task 14: Documentation, the real build and a packaging check

**Files:**
- Modify: `README.md`, `docs/superpowers/manual-checklist.md`

- [ ] **Step 1: README.** Add a "Dictionary data" section after "Grammar notes from the vault": what the two sections show and that they come from the EDRDG files; the acknowledgement sentence of Task 13 with the link to `https://www.edrdg.org/edrdg/licence.html`, the Tatoeba sentence and the SKIP credit; `npm run dict:build` and its three switches; that `dict-data/` is not committed; the refresh procedure (`npm run dict:build`, then `npm run app:build`, then restart, about once a month, and Settings says when the data is older); where the reference file is read from (`DICT_PATH`, `dictPath`, the bundled copy); and where the choices file lives (`~/Library/Application Support/japanese-learning-app/dictionary-choices.json`, or `data/dictionary-choices.json` from source), noting it is the one file here a backup would want. Add `DICT_PATH` and `DICT_CHOICES_PATH` to the "Config" section's list of variables.
- [ ] **Step 2: Manual checklist.** Add a "Dictionary and kanji" section of unticked items: a noun, a verb, a する-verb, a kana word and a phrase in Light and Dark; every stand-in part and the two parts outside the basic plane (𠆢, 𠂉) showing as characters in each font choice; Settings with fresh data, with data older than a month and with no reference file; choosing an entry, changing it, "None of these" and cancelling; the review count falling as words are settled and rising after a new ambiguous word is added to a note; a choice still there after a restart and after a dictionary refresh; the installed app with and without the reference file.
- [ ] **Step 3: Commit** `docs: dictionary data in README and the manual checklist`.
- [ ] **Step 4 (controller, not a subagent): the real build.** Run `npm run dict:build` once. Expected: five source lines with counts near 219,590 entries, 13,108 kanji, 6,355 kanji with parts and 151,816 pairs, and a file of roughly 75 to 85 MB at `dict-data/reference.db`. Then, against a scratch copy of the notes index and a scratch choices file on port 3470, open a handful of real words and confirm the sections; confirm `/api/dictionary-review` reports about 51 words. Report the numbers, not the words.
- [ ] **Step 5 (controller): packaging check, into a scratch folder.** `npm run build && npm run build:server && npm run build:shell`, then `npx electron-builder --mac dir -c.directories.output=<scratch>/pack`. Confirm `<scratch>/pack/mac*/Japanese Learning.app/Contents/Resources/dict-data/reference.db` exists and `downloads/` does not. Move `dict-data` aside, package again into `<scratch>/pack2`, confirm it succeeds without the file, and move `dict-data` back. `release/` must not change. If packaging fails without the file, stop and report: the spec requires it to succeed.
- [ ] **Step 6 (controller): tell the owner** that `dict-data/` is not in git, so after the branch is merged the main checkout needs `npm run dict:build` before `npm run app:build`.
