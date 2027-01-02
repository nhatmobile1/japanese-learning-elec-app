/** A small invented reference file for the Minna no Nihongo import tool's tests. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { SOURCE_FILES, buildReference } from '../src/dict/build/build.js';
import { writeDictSources } from './dictFixture.js';

export const SEQ_WATASHI = 2000070;
export const SEQ_SHINSETSU = 2000080;

interface Word { seq: number; kanji?: string; reading: string; pos: string[]; gloss: string }

const WORDS: Word[] = [
  { seq: 2000010, kanji: '食べる', reading: 'たべる', pos: ['v1'], gloss: 'to eat' },
  { seq: 2000020, kanji: '借りる', reading: 'かりる', pos: ['v1'], gloss: 'to borrow' },
  { seq: 2000030, kanji: '借る', reading: 'かる', pos: ['v5r'], gloss: 'to borrow' },
  { seq: 2000040, kanji: '行く', reading: 'いく', pos: ['v5k-s'], gloss: 'to go' },
  { seq: 2000050, reading: 'なさる', pos: ['v5aru'], gloss: 'to do' },
  { seq: 2000060, kanji: '来る', reading: 'くる', pos: ['vk'], gloss: 'to come' },
  { seq: 2000065, kanji: '勉強', reading: 'べんきょう', pos: ['n', 'vs'], gloss: 'study' },
  { seq: SEQ_WATASHI, kanji: '私', reading: 'わたし', pos: ['pn'], gloss: 'I' },
  { seq: SEQ_SHINSETSU, kanji: '親切', reading: 'しんせつ', pos: ['adj-na'], gloss: 'kind' },
  // Two entries the matcher has nothing to choose between by: neither is common.
  { seq: 2000090, kanji: '優しい', reading: 'やさしい', pos: ['adj-i'], gloss: 'gentle' },
  { seq: 2000100, kanji: '易しい', reading: 'やさしい', pos: ['adj-i'], gloss: 'easy' },
  { seq: 2000110, kanji: '鹿', reading: 'しか', pos: ['n'], gloss: 'deer' },
  { seq: 2000120, reading: 'しか', pos: ['prt'], gloss: 'only' },
];

function jmdict(): string {
  const codes = [...new Set(WORDS.flatMap((w) => w.pos))];
  const entries = WORDS.map(({ seq, kanji, reading, pos, gloss }) => `<entry>
<ent_seq>${seq}</ent_seq>
${kanji ? `<k_ele><keb>${kanji}</keb></k_ele>` : ''}
<r_ele><reb>${reading}</reb></r_ele>
<sense>${pos.map((code) => `<pos>&${code};</pos>`).join('')}<gloss>${gloss}</gloss></sense>
</entry>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE JMdict [
<!ELEMENT JMdict (entry*)>
${codes.map((code) => `<!ENTITY ${code} "${code}">`).join('\n')}
]>
<!-- JMdict created: 2026-12-01 -->
<JMdict>
${entries.join('\n')}
</JMdict>
`;
}

/** Builds the reference file in `dir` and returns its path. */
export async function makeMinnaReference(dir: string): Promise<string> {
  const downloadsDir = path.join(dir, 'downloads');
  const outFile = path.join(dir, 'reference.db');
  writeDictSources(downloadsDir);
  fs.writeFileSync(path.join(downloadsDir, SOURCE_FILES.jmdict), zlib.gzipSync(jmdict()));
  await buildReference({ downloadsDir, outFile, minimums: { entries: 0, kanji: 0, kanjiWithParts: 0, pairs: 0 } });
  return outFile;
}
