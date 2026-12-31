import { beforeAll, describe, expect, test } from 'vitest';
import type { DictEntry } from '../types.js';
import { parseJmdict } from './jmdict.js';
import { JMDICT_XML } from '../../../tests/dictFixture.js';

const one = async function* (s: string) { yield s; };
const chunked = async function* (s: string, size: number) {
  for (let i = 0; i < s.length; i += size) yield s.slice(i, i + size);
};

const run = async (src: AsyncIterable<string>) => {
  const entries: DictEntry[] = [];
  const r = await parseJmdict(src, (e) => entries.push(e));
  return { r, by: (seq: number) => entries.find((e) => e.seq === seq)!, entries };
};

describe('parseJmdict', () => {
  let result: Awaited<ReturnType<typeof run>>;

  beforeAll(async () => {
    result = await run(one(JMDICT_XML));
  });

  test('reports the file date, the tag table and the entry count', () => {
    const { r } = result;
    expect(r.created).toBe('2026-12-01');
    expect(r.count).toBe(17);
    expect(r.tags.get('v1')).toBe('Ichidan verb');
    expect(r.tags.size).toBe(15);
  });

  test('reads written forms and readings with their tags', () => {
    const e = result.by(1000010);
    expect(e.kanji.map((k) => k.text)).toEqual(['引き出し', '引出し', '抽き出し', '抽斗', '引きだし']);
    expect(e.kanji[0].pri).toEqual(['ichi1', 'news1']);
    expect(e.kanji[2].info).toEqual(['rK']);
    expect(e.kanji[4].info).toEqual(['sK']);
    expect(e.readings[1]).toMatchObject({ text: 'ひきいだし', restr: ['抽斗'], noKanji: false });
  });

  test('gives a sense with no part of speech the one before it', () => {
    const e = result.by(1000010);
    expect(e.senses.map((s) => s.pos)).toEqual([['n'], ['n'], ['n']]);
    expect(e.senses[2].gloss[0].text).toBe('variety of knowledge and experience useful for handling things impromptu');
  });

  test('reads the details of a sense', () => {
    const { by } = result;
    expect(by(1000150).senses[0]).toMatchObject({ stagk: ['閉める'], pos: ['v1', 'vt'], ant: ['開ける'] });
    expect(by(1000150).senses[1]).toMatchObject({ xref: ['結ぶ'], info: ['of a belt, tie, etc.'] });
    expect(by(1000110).senses[0]).toMatchObject({ misc: ['uk'], field: ['food'], lsource: [{ lang: 'chi', text: '拉麺' }] });
    expect(by(1000160).senses[2].gloss).toEqual([{ text: 'stage left', type: 'expl' }]);
    expect(by(1000170)).toMatchObject({ kanji: [], senses: [{ pos: ['int'], dial: ['ksb'] }] });
  });

  test('keeps tags as codes, never their descriptions', () => {
    expect(JSON.stringify(result.entries)).not.toMatch(/Ichidan|futsuumeishi|search-only|Kansai-ben/);
  });

  test('gives the same entries when the file arrives in small pieces', async () => {
    const pieces = await run(chunked(JMDICT_XML, 7));
    expect(pieces.entries).toEqual(result.entries);
    expect(pieces.r).toEqual(result.r);
  });

  test('rejects a document cut off inside an entry', async () => {
    const cut = JMDICT_XML.slice(0, JMDICT_XML.indexOf('<gloss>paper</gloss>'));
    await expect(run(one(cut))).rejects.toThrow();
  });
});
