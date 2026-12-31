import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { makeFixtureReference } from '../../tests/dictFixture.js';
import { matchWord, meaningWords, writtenForm, type MatchResult } from './match.js';
import { openReference, type Reference } from './reference.js';

let dir: string;
let ref: Reference;

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-match-'));
  ref = openReference(await makeFixtureReference(dir), null)!;
});

afterAll(() => {
  ref.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

function m(term: string, reading: string | null, gloss: string | null, choice?: number | null): MatchResult {
  return matchWord(ref, { term, reading, gloss }, choice);
}

const seqs = (result: MatchResult) => result.candidates.map((c) => c.entry.seq);

describe('writtenForm', () => {
  test.each([
    ['上手（じょうず）', '上手'],
    ['〜［お］上手（じょうず） ', '上手'],
    ['〜 倍 ～ ', '倍'],
    ['お　茶', 'お茶'],
    ['〜', ''],
    ['［な］', ''],
    ['（かな）', ''],
  ])('%s', (term, written) => expect(writtenForm(term)).toBe(written));
});

describe('meaningWords', () => {
  test('drops part-of-speech codes, short and filler words, and endings', () => {
    expect([...meaningWords('*n.* drawers and the closing of things')]).toEqual(['drawer', 'clos', 'thing']);
  });
  test('drops a code only when it is written as one', () => {
    expect([...meaningWords('Part of a number adv. ◎')]).toEqual(['part', 'number']);
  });
  test('keeps an ending when fewer than three letters would remain', () => {
    expect([...meaningWords('red bus king')]).toEqual(['red', 'bus', 'king']);
  });
  test('skips an ending that would leave fewer than three letters and tries the next', () => {
    expect([...meaningWords('uses buses gas does bed')]).toEqual(['use', 'bus', 'gas', 'doe', 'bed']);
  });
  test('nothing without a meaning', () => expect(meaningWords(null).size).toBe(0));
});

describe('candidates', () => {
  test('a written form with kanji', () => {
    expect(m('引き出し', 'ひきだし', 'drawer')).toMatchObject({
      outcome: 'auto', entry: { seq: 1000010 }, matched: { form: '引き出し', kind: 'k', common: true },
      shortened: false, written: '引き出し', form: '引き出し', reading: 'ひきだし',
    });
  });

  test('the reading narrows, unless no candidate has it', () => {
    expect(m('辛い', 'からい', 'x')).toMatchObject({ outcome: 'auto', entry: { seq: 1000060 } });
    expect(m('辛い', 'カライ', 'x')).toMatchObject({ outcome: 'auto', entry: { seq: 1000060 } });
    expect(seqs(m('辛い', 'にがい', 'tough'))).toEqual([1000060, 1000070]);
  });

  test('a written form without kanji', () => {
    expect(m('テレビ', null, 'television')).toMatchObject({ outcome: 'auto', entry: { seq: 1000100 }, matched: { kind: 'r' } });
    expect(m('Ｔシャツ', null, 'shirt')).toMatchObject({ outcome: 'auto', entry: { seq: 1000140 }, matched: { kind: 'k' } });
  });

  test('katakana is folded on both sides when nothing matches exactly', () => {
    expect(m('らーめん', null, 'ramen')).toMatchObject({
      outcome: 'auto', entry: { seq: 1000110 }, matched: { form: 'ラーメン', kind: 'r', common: true }, form: 'らーめん',
    });
  });

  test('common first, then ascending seq', () => {
    const result = m('かみ', null, 'paper, hair');
    expect(seqs(result)).toEqual([1000020, 1000030, 1000040, 1000050]);
    expect(result.candidates.map((c) => c.common)).toEqual([true, true, true, false]);
  });

  test('a search-only match counts only when there is no other', () => {
    const result = m('気づく', 'きづく', 'to notice');
    expect(result).toMatchObject({ outcome: 'auto', entry: { seq: 1000120 } });
    expect(seqs(result)).toEqual([1000120]);
    expect(m('引きだし', null, 'drawer')).toMatchObject({ outcome: 'auto', entry: { seq: 1000010 } });
  });

  test('no candidate', () => {
    expect(m('たべもの', null, 'food')).toMatchObject({ outcome: 'none', entry: null, matched: null, candidates: [] });
  });

  test.each(['〜', '［な］', '（かな）', '〜する', '〜します', '〜な'])('%s never looks up an empty form', (term) => {
    const byText = vi.spyOn(ref, 'seqsByText');
    const byFold = vi.spyOn(ref, 'seqsByFoldedReading');
    try {
      expect(m(term, null, 'x')).toMatchObject({ outcome: 'none', candidates: [] });
      expect(byText.mock.calls.map(([text]) => text)).not.toContain('');
      expect(byFold.mock.calls.map(([fold]) => fold)).not.toContain('');
    } finally {
      byText.mockRestore();
      byFold.mockRestore();
    }
  });
});

describe('choosing', () => {
  test('the most shared meaning words win', () => {
    expect(m('辛い', null, 'spicy food')).toMatchObject({ outcome: 'auto', entry: { seq: 1000060 } });
    expect(m('かみ', null, 'paper')).toMatchObject({ outcome: 'auto', entry: { seq: 1000020 } });
  });

  test('no shared word means no entry', () => {
    expect(m('辛い', null, 'tough')).toMatchObject({ outcome: 'ambiguous', entry: null, matched: null });
    expect(m('辛い', null, null).outcome).toBe('ambiguous');
  });

  test('a tie goes to the only common candidate', () => {
    expect(m('かみ', null, 'flavouring spirit')).toMatchObject({ outcome: 'auto', entry: { seq: 1000040 } });
    expect(m('かみ', null, 'paper, hair').outcome).toBe('ambiguous');
  });
});

describe('shortened forms', () => {
  test('する and します', () => {
    expect(m('勉強する', 'べんきょうする', 'to study')).toMatchObject({
      outcome: 'auto', entry: { seq: 1000080 }, shortened: true, written: '勉強する', form: '勉強', reading: 'べんきょう',
    });
    expect(m('勉強します', null, 'to study')).toMatchObject({ outcome: 'auto', entry: { seq: 1000080 }, shortened: true, reading: null });
  });

  test('な', () => {
    expect(m('静かな', 'しずかな', 'quiet')).toMatchObject({ outcome: 'auto', entry: { seq: 1000090 }, shortened: true });
  });

  test('only entries tagged for the ending', () => {
    expect(m('紙な', 'かみな', 'x')).toMatchObject({
      outcome: 'none', candidates: [], shortened: false, written: '紙な', form: '紙な', reading: 'かみな',
    });
    expect(m('引き出しする', null, 'x').outcome).toBe('none');
  });
});

describe('the owner\'s choice', () => {
  test('a saved entry in the set beats the scoring', () => {
    expect(m('かみ', null, 'paper, hair', 1000030)).toMatchObject({ outcome: 'chosen', entry: { seq: 1000030 }, matched: { form: 'かみ' } });
    expect(m('かみ', null, 'paper', 1000030)).toMatchObject({ outcome: 'chosen', entry: { seq: 1000030 } });
  });

  test('"none of these" leaves no entry but keeps the candidates', () => {
    const result = m('かみ', null, 'paper, hair', null);
    expect(result).toMatchObject({ outcome: 'dismissed', entry: null, matched: null });
    expect(result.candidates).toHaveLength(4);
  });

  test('is ignored when it does not apply', () => {
    expect(m('かみ', null, 'paper, hair', 1000010).outcome).toBe('ambiguous');
    expect(m('かみ', null, 'paper', 1000010)).toMatchObject({ outcome: 'auto', entry: { seq: 1000020 } });
    expect(m('引き出し', 'ひきだし', 'drawer', null).outcome).toBe('auto');
    expect(m('たべもの', null, 'food', null).outcome).toBe('none');
  });
});
