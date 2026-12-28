import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import type { ChartAnchor, GrammarContentBlock } from '../types';
import { NoteBlocks } from '../ui/NoteBlocks';

const render = (blocks: GrammarContentBlock[], anchor: ChartAnchor | null = null): string =>
  renderToStaticMarkup(createElement(NoteBlocks, { blocks, anchor }));

const plain: GrammarContentBlock = { type: 'table', header: true, rows: [['Word', 'Use'], ['猫（ねこ）', 'cat'], ['犬（いぬ）', '**dog**']] };
const grid: GrammarContentBlock = { type: 'table', header: true, rows: [['', '猫', '犬'], ['1', 'あ', '**い**'], ['2', 'う', 'え']] };

/** Every tinted element as `row id:column`, or the row id alone when the row itself is tinted. */
function hits(html: string): string[] {
  const out: string[] = [];
  let row = '';
  for (const [tag] of html.matchAll(/<(?:tr|td|th)\b[^>]*>/g)) {
    const id = /id="([^"]+)"/.exec(tag)?.[1];
    if (id) row = id;
    if (/class="hit"/.test(tag)) out.push(id ?? `${row}:${/data-col="(\d+)"/.exec(tag)?.[1]}`);
  }
  return out;
}

describe('tables', () => {
  test('are numbered among tables that have rows; body rows exclude the header row', () => {
    const html = render([plain, { type: 'paragraph', text: 'x' }, { type: 'table', rows: [] }, grid]);
    expect([...html.matchAll(/<tr id="([^"]+)"/g)].map((m) => m[1])).toEqual(['ct-0-h', 'ct-0-0', 'ct-0-1', 'ct-1-h', 'ct-1-0', 'ct-1-1']);
  });
  test('a table without a header keeps the same numbering, with no header cells', () => {
    const html = render([{ ...plain, header: undefined }]);
    expect(html).toContain('id="ct-0-h"');
    expect(html).not.toContain('<th');
  });
  test('an empty first header cell makes a grid with row headers', () => {
    expect(render([grid])).toContain('<table class="ga-table grid">');
    expect(render([grid]).match(/<th scope="row"/g)).toHaveLength(2);
    expect(render([plain])).not.toContain('scope="row"');
    expect(render([plain]).match(/<th scope="col"/g)).toHaveLength(2);
  });
});

describe('anchor', () => {
  test('tints one cell, a whole column or a whole row', () => {
    expect(hits(render([plain, grid], { table: 1, row: 0, col: 2 }))).toEqual(['ct-1-0:2']);
    expect(hits(render([plain, grid], { table: 1, row: null, col: 1 }))).toEqual(['ct-1-h:1', 'ct-1-0:1', 'ct-1-1:1']);
    expect(hits(render([plain, grid], { table: 0, row: 1, col: null }))).toEqual(['ct-0-1']);
  });
  test('no anchor, or one whose table or row is gone, tints nothing', () => {
    expect(hits(render([plain, grid]))).toEqual([]);
    expect(hits(render([plain, grid], { table: 7, row: null, col: 1 }))).toEqual([]);
    expect(hits(render([plain, grid], { table: 0, row: 9, col: null }))).toEqual([]);
  });
});

describe('text blocks', () => {
  test('heading levels', () =>
    expect(render([{ type: 'heading', level: 2, text: 'A' }, { type: 'heading', level: 3, text: 'B' }]))
      .toBe('<h3 class="ga-h">A</h3><h4 class="ga-h sub">B</h4>'));
  test('inline marks, furigana and language', () =>
    expect(render([{ type: 'paragraph', text: 'say **猫（ねこ）** or いぬ' }])).toBe(
      '<p class="ga-p">say <strong><ruby lang="ja">猫<rt>ねこ</rt></ruby></strong> or <span lang="ja">いぬ</span></p>',
    ));
  test('callout: optional title, line breaks, bullets and blank lines', () => {
    expect(render([{ type: 'callout', title: 'T', text: 'a\nb\n- c\n- d\n\ne' }])).toBe(
      '<div class="ga-callout"><p class="ga-callout-title">T</p><p>a<br/>b</p><ul class="ga-list"><li>c</li><li>d</li></ul><p>e</p></div>',
    );
    expect(render([{ type: 'callout', title: '', text: 'a' }])).toBe('<div class="ga-callout"><p>a</p></div>');
  });
  test('lists', () => {
    expect(render([{ type: 'list', ordered: false, items: ['a'] }])).toBe('<ul class="ga-list"><li>a</li></ul>');
    expect(render([{ type: 'list', ordered: true, items: ['a'] }])).toBe('<ol class="ga-list"><li>a</li></ol>');
  });
  test('a formula is verbatim: its line breaks stay and asterisks are not markup', () =>
    expect(render([{ type: 'formula', text: 'a *b*\nc' }])).toBe(
      '<p class="ga-formula"><span class="ga-formula-line">a *b*</span><span class="ga-formula-line">c</span></p>',
    ));
});
