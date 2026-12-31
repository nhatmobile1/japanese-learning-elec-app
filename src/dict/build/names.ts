import sax from 'sax';

const ENTITY = /<!ENTITY\s+(\S+)\s+"[^"]*"\s*>/g;

export interface NameRecord {
  seq: number;
  kanji: string[];
  readings: string[];
  translations: { types: string[]; text: string[] }[];
}

const newName = (): NameRecord => ({ seq: 0, kanji: [], readings: [], translations: [] });

/** Reads JMnedict as a stream. Name types come through as their entity names (`surname`). */
export async function parseJmnedict(
  source: AsyncIterable<string>,
  onName: (n: NameRecord) => void,
): Promise<{ count: number }> {
  const parser = sax.parser(true, { strictEntities: true });
  let count = 0;

  let record = newName();
  let translation: NameRecord['translations'][number] = { types: [], text: [] };
  let text = '';

  parser.onerror = (err) => {
    throw err;
  };
  parser.ondoctype = (doctype) => {
    for (const [, name] of doctype.matchAll(ENTITY)) parser.ENTITIES[name] = name;
  };
  parser.ontext = (piece) => {
    text += piece;
  };
  parser.onopentag = ({ name }) => {
    text = '';
    if (name === 'entry') record = newName();
    if (name === 'trans') translation = { types: [], text: [] };
  };
  parser.onclosetag = (name) => {
    switch (name) {
      case 'entry':
        count++;
        onName(record);
        break;
      case 'ent_seq': record.seq = Number(text); break;
      case 'keb': record.kanji.push(text); break;
      case 'reb': record.readings.push(text); break;
      case 'trans': record.translations.push(translation); break;
      case 'name_type': translation.types.push(text); break;
      case 'trans_det': translation.text.push(text); break;
    }
  };

  for await (const chunk of source) parser.write(chunk);
  parser.close();
  return { count };
}
