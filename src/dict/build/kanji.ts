import sax from 'sax';
import type { KanjiRecord } from '../types.js';

type Group = KanjiRecord['groups'][number];

const newRecord = (): KanjiRecord => ({
  literal: '', codepoints: [], radicals: [], grade: null, strokes: [], freq: null, jlpt: null,
  variants: [], radNames: [], dicRefs: [], queryCodes: [], groups: [], nanori: [],
});

/** Reads KANJIDIC2 as a stream, one record for each `<character>`. */
export async function parseKanjidic(
  source: AsyncIterable<string>,
  onKanji: (k: KanjiRecord) => void,
): Promise<{ created: string | null; count: number }> {
  const parser = sax.parser(true, { strictEntities: true });
  let created: string | null = null;
  let count = 0;

  let kanji = newRecord();
  let group: Group = { readings: [], meanings: [] };
  // The attributes and text of the element being read. Every element read here with attributes is a
  // leaf, so both still belong to it when it closes.
  let attrs: Record<string, string> = {};
  let text = '';

  parser.onerror = (err) => {
    throw err;
  };
  parser.ontext = (piece) => {
    text += piece;
  };
  parser.onopentag = ({ name, attributes }) => {
    text = '';
    attrs = attributes;
    if (name === 'character') kanji = newRecord();
    if (name === 'rmgroup') group = { readings: [], meanings: [] };
  };
  parser.onclosetag = (name) => {
    switch (name) {
      case 'date_of_creation': created = text; break;
      case 'character':
        count++;
        onKanji(kanji);
        break;
      case 'literal': kanji.literal = text; break;
      case 'cp_value': kanji.codepoints.push({ type: attrs.cp_type, value: text }); break;
      case 'rad_value': kanji.radicals.push({ type: attrs.rad_type, value: text }); break;
      case 'grade': kanji.grade = Number(text); break;
      case 'stroke_count': kanji.strokes.push(Number(text)); break;
      case 'variant': kanji.variants.push({ type: attrs.var_type, value: text }); break;
      case 'freq': kanji.freq = Number(text); break;
      case 'rad_name': kanji.radNames.push(text); break;
      case 'jlpt': kanji.jlpt = Number(text); break;
      case 'dic_ref': {
        const ref: KanjiRecord['dicRefs'][number] = { type: attrs.dr_type, value: text };
        if (attrs.m_vol) ref.vol = attrs.m_vol;
        if (attrs.m_page) ref.page = attrs.m_page;
        kanji.dicRefs.push(ref);
        break;
      }
      case 'q_code': {
        const code: KanjiRecord['queryCodes'][number] = { type: attrs.qc_type, value: text };
        if (attrs.skip_misclass) code.misclass = attrs.skip_misclass;
        kanji.queryCodes.push(code);
        break;
      }
      case 'rmgroup': kanji.groups.push(group); break;
      case 'reading': {
        const reading: Group['readings'][number] = { type: attrs.r_type, value: text };
        if (attrs.on_type) reading.onType = attrs.on_type;
        if (attrs.r_status) reading.status = attrs.r_status;
        group.readings.push(reading);
        break;
      }
      case 'meaning': group.meanings.push({ lang: attrs.m_lang ?? 'en', value: text }); break;
      case 'nanori': kanji.nanori.push(text); break;
    }
  };

  for await (const chunk of source) parser.write(chunk);
  parser.close();
  return { created, count };
}
