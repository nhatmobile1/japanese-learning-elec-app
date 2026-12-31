/** Invented dictionary-style data for the reference build. Nothing here is real dictionary content. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { SOURCE_FILES, buildReference } from '../src/dict/build/build.js';

export const JMDICT_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE JMdict [
<!ELEMENT JMdict (entry*)>
<!ENTITY n "noun (common) (futsuumeishi)">
<!ENTITY vs "noun or participle which takes the aux. verb suru">
<!ENTITY vt "transitive verb">
<!ENTITY vi "intransitive verb">
<!ENTITY adj-i "adjective (keiyoushi)">
<!ENTITY adj-na "adjectival nouns or quasi-adjectives (keiyodoshi)">
<!ENTITY v1 "Ichidan verb">
<!ENTITY v5k "Godan verb with 'ku' ending">
<!ENTITY int "interjection (kandoushi)">
<!ENTITY abbr "abbreviation">
<!ENTITY uk "word usually written using kana alone">
<!ENTITY food "food, cooking">
<!ENTITY ksb "Kansai-ben">
<!ENTITY rK "rarely used kanji form">
<!ENTITY sK "search-only kanji form">
]>
<!-- JMdict created: 2026-12-01 -->
<JMdict>
<entry>
<ent_seq>1000010</ent_seq>
<k_ele><keb>引き出し</keb><ke_pri>ichi1</ke_pri><ke_pri>news1</ke_pri></k_ele>
<k_ele><keb>引出し</keb></k_ele>
<k_ele><keb>抽き出し</keb><ke_inf>&rK;</ke_inf></k_ele>
<k_ele><keb>抽斗</keb><ke_inf>&rK;</ke_inf></k_ele>
<k_ele><keb>引きだし</keb><ke_inf>&sK;</ke_inf></k_ele>
<r_ele><reb>ひきだし</reb><re_pri>ichi1</re_pri></r_ele>
<r_ele><reb>ひきいだし</reb><re_restr>抽斗</re_restr></r_ele>
<sense><pos>&n;</pos><gloss>drawer</gloss></sense>
<sense><pos>&n;</pos><gloss>withdrawal (of money from an account)</gloss></sense>
<sense><gloss>variety of knowledge and experience useful for handling things impromptu</gloss></sense>
</entry>
<entry>
<ent_seq>1000020</ent_seq>
<k_ele><keb>紙</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>かみ</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&n;</pos><gloss>paper</gloss></sense>
</entry>
<entry>
<ent_seq>1000030</ent_seq>
<k_ele><keb>髪</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>かみ</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&n;</pos><gloss>hair (on the head)</gloss></sense>
</entry>
<entry>
<ent_seq>1000040</ent_seq>
<k_ele><keb>神</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>かみ</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&n;</pos><gloss>god</gloss><gloss>deity</gloss><gloss>divinity</gloss><gloss>spirit</gloss></sense>
</entry>
<entry>
<ent_seq>1000050</ent_seq>
<k_ele><keb>加味</keb></k_ele>
<r_ele><reb>かみ</reb></r_ele>
<sense><pos>&n;</pos><pos>&vs;</pos><pos>&vt;</pos><gloss>seasoning</gloss><gloss>flavouring</gloss></sense>
</entry>
<entry>
<ent_seq>1000060</ent_seq>
<k_ele><keb>辛い</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>からい</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&adj-i;</pos><gloss>spicy</gloss><gloss>hot</gloss></sense>
<sense><pos>&adj-i;</pos><gloss>salty</gloss></sense>
</entry>
<entry>
<ent_seq>1000070</ent_seq>
<k_ele><keb>辛い</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>つらい</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&adj-i;</pos><gloss>painful</gloss><gloss>bitter</gloss><gloss>heart-breaking</gloss></sense>
</entry>
<entry>
<ent_seq>1000080</ent_seq>
<k_ele><keb>勉強</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>べんきょう</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&n;</pos><pos>&vs;</pos><pos>&vt;</pos><gloss>study</gloss></sense>
<sense><pos>&n;</pos><pos>&vs;</pos><pos>&vi;</pos><gloss>diligence</gloss><gloss>working hard</gloss></sense>
</entry>
<entry>
<ent_seq>1000090</ent_seq>
<k_ele><keb>静か</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>しずか</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&adj-na;</pos><gloss>quiet</gloss><gloss>silent</gloss></sense>
</entry>
<entry>
<ent_seq>1000100</ent_seq>
<r_ele><reb>テレビ</reb><re_pri>gai1</re_pri></r_ele>
<sense><pos>&n;</pos><misc>&abbr;</misc><gloss>television</gloss><gloss>TV</gloss></sense>
</entry>
<entry>
<ent_seq>1000110</ent_seq>
<k_ele><keb>拉麺</keb><ke_inf>&rK;</ke_inf></k_ele>
<k_ele><keb>老麺</keb><ke_inf>&rK;</ke_inf></k_ele>
<r_ele><reb>ラーメン</reb><re_pri>gai1</re_pri></r_ele>
<sense><pos>&n;</pos><field>&food;</field><misc>&uk;</misc><lsource xml:lang="chi">拉麺</lsource><gloss>ramen</gloss></sense>
</entry>
<entry>
<ent_seq>1000120</ent_seq>
<k_ele><keb>気付く</keb><ke_pri>ichi1</ke_pri></k_ele>
<k_ele><keb>気づく</keb></k_ele>
<r_ele><reb>きづく</reb><re_pri>ichi1</re_pri></r_ele>
<sense><pos>&v5k;</pos><pos>&vi;</pos><gloss>to notice</gloss><gloss>to recognize</gloss></sense>
</entry>
<entry>
<ent_seq>1000130</ent_seq>
<k_ele><keb>木付く</keb></k_ele>
<k_ele><keb>気づく</keb><ke_inf>&sK;</ke_inf></k_ele>
<r_ele><reb>きづく</reb></r_ele>
<sense><pos>&v5k;</pos><pos>&vi;</pos><gloss>to stick to a tree</gloss></sense>
</entry>
<entry>
<ent_seq>1000140</ent_seq>
<k_ele><keb>Ｔシャツ</keb><ke_pri>gai1</ke_pri></k_ele>
<r_ele><reb>ティーシャツ</reb><re_pri>gai1</re_pri></r_ele>
<sense><pos>&n;</pos><gloss>T-shirt</gloss></sense>
</entry>
<entry>
<ent_seq>1000150</ent_seq>
<k_ele><keb>閉める</keb><ke_pri>ichi1</ke_pri></k_ele>
<k_ele><keb>締める</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>しめる</reb><re_pri>ichi1</re_pri></r_ele>
<sense><stagk>閉める</stagk><pos>&v1;</pos><pos>&vt;</pos><ant>開ける</ant><gloss>to close</gloss><gloss>to shut</gloss></sense>
<sense><stagk>締める</stagk><pos>&v1;</pos><pos>&vt;</pos><xref>結ぶ</xref><s_inf>of a belt, tie, etc.</s_inf><gloss>to tie</gloss><gloss>to fasten</gloss></sense>
</entry>
<entry>
<ent_seq>1000160</ent_seq>
<k_ele><keb>上手</keb><ke_pri>ichi1</ke_pri></k_ele>
<r_ele><reb>じょうず</reb><re_pri>ichi1</re_pri></r_ele>
<r_ele><reb>うわて</reb></r_ele>
<r_ele><reb>かみて</reb></r_ele>
<sense><stagr>じょうず</stagr><pos>&adj-na;</pos><pos>&n;</pos><gloss>skillful</gloss><gloss>good (at)</gloss></sense>
<sense><stagr>うわて</stagr><pos>&n;</pos><gloss>upper part</gloss></sense>
<sense><stagr>かみて</stagr><pos>&n;</pos><gloss g_type="expl">stage left</gloss></sense>
</entry>
<entry>
<ent_seq>1000170</ent_seq>
<r_ele><reb>おおきに</reb></r_ele>
<sense><pos>&int;</pos><dial>&ksb;</dial><gloss>thank you</gloss></sense>
</entry>
</JMdict>
`;

export const KANJIDIC_XML = `<?xml version="1.0" encoding="UTF-8"?>
<kanjidic2>
<header><date_of_creation>2026-12-02</date_of_creation></header>
<character>
<literal>引</literal>
<misc><grade>2</grade><stroke_count>4</stroke_count></misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">イン</reading><reading r_type="ja_kun">ひ.く</reading><reading r_type="ja_kun">ひ.ける</reading>
<meaning>pull</meaning><meaning>tug</meaning><meaning>jerk</meaning><meaning m_lang="fr">tirer</meaning>
</rmgroup>
</reading_meaning>
</character>
<character>
<literal>出</literal>
<misc><grade>1</grade><stroke_count>5</stroke_count></misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">シュツ</reading><reading r_type="ja_on">スイ</reading><reading r_type="ja_kun">で.る</reading><reading r_type="ja_kun">-で</reading><reading r_type="ja_kun">だ.す</reading><reading r_type="ja_kun">-だ.す</reading><reading r_type="ja_kun">い.でる</reading><reading r_type="ja_kun">い.だす</reading>
<meaning>exit</meaning><meaning>leave</meaning>
</rmgroup>
</reading_meaning>
</character>
<character>
<literal>休</literal>
<misc><grade>1</grade><stroke_count>6</stroke_count></misc>
<query_code><q_code qc_type="skip">1-2-4</q_code></query_code>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">キュウ</reading><reading r_type="ja_kun">やす.む</reading><reading r_type="ja_kun">やす.まる</reading><reading r_type="ja_kun">やす.める</reading>
<meaning>rest</meaning><meaning>day off</meaning>
</rmgroup>
</reading_meaning>
</character>
<character>
<literal>紙</literal>
<misc><grade>2</grade><stroke_count>10</stroke_count></misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">シ</reading><reading r_type="ja_kun">かみ</reading>
<meaning>paper</meaning>
</rmgroup>
</reading_meaning>
</character>
<character>
<literal>辛</literal>
<misc><grade>8</grade><stroke_count>7</stroke_count></misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">シン</reading><reading r_type="ja_kun">から.い</reading><reading r_type="ja_kun">つら.い</reading>
<meaning>spicy</meaning><meaning>bitter</meaning>
</rmgroup>
</reading_meaning>
</character>
<character>
<literal>亘</literal>
<misc><grade>9</grade><stroke_count>6</stroke_count><stroke_count>5</stroke_count></misc>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on">コウ</reading><reading r_type="ja_kun">わた.る</reading>
<meaning>span</meaning><meaning>range</meaning>
</rmgroup>
</reading_meaning>
</character>
</kanjidic2>
`;

export const KRAD_TEXT = `# invented KRADFILE lines
引 : ｜ 弓
出 : ｜ 山 凵
休 : 化 木
紙 : 糸 氏 幺 小
辛 : 立 十 辛
限 : 阡 艮 邦
`;

export const RADK_TEXT = `# invented RADKFILE lines
$ 化 2 js01
化
$ 个 2 js02
个
$ 并 2 js07
并
$ 刈 2 3331
刈
$ 乞 2 js10
乞
$ 込 3 6134
込
$ 尚 3 js04
尚
$ 忙 3 3D38
忙
$ 扎 3 3F37
扎
$ 汁 3 4653
汁
$ 犯 3 4A6D
犯
$ 艾 3 js03
艾
$ 邦 3 kozatoR
邦
$ 阡 3 kozatoL
阡
$ 老 4 js05
老
$ 杰 4 4944
杰
$ 礼 4 504B
礼
$ 疔 5 4D46
疔
$ 禹 5 5072
禹
$ 初 5 5C33
初
$ 買 5 5474
買
$ 滴 11 3557
滴
$ ｜ 1
｜
$ 十 2
十
$ 凵 2
凵
$ 弓 3
弓
$ 山 3
山
$ 幺 3
幺
$ 小 3
小
$ 木 4
木
$ 氏 4
氏
$ 立 5
立
$ 糸 6
糸
$ 艮 6
艮
$ 辛 7
辛
`;

export const EXAMPLES_TEXT = `A: きれいなタオルは引き出しにありますよ。\tThe clean towels are in the drawer.#ID=100001_200001
B: 奇麗{きれいな} タオル は 引き出し~ に 有る{あります} よ
A: 彼は引き出しを開けた。\tHe opened the drawer.#ID=100002_200002
B: 彼(かれ)[01] は 引き出し を 開ける{開けた}
A: 引き出しの中に紙があります。\tThere is paper in the drawer.#ID=100003_200003
B: 引き出し の 中(なか) に 紙(かみ)~ が 有る{あります}
A: 引き出しに鍵をかけた。\tI locked the drawer.#ID=100004_200004
B: 引き出し に 鍵 を 掛ける{かけた}
A: 髪を切りたい。\tI want to cut my hair.#ID=100005_200005
B: 髪(かみ) を 切る{切り} たい
A: テレビを見ます。\tI watch television.#ID=100006_200006
B: テレビ(#1000100) を 見る{見ます}
A: このカレーは辛い。\tThis curry is spicy.#ID=100007_200007
B: 此の{この} カレー は 辛い(からい)
`;

let eucJpBytes: Map<string, number[]> | null = null;

/** The inverse of the EUC-JP decoder, for writing test sources: Node has no EUC-JP encoder. */
function eucJpTable(): Map<string, number[]> {
  const decoder = new TextDecoder('euc-jp');
  const table = new Map<string, number[]>();
  const add = (bytes: number[]) => {
    const char = decoder.decode(new Uint8Array(bytes));
    if ([...char].length === 1 && char !== '\uFFFD' && !table.has(char)) table.set(char, bytes);
  };
  for (const prefix of [[], [0x8f]]) {
    for (let hi = 0xa1; hi <= 0xfe; hi++) {
      for (let lo = 0xa1; lo <= 0xfe; lo++) add([...prefix, hi, lo]);
    }
  }
  return table;
}

