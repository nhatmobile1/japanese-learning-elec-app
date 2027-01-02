import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { makeMinnaReference, SEQ_WATASHI } from '../../tests/minnaReference.js';
import { Reference } from '../dict/reference.js';
import { matchOf, referenceDictionary } from './dictionary.js';
import type { Dictionary } from './types.js';

let dir: string;
let ref: Reference;
let d: Dictionary;

beforeAll(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minna-dictionary-'));
  ref = new Reference(await makeMinnaReference(dir));
  d = referenceDictionary(ref);
});

afterAll(() => {
  ref.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('dictionaryForms', () => {
  test.each([
    ['食べます', 'たべます', '食べる', 'たべる'],
    ['行きます', 'いきます', '行く', 'いく'],
    ['なさいます', 'なさいます', 'なさる', null],
    ['来ます', 'きます', '来る', 'くる'],
    ['きます', 'きます', 'くる', null],
  ])('%s is proven', (polite, politeReading, term, reading) => {
    expect(d.dictionaryForms(polite, politeReading)).toEqual([{ term, reading }]);
  });

  test('gives every proven form', () => {
    expect(d.dictionaryForms('借ります', 'かります').map((f) => f.term).sort()).toEqual(['借りる', '借る']);
  });

  test('needs the reading proven too', () => {
    expect(d.dictionaryForms('食べます', 'のみます')).toEqual([]);
  });

  test('guesses nothing the reference file does not have', () => {
    expect(d.dictionaryForms('わかります', 'わかります')).toEqual([]);
  });
});

test('isSuruNoun', () => {
  expect(d.isSuruNoun('勉強')).toBe(true);
  expect(d.isSuruNoun('私')).toBe(false);
});

describe('matchOf', () => {
  test('the entry the matcher picks', () => {
    expect(matchOf(ref, { term: 'わたし', reading: null, gloss: 'I' })).toEqual({ seq: SEQ_WATASHI, ambiguous: false });
  });

  test('says when the matcher cannot decide', () => {
    expect(matchOf(ref, { term: 'やさしい', reading: null, gloss: 'x' })).toEqual({ seq: null, ambiguous: true });
  });

  test('leaves ［…］ groups out of the reading', () => {
    expect(matchOf(ref, { term: '私', reading: '［x］わたし', gloss: 'I' })).toEqual({ seq: SEQ_WATASHI, ambiguous: false });
  });
});
