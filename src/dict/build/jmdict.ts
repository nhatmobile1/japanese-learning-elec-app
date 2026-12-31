import sax from 'sax';
import type { DictEntry, DictForm, DictGloss, DictLoan, DictReading, DictSense } from '../types.js';

const ENTITY = /<!ENTITY\s+(\S+)\s+"([^"]*)"\s*>/g;
const CREATED = /JMdict created:\s*(\d{4}-\d{2}-\d{2})/;

const newForm = (): DictForm => ({ text: '', info: [], pri: [] });
const newReading = (): DictReading => ({ ...newForm(), restr: [], noKanji: false });
const newSense = (): DictSense => ({
  pos: [], stagk: [], stagr: [], gloss: [], field: [], misc: [], dial: [], info: [],
  xref: [], ant: [], lsource: [],
});

/**
 * Reads JMdict as a stream. Tags come through as their entity names (`v1`), and `tags` maps each
 * name to the file's description of it.
 */
export async function parseJmdict(
  source: AsyncIterable<string>,
  onEntry: (e: DictEntry) => void,
): Promise<{ created: string | null; tags: Map<string, string>; count: number }> {
  const parser = sax.parser(true, { strictEntities: true });
  const tags = new Map<string, string>();
  let created: string | null = null;
  let count = 0;

  let entry: DictEntry = { seq: 0, kanji: [], readings: [], senses: [] };
  let form = newForm();
  let reading = newReading();
  let sense = newSense();
  let gloss: DictGloss = { text: '' };
  let loan: DictLoan = { lang: 'eng', text: '' };
  // The text of the element being read; it can arrive in several pieces.
  let text = '';

  parser.onerror = (err) => {
    throw err;
  };
  parser.ondoctype = (doctype) => {
    for (const [, name, description] of doctype.matchAll(ENTITY)) {
      // The entity expands to its own name, so `&v1;` arrives as the text `v1`.
      parser.ENTITIES[name] = name;
      tags.set(name, description);
    }
  };
  parser.oncomment = (comment) => {
    created = CREATED.exec(comment)?.[1] ?? created;
  };
  parser.ontext = (piece) => {
    text += piece;
  };
  parser.onopentag = ({ name, attributes }) => {
    text = '';
    switch (name) {
      case 'entry':
        entry = { seq: 0, kanji: [], readings: [], senses: [] };
        break;
      case 'k_ele':
        form = newForm();
        break;
      case 'r_ele':
        reading = newReading();
        break;
      case 'sense':
        sense = newSense();
        break;
      case 'gloss':
        gloss = { text: '' };
        if (attributes.g_type) gloss.type = attributes.g_type;
        break;
      case 'lsource':
        loan = { lang: attributes['xml:lang'] ?? 'eng', text: '' };
        if (attributes.ls_type) loan.type = attributes.ls_type;
        if (attributes.ls_wasei === 'y') loan.wasei = true;
        break;
    }
  };
  parser.onclosetag = (name) => {
    switch (name) {
      case 'entry':
        count++;
        onEntry(entry);
        break;
      case 'ent_seq': entry.seq = Number(text); break;
      case 'k_ele': entry.kanji.push(form); break;
      case 'keb': form.text = text; break;
      case 'ke_inf': form.info.push(text); break;
      case 'ke_pri': form.pri.push(text); break;
      case 'r_ele': entry.readings.push(reading); break;
      case 'reb': reading.text = text; break;
      case 're_nokanji': reading.noKanji = true; break;
      case 're_restr': reading.restr.push(text); break;
      case 're_inf': reading.info.push(text); break;
      case 're_pri': reading.pri.push(text); break;
      case 'sense': {
        const previous = entry.senses.at(-1);
        if (sense.pos.length === 0 && previous) sense.pos = [...previous.pos];
        entry.senses.push(sense);
        break;
      }
      case 'pos': sense.pos.push(text); break;
      case 'stagk': sense.stagk.push(text); break;
      case 'stagr': sense.stagr.push(text); break;
      case 'field': sense.field.push(text); break;
      case 'misc': sense.misc.push(text); break;
      case 'dial': sense.dial.push(text); break;
      case 's_inf': sense.info.push(text); break;
      case 'xref': sense.xref.push(text); break;
      case 'ant': sense.ant.push(text); break;
      case 'gloss':
        gloss.text = text;
        sense.gloss.push(gloss);
        break;
      case 'lsource':
        loan.text = text;
        sense.lsource.push(loan);
        break;
    }
  };

  for await (const chunk of source) parser.write(chunk);
  parser.close();
  return { created, tags, count };
}
