import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { chartCells, searchChartRows } from '../../../src/notes/chart';
import { parseNote } from '../../../src/notes/parseNote';
import { NoteBlocks } from '../ui/NoteBlocks';

// The server numbers tables, rows and columns in a hit's anchor; the UI numbers them again to tint one.
const NOTE = `# Animals

| Nothing | Here |
|---|---|

| Word | Use |
|---|---|
| 犬 | dog |
| 猫 | cat |

| | いぬ | ねこ |
|---|---|---|
| 1 | あか | あお |
| 2 | しろ | くろ |
`;
const { title, blocks } = parseNote(NOTE, 'animals.md');

/** Text of each element the UI tints for the first hit of `q`. */
function tinted(q: string): string[] {
  const [hit] = searchChartRows([{ slug: 'animals', title, cells: chartCells(blocks) }], q);
  const html = renderToStaticMarkup(createElement(NoteBlocks, { blocks, anchor: hit.anchor! }));
  return [...html.matchAll(/<(tr|th|td)\b[^>]*class="hit"[^>]*>(.*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, ' ').trim().replace(/\s+/g, ' '));
}

test.each([
  ['a row of a plain table', 'cat', ['猫 cat']],
  ['a header cell of a table with no body rows', 'nothing', ['Nothing']],
  ['a column of a grid', 'ねこ', ['ねこ', 'あお', 'くろ']],
  ['a cell of a grid', 'しろ', ['しろ']],
])('the element tinted for %s is the one the server found', (_, q, expected) => {
  expect(tinted(q)).toEqual(expected);
});
