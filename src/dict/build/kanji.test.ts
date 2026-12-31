import { beforeAll, describe, expect, test } from 'vitest';
import type { KanjiRecord } from '../types.js';
import { parseKanjidic } from './kanji.js';
import { KANJIDIC_XML } from '../../../tests/dictFixture.js';

const one = async function* (s: string) { yield s; };
const chunked = async function* (s: string, size: number) {
  for (let i = 0; i < s.length; i += size) yield s.slice(i, i + size);
};

const run = async (src: AsyncIterable<string>) => {
  const records: KanjiRecord[] = [];
  const res = await parseKanjidic(src, (k) => records.push(k));
  return { res, k: (ch: string) => records.find((r) => r.literal === ch)!, records };
};

/** One record with every element and attribute the reader keeps. */
const EVERY_FIELD = `<kanjidic2>
<header><file_version>4</file_version><date_of_creation>2026-12-02</date_of_creation></header>
<character>
<literal>引</literal>
<codepoint><cp_value cp_type="ucs">5f15</cp_value><cp_value cp_type="jis208">1-16-90</cp_value></codepoint>
<radical><rad_value rad_type="classical">57</rad_value></radical>
<misc><grade>2</grade><stroke_count>4</stroke_count><variant var_type="jis208">1-48-19</variant><freq>218</freq><rad_name>ゆみへん</rad_name><jlpt>3</jlpt></misc>
<dic_number><dic_ref dr_type="nelson_c">1562</dic_ref><dic_ref dr_type="moro" m_vol="4" m_page="0680">9699</dic_ref></dic_number>
<query_code><q_code qc_type="skip">1-3-1</q_code><q_code qc_type="skip" skip_misclass="posn">1-2-2</q_code></query_code>
<reading_meaning>
<rmgroup>
<reading r_type="ja_on" on_type="kan" r_status="jy">イン</reading><reading r_type="ja_kun">ひ.く</reading>
<meaning>pull</meaning><meaning m_lang="fr">tirer</meaning>
</rmgroup>
<rmgroup><reading r_type="pinyin">yin3</reading></rmgroup>
<nanori>ひき</nanori>
</reading_meaning>
</character>
</kanjidic2>`;

describe('parseKanjidic', () => {
  let result: Awaited<ReturnType<typeof run>>;

  beforeAll(async () => {
    result = await run(one(KANJIDIC_XML));
  });

  test('reports the file date and the character count', () => {
    expect(result.res).toEqual({ created: '2026-12-02', count: 6 });
  });

  test('reads grade, strokes, readings, meanings and codes', () => {
    const { k } = result;
    expect(k('引')).toMatchObject({ grade: 2, strokes: [4] });
    expect(k('引').groups[0].readings.filter((r) => r.type === 'ja_kun').map((r) => r.value)).toEqual(['ひ.く', 'ひ.ける']);
    expect(k('引').groups[0].meanings).toEqual([{ lang: 'en', value: 'pull' }, { lang: 'en', value: 'tug' }, { lang: 'en', value: 'jerk' }, { lang: 'fr', value: 'tirer' }]);
    expect(k('亘')).toMatchObject({ grade: 9, strokes: [6, 5] });
    expect(k('休').queryCodes).toContainEqual({ type: 'skip', value: '1-2-4' });
  });

  test('keeps every field of a character', async () => {
    const { records } = await run(one(EVERY_FIELD));
    expect(records).toEqual([{
      literal: '引',
      codepoints: [{ type: 'ucs', value: '5f15' }, { type: 'jis208', value: '1-16-90' }],
      radicals: [{ type: 'classical', value: '57' }],
      grade: 2, strokes: [4], freq: 218, jlpt: 3,
      variants: [{ type: 'jis208', value: '1-48-19' }],
      radNames: ['ゆみへん'],
      dicRefs: [{ type: 'nelson_c', value: '1562' }, { type: 'moro', value: '9699', vol: '4', page: '0680' }],
      queryCodes: [{ type: 'skip', value: '1-3-1' }, { type: 'skip', value: '1-2-2', misclass: 'posn' }],
      groups: [
        {
          readings: [{ type: 'ja_on', value: 'イン', onType: 'kan', status: 'jy' }, { type: 'ja_kun', value: 'ひ.く' }],
          meanings: [{ lang: 'en', value: 'pull' }, { lang: 'fr', value: 'tirer' }],
        },
        { readings: [{ type: 'pinyin', value: 'yin3' }], meanings: [] },
      ],
      nanori: ['ひき'],
    }]);
  });

  test('gives the same records when the file arrives in small pieces', async () => {
    const pieces = await run(chunked(KANJIDIC_XML, 7));
    expect(pieces.records).toEqual(result.records);
    expect(pieces.res).toEqual(result.res);
  });

  test('rejects a document cut off inside a character', async () => {
    const cut = KANJIDIC_XML.slice(0, KANJIDIC_XML.indexOf('<meaning>paper</meaning>'));
    await expect(run(one(cut))).rejects.toThrow();
  });
});