export function encodeEucJp(text: string): Buffer {
  eucJpBytes ??= eucJpTable();
  const out: number[] = [];
  for (const char of text) {
    const code = char.codePointAt(0)!;
    const bytes = code < 0x80 ? [code] : eucJpBytes.get(char);
    if (!bytes) throw new Error(`No EUC-JP encoding for ${char}`);
    out.push(...bytes);
  }
  return Buffer.from(out);
}

export const JMNEDICT_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE JMnedict [
<!ELEMENT JMnedict (entry*)>
<!ENTITY surname "family or surname">
<!ENTITY place "place name">
]>
<JMnedict>
<entry>
<ent_seq>5000010</ent_seq>
<k_ele><keb>田中</keb></k_ele>
<r_ele><reb>たなか</reb></r_ele>
<trans><name_type>&surname;</name_type><trans_det>Tanaka</trans_det></trans>
</entry>
<entry>
<ent_seq>5000020</ent_seq>
<k_ele><keb>東京</keb></k_ele>
<r_ele><reb>とうきょう</reb></r_ele>
<trans><name_type>&place;</name_type><trans_det>Tokyo</trans_det></trans>
</entry>
</JMnedict>
`;

/** Writes the fixture's source files into `dir`, gzipped and named as the real downloads are. */
export function writeDictSources(dir: string, opts: { names?: boolean } = {}): void {
  fs.mkdirSync(dir, { recursive: true });
  const write = (name: string, data: string | Buffer) => fs.writeFileSync(path.join(dir, name), zlib.gzipSync(data));
  write(SOURCE_FILES.jmdict, JMDICT_XML);
  write(SOURCE_FILES.kanjidic, KANJIDIC_XML);
  write(SOURCE_FILES.krad, encodeEucJp(KRAD_TEXT));
  write(SOURCE_FILES.radk, encodeEucJp(RADK_TEXT));
  write(SOURCE_FILES.examples, EXAMPLES_TEXT);
  if (opts.names) write(SOURCE_FILES.names, JMNEDICT_XML);
  fs.writeFileSync(
    path.join(dir, 'dates.json'),
    JSON.stringify({ [SOURCE_FILES.krad]: '2026-11-20', [SOURCE_FILES.radk]: '2026-11-20', [SOURCE_FILES.examples]: '2026-11-21' }),
  );
}

/** Builds a small reference file in `dir` and returns its path. */
export async function makeFixtureReference(dir: string, opts: { names?: boolean; allSentences?: boolean } = {}): Promise<string> {
  const downloadsDir = path.join(dir, 'downloads');
  const outFile = path.join(dir, 'reference.db');
  writeDictSources(downloadsDir, opts);
  await buildReference({ ...opts, downloadsDir, outFile, minimums: { entries: 0, kanji: 0, kanjiWithParts: 0, pairs: 0 } });
  return outFile;
}

const DICT_LESSON = `---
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
`;

/** Writes a one-file vault whose words exercise the matching rules against the fixture reference. */
export function makeDictVault(dir: string): void {
  fs.mkdirSync(path.join(dir, 'Lessons/2025'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'Lessons/2025/2025-07.md'), DICT_LESSON);
}
