import { describe, expect, it } from 'vitest';
import { chartCells, searchChartRows } from './chart.js';
import { parseNote } from './parseNote.js';

const NOTE = `# Counters

## The essential counters

| Counter | Counts | Examples |
|---|---|---|
| 匹（ひき） | small and medium animals | cats, dogs |

## Reading charts

| | 本（ほん） | 匹（ひき） | 羽（わ） |
|---|---|---|---|
| 1 | **いっぽん** | **いっぴき** | いちわ |
| 3 | **さんぼん** | **さんびき** | さんわ・**さんば** |

## Pairs

| English | Transitive | Intransitive |
|---|---|---|
| Close | 閉める（しめる）<br>*窓を閉めた。 — I closed it.* | 閉まる（しまる）<br>*店が閉まった。 — It closed.* |
`;

const pageOf = (slug: string, text: string) => {
  const note = parseNote(text, `${slug}.md`);
  return { slug, title: note.title, cells: chartCells(note.blocks) };
};
const page = pageOf('counters', NOTE);
const hit = (q: string) => searchChartRows([page], q);

describe('chartCells', () => {
  it('numbers tables, body rows and columns, and leaves a grid row label out', () => {
    const at = page.cells.map(({ table, row, col }) => [table, row, col]);
    expect(at).toContainEqual([0, null, 0]);
    expect(at).toContainEqual([1, null, 1]);
    expect(at).toContainEqual([2, 0, 2]);
    expect(at).not.toContainEqual([1, null, 0]);
    expect(at).not.toContainEqual([1, 0, 0]);
  });
});

describe('searchChartRows', () => {
  it('lands an exact reading on one grid cell', () => {
    expect(hit('さんぼん')[0]).toMatchObject({
      kind: 'chart-row', slug: page.slug, term: 'さんぼん', reading: null, gloss: '本 · 3', score: 1000,
      anchor: { table: 1, row: 1, col: 1 },
    });
  });

  it('keeps only the exact hits of a page that has one', () => {
    expect(hit('ひき').map((h) => h.anchor)).toEqual([
      { table: 0, row: 0, col: null },
      { table: 1, row: null, col: 2 },
    ]);
  });

  it('presents a header hit as its column under the section heading', () => {
    expect(hit('匹')[1]).toMatchObject({ term: '匹', reading: 'ひき', gloss: 'Reading charts' });
  });

  it('matches each alternative of a cell on its own', () => {
    expect(hit('さんば')[0]).toMatchObject({ score: 1000, term: 'さんば', anchor: { table: 1, row: 1, col: 3 } });
  });

  it('matches each reading inside one furigana group', () => {
    const days = pageOf('days', '# Days\n\n| | 日（にち・か） |\n|---|---|\n| 2 | ふつか |\n');
    for (const q of ['にち', 'か']) {
      expect(searchChartRows([days], q)[0]).toMatchObject({ term: '日', reading: q, score: 1000 });
    }
  });

  it('presents a body hit with the other cells of its row', () => {
    expect(hit('しまる')[0]).toMatchObject({
      term: '閉まる', reading: 'しまる', gloss: 'Close · 閉める', anchor: { table: 2, row: 0, col: null },
    });
  });

  it('shows the first Japanese cell of the row for an English hit', () => {
    expect(hit('close')[0]).toMatchObject({ term: '閉める', reading: 'しめる', gloss: 'Close · 閉まる', score: 1000 });
    expect(hit('dogs')[0]).toMatchObject({ term: '匹', reading: 'ひき', score: 750, anchor: { table: 0, row: 0, col: null } });
  });

  it('finds two English words spread over a row', () => {
    expect(hit('small animals')[0]).toMatchObject({ score: 500, anchor: { table: 0, row: 0, col: null } });
    expect(hit('dogs small')[0]).toMatchObject({ score: 500, anchor: { table: 0, row: 0, col: null } });
  });

  describe('a headword written with a tilde', () => {
    const forms = pageOf('forms', `# Forms

| Form | Meaning |
|---|---|
| 〜ている | ongoing |
| ～ておく | in advance |
| お〜 | polite |
| 〜前（まえ・ぜん） | before |
| 〜食（た）べる | eat |
`);
    const top = (q: string) => searchChartRows([forms], q)[0];

    it('is an exact match without the tilde, and is shown with it', () => {
      expect(top('ている')).toMatchObject({ score: 1000, term: '〜ている', anchor: { table: 0, row: 0, col: null } });
      expect(top('ておく')).toMatchObject({ score: 1000, term: '～ておく' });
      expect(top('ぜん')).toMatchObject({ score: 1000, term: '〜前', reading: 'ぜん' });
      expect(top('たべる')).toMatchObject({ score: 1000, term: '〜食べる', reading: 'たべる' });
    });

    it('is a prefix match without the tilde', () => {
      expect(top('てい')).toMatchObject({ score: 600, term: '〜ている' });
    });

    it('ignores a trailing tilde too', () => {
      expect(top('お')).toMatchObject({ score: 1000, term: 'お〜' });
    });

    it('still matches a query typed with the tilde', () => {
      expect(top('〜ている')).toMatchObject({ score: 1000, term: '〜ている' });
      expect(top('〜てい')).toMatchObject({ score: 600, term: '〜ている' });
      expect(top('～ておく')).toMatchObject({ score: 1000, term: '～ておく' });
    });
  });

  it('gives one prefix hit per row, on its lowest column', () => {
    const hits = hit('さん');
    expect(hits.every((h) => h.score === 600)).toBe(true);
    expect(hits.map((h) => h.anchor)).toEqual([{ table: 1, row: 1, col: 1 }]);
  });

  it('falls back to a substring anywhere in the cell', () => {
    expect(hit('窓を')[0]).toMatchObject({ score: 300, term: '閉める', anchor: { table: 2, row: 0, col: null } });
  });

  it('allows only the exact tier for one character', () => {
    expect(hit('い')).toEqual([]);
    expect(hit('3')).toEqual([]);
  });

  it('returns nothing for blank, punctuation-only or pattern-like queries', () => {
    for (const q of ['・', '/', '(', '〜', '   ', '']) expect(hit(q)).toEqual([]);
    expect(hit('a.*')).toEqual([]);
  });

  it('returns at most three hits, ordered by page title', () => {
    const pages = ['え', 'う', 'お', 'あ', 'い'].map((t) =>
      pageOf(t, `# ${t}\n\n| Counter | Counts |\n|---|---|\n| 匹（ひき） | animals |\n`),
    );
    const hits = searchChartRows(pages, 'ひき');
    expect(hits.map((h) => h.slug)).toEqual(['あ', 'い', 'う']);
    for (const h of hits) {
      expect(h).toMatchObject({
        normTerm: null, occurrenceCount: 0, lessonCount: 0,
        sources: [{ sourceType: 'reference', sourceRef: h.slug }],
      });
    }
  });
});
