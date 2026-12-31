/** Invented dictionary-style data for the reference build. Nothing here is real dictionary content. */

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
