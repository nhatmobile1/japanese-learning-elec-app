import { expect, test } from 'vitest';
import type { GrammarContentBlock } from '../types';
import { visibleBlocks } from './grammarBlocks';

const h = (text: string, level = 2): GrammarContentBlock => ({ type: 'heading', level, text });
const p = (text: string): GrammarContentBlock => ({ type: 'paragraph', text });
test('drops Table of Contents and headings with nothing under them', () =>
  expect(visibleBlocks([h('Grammar Equations', 4), h('Table of Contents'), h('The Basics'), p('Body'), h('Trailing')]).map((b) => b.text))
    .toEqual(['The Basics', 'Body']));
test('keeps a heading followed by content, and consecutive empty headings all go', () =>
  expect(visibleBlocks([h('A'), h('B'), h('C'), p('x')]).map((b) => b.text)).toEqual(['C', 'x']));
test('drops the mangled paragraph copy after a formula', () => {
  const formula: GrammarContentBlock = { type: 'formula', japanese: 'Noun + じゃない' };
  expect(visibleBlocks([h('F'), formula, p('Noun + じゃない'), p('Real text')])).toEqual([h('F'), formula, p('Real text')]);
});
test('an empty input returns an empty array', () => expect(visibleBlocks([])).toEqual([]));
test('matches Table of Contents case-insensitively and with surrounding whitespace', () =>
  expect(visibleBlocks([h('  table of CONTENTS \n'), h('Real'), p('Body')]).map((b) => b.text)).toEqual(['Real', 'Body']));
test('a heading followed only by another dropped heading is dropped', () => {
  expect(visibleBlocks([p('Intro'), h('Lonely'), h('Table of Contents')]).map((b) => b.text)).toEqual(['Intro']);
  expect(visibleBlocks([p('Intro'), h('Lonely'), h('Also empty', 3)]).map((b) => b.text)).toEqual(['Intro']);
});
test('a heading whose only content was the formula copy still keeps its formula', () => {
  const formula: GrammarContentBlock = { type: 'formula', text: 'Verb + た' };
  expect(visibleBlocks([h('F'), formula, p('Verb + た'), h('Next'), p('x')])).toEqual([h('F'), formula, h('Next'), p('x')]);
});
