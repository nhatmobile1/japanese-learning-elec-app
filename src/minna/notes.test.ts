import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { makeMinnaReference, SEQ_SHINSETSU, SEQ_WATASHI } from '../../tests/minnaReference.js';
import { openDb } from '../db.js';
import { Reference } from '../dict/reference.js';
import { indexVault } from '../indexer.js';
import { loadNoteWords, matchSpelling, type NoteWord } from './notes.js';
import type { Line } from './types.js';

const LESSON = `---
month: 2025-07
---

## 2025-07-01

> [!example]+ Vocabulary
> -   私（わたし）- I
> -   親切な（しんせつな）- kind
> -   やさしい - x
`;

describe('loadNoteWords', () => {
  let dir: string;
  let ref: Reference;

  beforeAll(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minna-notes-'));
    ref = new Reference(await makeMinnaReference(dir));
  });

  afterAll(() => {
    ref.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('the words of the index with their entries, the index left as it was', () => {
    const vault = path.join(dir, 'vault');
    fs.mkdirSync(path.join(vault, 'Lessons/2025'), { recursive: true });
    fs.writeFileSync(path.join(vault, 'Lessons/2025/2025-07.md'), LESSON);
    const indexFile = path.join(dir, 'index.db');
    const db = openDb(indexFile);
    indexVault(db, vault);
    db.close();
    const before = fs.readFileSync(indexFile);

    const words = loadNoteWords(indexFile, ref);

    expect(words).toHaveLength(3);
    expect(words).toEqual(expect.arrayContaining([
      { term: '私', reading: 'わたし', occurrences: 1, seq: SEQ_WATASHI },
      { term: '親切な', reading: 'しんせつな', occurrences: 1, seq: SEQ_SHINSETSU },
      { term: 'やさしい', reading: null, occurrences: 1, seq: null },
    ]));
    expect(fs.readFileSync(indexFile).equals(before)).toBe(true);
  });
});

describe('matchSpelling', () => {
  const notes: NoteWord[] = [
    { term: '私', reading: 'わたし', occurrences: 3, seq: 1 }, { term: '親切な', reading: 'しんせつな', occurrences: 2, seq: 2 },
    { term: 'やさしい', reading: null, occurrences: 1, seq: null }, { term: '鹿', reading: 'しか', occurrences: 1, seq: 5 },
    { term: '浴びる', reading: 'あびる', occurrences: 1, seq: 6 }, { term: '子供', reading: 'こども', occurrences: 4, seq: 7 }, { term: '子ども', reading: 'こども', occurrences: 1, seq: 7 },
  ];
  const seqs: Record<string, number | null> = { わたし: 1, 親切: 2, 易しい: 3, '～しか': null, ナイフ: 9, 子どもたち: 8, こども: 7 };
  const seqOf = (l: Line) => seqs[l.term] ?? null;
  const m = (term: string, reading: string | null) => matchSpelling({ term, reading, gloss: 'g' }, notes, seqOf);

  test('takes the spelling of the notes', () => {
    expect(m('わたし', null)).toEqual({ line: { term: '私', reading: 'わたし', gloss: 'g' }, from: 'わたし' });
    expect(m('親切', 'しんせつ［な］')).toEqual({ line: { term: '親切な', reading: 'しんせつな', gloss: 'g' }, from: '親切' });
  });

  test('takes the spelling seen most', () => {
    expect(m('こども', null).line).toEqual({ term: '子供', reading: 'こども', gloss: 'g' });
  });

  test.each([
    ['the note word is undecided', '易しい', 'やさしい'],
    ['this side is undecided', '～しか', null],
    ['not in the notes', 'ナイフ', null],
    ['already spelled as the notes spell it', '浴びる', '［シャワーを～］あびる'],
    ['same spelling', '私', 'わたくし'],
  ])('changes nothing: %s', (_why, term, reading) => {
    expect(m(term, reading)).toEqual({ line: { term, reading, gloss: 'g' }, from: null });
  });

  const one = (line: Line, ...words: NoteWord[]) => matchSpelling(line, words, () => 1).line;
  const word = (term: string, reading: string | null, occurrences = 1): NoteWord => ({ term, reading, occurrences, seq: 1 });

  test('a tie goes to the smaller term', () => {
    expect(one({ term: 'こども', reading: null, gloss: 'g' }, word('子供', 'こども'), word('子ども', 'こども')).term).toBe('子ども');
  });

  test('keeps a leading ［…］ group', () => {
    expect(one({ term: '喫う', reading: '［たばこを～］すう', gloss: 'g' }, word('吸う', 'すう')))
      .toEqual({ term: '吸う', reading: '［たばこを～］すう', gloss: 'g' });
  });

  test('reads a new spelling by the old kana term, adding the な of the notes', () => {
    expect(one({ term: 'きれい', reading: null, gloss: 'g' }, word('綺麗な', 'きれい')))
      .toEqual({ term: '綺麗な', reading: 'きれいな', gloss: 'g' });
  });

  test('gives a kana spelling no reading', () => {
    expect(one({ term: '林檎', reading: 'りんご', gloss: 'g' }, word('りんご', null)))
      .toEqual({ term: 'りんご', reading: null, gloss: 'g' });
  });

  test('leaves a word the matcher cannot decide, even beside an undecided note word read the same', () => {
    const line = { term: '易しい', reading: 'やさしい', gloss: 'g' };
    const undecided: NoteWord = { term: 'やさしい', reading: null, occurrences: 1, seq: null };
    expect(matchSpelling(line, [undecided], () => null)).toEqual({ line, from: null });
  });

  test.each([
    ['a kanji spelling ending in な', word('綺麗な', 'きれいな'), '綺麗な', 'きれいな'],
    ['a kanji spelling without な', word('綺麗', 'きれい'), '綺麗', 'きれい［な］'],
    ['a kana spelling', word('きれいな', null), 'きれいな', null],
  ])('reads a kana term without its ［…］ group: %s', (_why, note, term, reading) => {
    expect(matchSpelling({ term: 'きれい［な］', reading: null, gloss: 'g' }, [note], () => 1))
      .toEqual({ line: { term, reading, gloss: 'g' }, from: 'きれい［な］' });
  });

  test('the ［…］ group alone does not make a new spelling', () => {
    const line = { term: 'きれい［な］', reading: null, gloss: 'g' };
    expect(one(line, word('きれい', null))).toEqual(line);
  });

  test('keeps a leading ［…］ group for a kana spelling', () => {
    expect(matchSpelling({ term: '浴びる', reading: '［シャワーを～］あびる', gloss: 'g' }, [word('あびる', null)], () => 1))
      .toEqual({ line: { term: '［シャワーを～］あびる', reading: null, gloss: 'g' }, from: '浴びる' });
  });

  test('a kana line re-spelled to another kana spelling keeps its note', () => {
    expect(matchSpelling({ term: '［～が］きれい［な］', reading: null, gloss: 'g' }, [{ term: 'きれいな', reading: null, occurrences: 1, seq: 50 }], () => 50))
      .toEqual({ line: { term: '［～が］きれいな', reading: null, gloss: 'g' }, from: '［～が］きれい［な］' });
  });

  test('a kana spelling keeps both the context note and the ［な］', () => {
    expect(matchSpelling({ term: '大変', reading: '［～は］たいへん［な］', gloss: 'g' }, [{ term: 'たいへん', reading: null, occurrences: 3, seq: 21 }], () => 21))
      .toEqual({ line: { term: '［～は］たいへん［な］', reading: null, gloss: 'g' }, from: '大変' });
  });

  test('a kana line with a note, spelled in kanji by the notes, is read by the note and the old kana', () => {
    expect(matchSpelling({ term: '［かぜを～］ひく', reading: null, gloss: 'catch [a cold]' }, [{ term: '引く', reading: 'ひく', occurrences: 4, seq: 51 }], () => 51))
      .toEqual({ line: { term: '引く', reading: '［かぜを～］ひく', gloss: 'catch [a cold]' }, from: '［かぜを～］ひく' });
  });

  test('a kana line with a note whose kana the notes already have is unchanged', () => {
    const line = { term: '［電話を～］かける', reading: null, gloss: 'g' };
    expect(matchSpelling(line, [{ term: 'かける', reading: null, occurrences: 9, seq: 50 }], () => 50)).toEqual({ line, from: null });
  });

  test.each(['私［x］', '私（わたし）', '私 たち'])('does not take the spelling %s', (term) => {
    const line = { term: 'わたし', reading: null, gloss: 'g' };
    expect(one(line, word(term, 'わたし'))).toEqual(line);
  });

  test('ignores a note word\'s final な only for a な-adjective line', () => {
    const himaNotes: NoteWord[] = [{ term: '暇な', reading: 'ひまな', occurrences: 2, seq: 20 }];
    const seq20 = () => 20;
    expect(matchSpelling({ term: '暇', reading: 'ひま', gloss: 'free time' }, himaNotes, seq20).from).toBeNull();
    expect(matchSpelling({ term: '暇', reading: 'ひま［な］', gloss: 'free' }, himaNotes, seq20))
      .toEqual({ line: { term: '暇な', reading: 'ひまな', gloss: 'free' }, from: '暇' });
  });

  test('a な-adjective keeps its ［な］ when the notes spell it in kana', () => {
    const taihenNotes: NoteWord[] = [{ term: 'たいへん', reading: null, occurrences: 3, seq: 21 }];
    expect(matchSpelling({ term: '大変', reading: 'たいへん［な］', gloss: 'hard' }, taihenNotes, () => 21))
      .toEqual({ line: { term: 'たいへん［な］', reading: null, gloss: 'hard' }, from: '大変' });
  });

});
