import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { makeFixtureReference } from '../../tests/dictFixture.js';
import { matchWord, type MatchResult } from './match.js';
import { candidatePayload, entryPayload, hasOwnExample, kanjiPayload, wordReference } from './present.js';
import { openReference, type Reference, type StoredLink } from './reference.js';
import type { DictEntry, DictSense } from './types.js';

let dir: string;
let ref: Reference;

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-present-'));
  ref = openReference(await makeFixtureReference(dir), null)!;
});

afterAll(() => {
  ref.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

function p(term: string, reading: string | null, gloss: string, withExample = true) {
  return entryPayload(ref, matchWord(ref, { term, reading, gloss }), withExample);
}

function candidates(term: string, reading: string | null, gloss: string, choice?: number | null) {
  return candidatePayload(matchWord(ref, { term, reading, gloss }, choice));
}

describe('entryPayload', () => {
  test('sends the entry of a word matched through its written form', () => {
    const d = p('引き出し', 'ひきだし', 'drawer')!;
    expect(d).toMatchObject({ seq: 1000010, common: true, readingsAreAll: false, spelling: null });
    expect(d.senses).toHaveLength(3);
    expect(d.senses[0]).toEqual({ pos: ['n'], glosses: ['drawer'], field: [], misc: [], dial: [], notes: [] });
    // No search-only form, and not the word's own.
    expect(d.alsoWritten).toEqual([
      { text: '引出し', info: [] }, { text: '抽き出し', info: ['rK'] }, { text: '抽斗', info: ['rK'] },
    ]);
    // ひきいだし does not apply to 引き出し.
    expect(d.alsoRead).toEqual([]);
  });

  test('is null when no entry was settled on', () => {
    expect(p('たべもの', null, 'food')).toBeNull();
    expect(p('かみ', null, 'paper, hair')).toBeNull();
  });

  test('is common only when the matched form is', () => {
    expect(p('引出し', 'ひきだし', 'drawer')).toMatchObject({ common: false });
  });

  test('lists every reading when the word has none, or one the entry lacks', () => {
    const all = { readingsAreAll: true, alsoRead: [{ text: 'ひきだし', info: [] }, { text: 'ひきいだし', info: [] }] };
    expect(p('抽斗', null, 'drawer')).toMatchObject(all);
    expect(p('抽斗', 'ちゅうと', 'drawer')).toMatchObject(all);
  });

  test('leaves out written forms the reading does not apply to', () => {
    expect(p('抽斗', 'ひきいだし', 'drawer')!.alsoWritten).toEqual([]);
  });

  test('leaves out senses kept for another written form', () => {
    expect(p('閉める', 'しめる', 'to close')!.senses.map((s) => s.glosses)).toEqual([['to close', 'to shut']]);
    expect(p('締める', 'しめる', 'to tie')!.senses[0])
      .toMatchObject({ glosses: ['to tie', 'to fasten'], notes: ['of a belt, tie, etc.'] });
    // A kana word has no written form to compare.
    expect(p('しめる', null, 'to close')!.senses).toHaveLength(2);
  });

  test('leaves out senses kept for another reading', () => {
    expect(p('上手', 'じょうず', 'good at')).toMatchObject({
      senses: [{ glosses: ['skillful', 'good (at)'] }], alsoRead: [{ text: 'うわて' }, { text: 'かみて' }],
    });
    expect(p('上手', null, 'good at')!.senses).toHaveLength(3);
  });

  test('sends the entry of a word matched through a reading', () => {
    expect(p('かみ', null, 'paper'))
      .toMatchObject({ seq: 1000020, alsoWritten: [{ text: '紙', info: [] }], alsoRead: [], readingsAreAll: false });
    expect(p('ラーメン', null, 'ramen')!.senses[0]).toMatchObject({ misc: ['uk'], field: ['food'] });
  });

  test('lists the reading of an entry found through a folded reading', () => {
    expect(p('らーめん', null, 'ramen')).toMatchObject({
      seq: 1000110, readingsAreAll: false, alsoRead: [{ text: 'ラーメン' }], alsoWritten: [{ text: '拉麺' }, { text: '老麺' }],
    });
  });

  test('gives the dictionary spelling of a shortened word', () => {
    expect(p('勉強する', 'べんきょうする', 'to study'))
      .toMatchObject({ seq: 1000080, spelling: { form: '勉強', reading: 'べんきょう' } });
    expect(p('勉強する', null, 'to study')!.spelling).toEqual({ form: '勉強', reading: 'べんきょう' });
    // A form that is itself a reading has no second one.
    expect(p('べんきょうする', null, 'to study')!.spelling).toEqual({ form: 'べんきょう', reading: null });
  });
});

describe('the forms', () => {
  const form = (text: string) => ({ text, info: [], pri: [] });
  const sense = (pos: string[]): DictSense =>
    ({ pos, stagk: [], stagr: [], gloss: [{ text: 'x' }], field: [], misc: [], dial: [], info: [], xref: [], ant: [], lsource: [] });
  /** A match on an entry made by hand, for classes the fixture has no word of. */
  function matched(entry: DictEntry, noted: string, reading: string | null): MatchResult {
    const candidate = { entry, form: noted, kind: 'k' as const, common: true };
    return { outcome: 'auto', entry, matched: candidate, candidates: [candidate], shortened: false, written: noted, form: noted, reading };
  }
  const KURU: DictEntry = {
    seq: 1, kanji: [form('来る')],
    readings: [{ ...form('きたる'), restr: ['来たる'], noKanji: false }, { ...form('くる'), restr: [], noKanji: false }],
    senses: [sense(['vk', 'vi'])],
  };

  test('a verb, an adjective and a noun noted with する get their table', () => {
    expect(p('気付く', 'きづく', 'to notice')!.forms![3]).toEqual({
      row: 'te', affirmative: { text: '気付いて', reading: null }, negative: { text: '気付かなくて', reading: null },
    });
    expect(p('閉める', 'しめる', 'to close')!.forms).toHaveLength(11);
    expect(p('上手', 'じょうず', 'good at')!.forms!.map((r) => r.affirmative.text)).toEqual(['上手だ', '上手だった', '上手で', '上手なら', '上手に']);
    expect(p('勉強する', 'べんきょうする', 'to study')!.forms![0].affirmative.text).toBe('勉強する');
    expect(p('静かな', null, 'quiet')!.forms![0].affirmative.text).toBe('静かだ');
  });
  test('a noun gets none', () => {
    expect(p('引き出し', 'ひきだし', 'drawer')!.forms).toBeNull();
    expect(p('勉強', 'べんきょう', 'study')!.forms).toBeNull();
  });
  test('the class comes from the first sense the page shows, not the first of the entry', () => {
    // Read かみて, 上手 shows only its noun sense; read じょうず or with no reading, the な-adjective one comes first.
    expect(p('上手', 'かみて', 'stage')!.forms).toBeNull();
    expect(p('上手', null, 'good at')!.forms).toHaveLength(5);
  });
  test('the reading a table needs is the own one, else the first of the entry that applies to the form', () => {
    expect(entryPayload(ref, matched(KURU, '来る', 'くる'), false)!.forms![0].affirmative).toEqual({ text: '来る', reading: 'くる' });
    // きたる is kept for another written form, so the first that applies is くる.
    expect(entryPayload(ref, matched(KURU, '来る', null), false)!.forms![2].affirmative).toEqual({ text: '来た', reading: 'きた' });
    const unread = { ...KURU, readings: [KURU.readings[0]] };
    expect(entryPayload(ref, matched(unread, '来る', null), false)!.forms).toBeNull();
  });
  test('the own reading is used over the first of the entry', () => {
    const II: DictEntry = {
      seq: 2, kanji: [form('良い')],
      readings: ['よい', 'いい'].map((text) => ({ ...form(text), restr: [], noKanji: false })),
      senses: [sense(['adj-ix'])],
    };
    // Built with よい the cells carry no reading; only the own いい gives them one.
    expect(entryPayload(ref, matched(II, '良い', 'いい'), false)!.forms![0].affirmative).toEqual({ text: '良い', reading: 'いい' });
    expect(entryPayload(ref, matched(II, '良い', null), false)!.forms![0].affirmative).toEqual({ text: '良い', reading: null });
  });
});

describe('a noun noted with します', () => {
  const form = (text: string) => ({ text, info: [], pri: [] });
  const entry = (seq: number, written: string, read: string, pos: string[]): DictEntry => ({
    seq, kanji: [form(written)], readings: [{ ...form(read), restr: [], noKanji: false }],
    senses: [{ pos, stagk: [], stagr: [], gloss: [{ text: 'x' }], field: [], misc: [], dial: [], info: [], xref: [], ant: [], lsource: [] }],
  });
  /**
   * 供 has a する verb of its own, filed as special; 愛用 has none. すご, 引越 and 指示 each have a す-verb
   * spelled or read like the noun with す; only 指示す is read unlike it.
   */
  const entries = [
    entry(9000001, '供', 'きょう', ['n', 'vs']),
    entry(9000002, '供する', 'きょうする', ['vs-s', 'vt']),
    entry(9000003, '愛用', 'あいよう', ['n', 'vs']),
    entry(9000004, '凄', 'すご', ['n', 'vs']),
    entry(9000005, '過ごす', 'すごす', ['v5s', 'vt']),
    entry(9000006, '引越', 'ひっこし', ['n', 'vs']),
    entry(9000007, '引越す', 'ひっこす', ['v5s', 'vi']),
    entry(9000008, '指示', 'しじ', ['n', 'vs']),
    entry(9000009, '指示す', 'さししめす', ['v5s', 'vt']),
  ];
  const stub = {
    seqsByText: (text: string, kind: string) =>
      entries.filter((e) => (kind === 'k' ? e.kanji : e.readings).some((f) => f.text === text)).map((e) => e.seq),
    seqsByFoldedReading: () => [],
    entry: (seq: number) => entries.find((e) => e.seq === seq) ?? null,
    links: () => [],
  } as unknown as Reference;
  const payload = (term: string) => entryPayload(stub, matchWord(stub, { term, reading: null, gloss: 'x' }), false)!;

  test('gets no table when that verb has its own entry that is not a plain する-verb', () => {
    expect(payload('供します')).toMatchObject({ seq: 9000001, spelling: { form: '供', reading: 'きょう' }, forms: null });
  });
  test('gets the する table when there is no such entry', () => {
    expect(payload('愛用します').forms![0].affirmative.text).toBe('愛用する');
  });
  test('gets no table when that verb is found only through its reading', () => {
    expect(payload('きょうします')).toMatchObject({ seq: 9000001, forms: null });
  });
  test('gets no table when it is written in kana and may be a polite す-verb', () => {
    expect(payload('すごします')).toMatchObject({ seq: 9000004, spelling: { form: 'すご' }, forms: null });
  });
  test('gets no table when the noun is read as the す-verb stem', () => {
    expect(payload('引越します')).toMatchObject({ seq: 9000006, forms: null });
  });
  test('keeps its table when the す-verb spelled like it is read otherwise', () => {
    expect(payload('指示します').forms![0].affirmative.text).toBe('指示する');
  });
});

describe('the example', () => {
  test('comes from the own written form, then from another one', () => {
    const drawer = { ja: 'きれいなタオルは引き出しにありますよ。', en: 'The clean towels are in the drawer.' };
    expect(p('引き出し', 'ひきだし', 'drawer')!.example).toEqual(drawer);
    expect(p('引出し', 'ひきだし', 'drawer')!.example).toEqual(drawer);
    expect(p('かみ', null, 'paper')!.example).toMatchObject({ ja: '引き出しの中に紙があります。' });
  });

  test('is left out when it is not wanted', () => {
    expect(p('引き出し', 'ひきだし', 'drawer', false)!.example).toBeNull();
  });

  test('comes from a reading when the entry has no kanji', () => {
    expect(p('テレビ', null, 'television')!.example).toEqual({ ja: 'テレビを見ます。', en: 'I watch television.' });
  });

  test('is not used when it names a reading the entry lacks', () => {
    expect(p('辛い', 'からい', 'spicy')!.example).toMatchObject({ ja: 'このカレーは辛い。' });
    expect(p('辛い', 'つらい', 'painful')!.example).toBeNull();
  });

  test('is not taken from a written form the reading does not apply to', () => {
    expect(p('抽斗', 'ひきいだし', 'drawer')!.example).toBeNull();
    expect(p('抽斗', null, 'drawer')!.example).toMatchObject({ ja: 'きれいなタオルは引き出しにありますよ。' });
  });

  /** The example of a fixture word when the only stored links are `links`. */
  function exampleWith(term: string, reading: string | null, gloss: string, links: Partial<StoredLink>[]) {
    const stored = links.map((l) => ({ headword: '', reading: null, seq: null, checked: false, ja: '', en: '', ...l }));
    const stub = { links: (headword: string) => stored.filter((l) => l.headword === headword) } as unknown as Reference;
    return entryPayload(stub, matchWord(ref, { term, reading, gloss }), true)!.example;
  }

  test('is not taken from a written form that only a trimmed sense applies to', () => {
    expect(exampleWith('締める', 'しめる', 'to tie', [{ headword: '閉める', ja: '一', en: 'one' }])).toBeNull();
    expect(exampleWith('締める', 'しめる', 'to tie', [{ headword: '締める', ja: '一', en: 'one' }]))
      .toEqual({ ja: '一', en: 'one' });
  });

  test('is not used when it names a reading other than the own one', () => {
    const other = { headword: '上手', reading: 'じょうず', ja: '一', en: 'one' };
    const own = { headword: '上手', reading: 'かみて', ja: '二', en: 'two' };
    const plain = { headword: '上手', ja: '三', en: 'three' };
    expect(exampleWith('上手', 'かみて', 'stage', [other, own])).toEqual({ ja: '二', en: 'two' });
    expect(exampleWith('上手', 'かみて', 'stage', [other])).toBeNull();
    expect(exampleWith('上手', 'かみて', 'stage', [plain])).toEqual({ ja: '三', en: 'three' });
    // Without a reading of its own, any of the entry's will do.
    expect(exampleWith('上手', null, 'stage', [other])).toEqual({ ja: '一', en: 'one' });
  });

  test('compares the reading a link names with katakana folded', () => {
    expect(exampleWith('上手', 'かみて', 'stage', [{ headword: '上手', reading: 'カミテ', ja: '一', en: 'one' }]))
      .toEqual({ ja: '一', en: 'one' });
  });

  test('is not used when it names another entry', () => {
    expect(exampleWith('引き出し', 'ひきだし', 'drawer', [
      { headword: '引き出し', seq: 1000020, ja: '一', en: 'one' },
      { headword: '引き出し', seq: 1000010, ja: '二', en: 'two' },
    ])).toEqual({ ja: '二', en: 'two' });
  });
});

describe('candidatePayload', () => {
  test('sends every candidate of an ambiguous word, common ones first', () => {
    const c = candidates('かみ', null, 'paper, hair');
    expect(c.map((x) => x.seq)).toEqual([1000020, 1000030, 1000040, 1000050]);
    expect(c[0]).toEqual({
      seq: 1000020, headword: '紙', reading: 'かみ', common: true, pos: ['n'], senses: [['paper']], senseCount: 1,
    });
    expect(c[3]).toMatchObject({ headword: '加味', common: false, pos: ['n', 'vs', 'vt'] });
  });

  test('gives each candidate its own reading when the word has none', () => {
    expect(candidates('辛い', null, 'tough').map((x) => [x.headword, x.reading]))
      .toEqual([['辛い', 'からい'], ['辛い', 'つらい']]);
  });

  test('is sent for a chosen or dismissed word, and not for one matched by itself', () => {
    expect(candidates('かみ', null, 'paper, hair', 1000030)).toHaveLength(4);
    expect(candidates('かみ', null, 'paper, hair', null)).toHaveLength(4);
    expect(candidates('引き出し', 'ひきだし', 'drawer')).toEqual([]);
    expect(candidates('たべもの', null, 'food')).toEqual([]);
  });
});

describe('a reading the dictionary writes in katakana', () => {
  const form = (text: string) => ({ text, info: [], pri: [] });
  const reading = (text: string) => ({ ...form(text), restr: [], noKanji: false });
  const sense = (gloss: string, kept: Partial<DictSense> = {}): DictSense => ({
    pos: ['n'], stagk: [], stagr: [], gloss: [{ text: gloss }], field: [], misc: [], dial: [], info: [],
    xref: [], ant: [], lsource: [], ...kept,
  });
  /** An invented entry written 仮語 or 仮後, each reading having a sense of its own. */
  const entry = (seq: number, readings: string[], senses: DictSense[]): DictEntry =>
    ({ seq, kanji: [form('仮語'), form('仮後')], readings: readings.map(reading), senses });

  /** 仮語（かご） matched against `entries` alone. */
  function matched(entries: DictEntry[], gloss: string) {
    const stub = {
      seqsByText: (text: string, kind: string) => (kind === 'k' && text === '仮語' ? entries.map((e) => e.seq) : []),
      entry: (seq: number) => entries.find((e) => e.seq === seq) ?? null,
      links: () => [],
    } as unknown as Reference;
    return { stub, m: matchWord(stub, { term: '仮語', reading: 'かご', gloss }) };
  }

  function payload(readings: string[]) {
    const { stub, m } = matched([entry(9000010, readings, [
      sense('first', { stagr: ['カゴ'] }), sense('second', { stagr: ['ケゴ'] }), sense('third', { stagr: ['かご'] }),
    ])], 'first');
    return entryPayload(stub, m, true)!;
  }

  test('is the own reading of a word noted in hiragana, so senses kept for another one are left out', () => {
    const d = payload(['ケゴ', 'カゴ']);
    expect(d.senses.map((s) => s.glosses)).toEqual([['first']]);
    expect(d.readingsAreAll).toBe(false);
  });

  test('is still listed under "Also read", by decision: no other row shows the katakana spelling', () => {
    expect(payload(['ケゴ', 'カゴ']).alsoRead.map((r) => r.text)).toEqual(['ケゴ', 'カゴ']);
  });

  test('gives way to the same reading in hiragana', () => {
    const d = payload(['カゴ', 'かご']);
    expect(d.senses.map((s) => s.glosses)).toEqual([['third']]);
    expect(d.alsoRead.map((r) => r.text)).toEqual(['カゴ']);
  });

  test('trims a candidate to the senses of the own form and reading', () => {
    const { m } = matched([
      entry(9000010, ['ケゴ', 'カゴ'], [
        sense('one', { pos: ['vs'], stagk: ['仮後'] }), sense('two', { pos: ['vt'], stagr: ['ケゴ'] }),
        sense('three', { pos: ['adj-na'], stagk: ['仮語'], stagr: ['カゴ'] }), sense('four'),
      ]),
      entry(9000020, ['かご'], [sense('five', { stagk: ['仮後'] }), sense('six', { pos: ['int'] })]),
    ], 'unlike any');
    expect(m.outcome).toBe('ambiguous');
    expect(candidatePayload(m)).toMatchObject([
      { seq: 9000010, reading: 'カゴ', pos: ['adj-na'], senses: [['three'], ['four']], senseCount: 2 },
      { seq: 9000020, reading: 'かご', pos: ['int'], senses: [['six']], senseCount: 1 },
    ]);
  });
});

describe('kanjiPayload', () => {
  test('sends the kanji of the written form in order', () => {
    expect(kanjiPayload(ref, '引き出し', () => [])).toEqual([
      { literal: '引', meanings: ['pull', 'tug', 'jerk'], kun: ['ひ.く', 'ひ.ける'], on: ['イン'], strokes: 4, grade: 2, parts: ['｜', '弓'], words: [] },
      { literal: '出', meanings: ['exit', 'leave'], kun: ['で.る', '-で', 'だ.す', '-だ.す', 'い.でる', 'い.だす'], on: ['シュツ', 'スイ'], strokes: 5, grade: 1, parts: ['｜', '山', '凵'], words: [] },
    ]);
  });

  test('leaves out a part equal to the kanji', () => {
    expect(kanjiPayload(ref, '辛い', () => [])[0].parts).toEqual(['立', '十']);
  });

  test('sends each kanji once, skips unknown characters and takes the first stroke count', () => {
    expect(kanjiPayload(ref, '亘々亘', () => [])).toMatchObject([{ literal: '亘', strokes: 6, grade: 9, parts: [] }]);
    expect(kanjiPayload(ref, 'かみ', () => [])).toEqual([]);
  });

  test('gives each kanji the words the lookup finds for it', () => {
    const asked: string[] = [];
    const word = (normTerm: string) => ({
      normTerm, term: normTerm, reading: null, gloss: null, kind: 'vocab', occurrenceCount: 1, lessonCount: 1, sources: [], score: 0,
    });
    const sent = kanjiPayload(ref, '引き出し', (kanji) => {
      asked.push(kanji);
      return kanji === '出' ? [word('出口')] : [];
    });
    expect(asked).toEqual(['引', '出']);
    expect(sent.map((k) => k.words.map((w) => w.normTerm))).toEqual([[], ['出口']]);
  });
});

describe('hasOwnExample', () => {
  test('counts a nested line, a sentence and a nested mention', () => {
    expect(hasOwnExample([{ children: [{}] }], [])).toBe(true);
    expect(hasOwnExample([{ children: [] }], [{ kind: 'sentence', parent_id: null }])).toBe(true);
    expect(hasOwnExample([{ children: [] }], [{ kind: 'vocab', parent_id: 7 }])).toBe(true);
  });

  test('does not count a top-level vocabulary or grammar line', () => {
    expect(hasOwnExample([{ children: [] }], [{ kind: 'vocab', parent_id: null }, { kind: 'grammar', parent_id: null }]))
      .toBe(false);
    expect(hasOwnExample([{}], [])).toBe(false);
  });
});

describe('wordReference', () => {
  test('sends candidates and no entry for an ambiguous word', () => {
    const word = { term: 'かみ', reading: null, gloss: 'paper, hair' };
    const sent = wordReference(ref, word, undefined, false, () => []);
    expect(sent).toMatchObject({ match: 'ambiguous', dictionary: null, kanji: [] });
    expect(sent.candidates).toHaveLength(4);
    expect(wordReference(ref, word, 1000030, false, () => [])).toMatchObject({ match: 'chosen', dictionary: { seq: 1000030 } });
  });

  test('sends no example when the notes hold one', () => {
    expect(wordReference(ref, { term: '紙', reading: 'かみ', gloss: 'paper' }, undefined, true, () => []))
      .toMatchObject({ match: 'auto', dictionary: { seq: 1000020, example: null }, candidates: [], kanji: [{ literal: '紙' }] });
  });

  test('takes the kanji from the whole written form, with or without an entry', () => {
    expect(wordReference(ref, { term: '紙休する', reading: null, gloss: null }, undefined, false, () => []))
      .toMatchObject({ match: 'none', dictionary: null, candidates: [], kanji: [{ literal: '紙' }, { literal: '休' }] });
  });
});
