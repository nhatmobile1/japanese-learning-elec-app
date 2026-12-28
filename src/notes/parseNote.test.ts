import { describe, expect, it } from 'vitest';
import { parseNote } from './parseNote.js';

const p = (s: string) => parseNote(s, 'sample.md');

describe('parseNote title and description', () => {
  it('takes the title from the first "# " heading, not from frontmatter', () => {
    expect(p('---\ntags: [a]\ndescription: One line\n---\n# 題 — Title\n').title).toBe('題 — Title');
  });

  it('falls back to the file name without .md', () => {
    expect(p('no heading here').title).toBe('sample');
  });

  it('prefers the frontmatter description, stripping quotes', () => {
    expect(p('---\ndescription: One line\n---\n# T\n').description).toBe('One line');
    expect(p('---\ndescription: "Quoted: line"\n---\n# T\n').description).toBe('Quoted: line');
  });

  it('uses an italic subtitle as the description and does not repeat it as a block', () => {
    const note = p('# T\n\n*Core forms*\n\n## A\ntext');
    expect(note.description).toBe('Core forms');
    expect(note.blocks[0]).toEqual({ type: 'heading', level: 2, text: 'A' });
  });

  it('never takes a plain first paragraph as the description', () => {
    const note = p('# T\n\nplain intro\n\n## A\nx');
    expect(note.description).toBe('');
    expect(note.blocks[0]).toEqual({ type: 'paragraph', text: 'plain intro' });
  });

  it('keeps the italic line when frontmatter already gives the description', () => {
    expect(p('---\ndescription: One line\n---\n# T\n\n*Sub*\n').blocks).toEqual([{ type: 'paragraph', text: '*Sub*' }]);
  });
});

describe('parseNote blocks', () => {
  it('emits level 2 and 3 headings', () => {
    expect(p('# T\n## A\n### B\nx').blocks.slice(0, 2)).toEqual([
      { type: 'heading', level: 2, text: 'A' },
      { type: 'heading', level: 3, text: 'B' },
    ]);
  });

  it('drops a Contents section made of in-page links', () => {
    expect(p('# T\n## Contents\n1. [[#A]]\n2. [[#B]]\n## A\nx').blocks[0]).toEqual({ type: 'heading', level: 2, text: 'A' });
  });

  it('keeps a Contents section that holds real content', () => {
    expect(p('## Contents\n- apples').blocks).toEqual([
      { type: 'heading', level: 2, text: 'Contents' },
      { type: 'list', items: ['apples'], ordered: false },
    ]);
  });

  it('drops link-only lines and rules, and reduces inline wikilinks to their text', () => {
    expect(p('# T\n[[home|← Back]]\n\n---\n\npara [[x|label]] end').blocks).toEqual([{ type: 'paragraph', text: 'para label end' }]);
    expect(p('see [[other]] too').blocks).toEqual([{ type: 'paragraph', text: 'see other too' }]);
  });

  it('joins consecutive prose lines into one paragraph', () => {
    expect(p('one\ntwo\n\nthree').blocks).toEqual([
      { type: 'paragraph', text: 'one two' },
      { type: 'paragraph', text: 'three' },
    ]);
  });

  it('reads callouts, including fold signs and empty quote lines', () => {
    expect(p('> [!info] The Rule\n> line one\n> - bullet').blocks).toEqual([{ type: 'callout', title: 'The Rule', text: 'line one\n- bullet' }]);
    expect(p('> [!tip]+ Folded\n> x').blocks).toEqual([{ type: 'callout', title: 'Folded', text: 'x' }]);
    expect(p('> [!tip]- Closed\n>\n> a\n>\n> b\n>\nafter').blocks).toEqual([
      { type: 'callout', title: 'Closed', text: 'a\n\nb' },
      { type: 'paragraph', text: 'after' },
    ]);
  });

  it('ends a quote at a blank line', () => {
    expect(p('> a\n\n> b').blocks).toEqual([
      { type: 'callout', title: '', text: 'a' },
      { type: 'callout', title: '', text: 'b' },
    ]);
  });

  it('reads a two-line quote with an italic second line as an example', () => {
    expect(p('> 猫（ねこ）です。\n> *It is a cat.*').blocks).toEqual([{ type: 'example', japanese: '猫（ねこ）です。', english: 'It is a cat.' }]);
    expect(p('> just a quote').blocks).toEqual([{ type: 'callout', title: '', text: 'just a quote' }]);
  });

  it('reads arrow list items as examples and other items as lists', () => {
    expect(p('- 雨（あめ）だ。*→ It is rain.*').blocks).toEqual([{ type: 'example', japanese: '雨（あめ）だ。', english: 'It is rain.' }]);
    expect(p('- one\n- two').blocks).toEqual([{ type: 'list', items: ['one', 'two'], ordered: false }]);
    expect(p('1. one\n2. two').blocks).toEqual([{ type: 'list', items: ['one', 'two'], ordered: true }]);
  });

  it('keeps one list when blank lines separate items of the same kind', () => {
    expect(p('1. one\n\n2. two\n\n\n3. three').blocks).toEqual([
      { type: 'list', items: ['one', 'two', 'three'], ordered: true },
    ]);
    expect(p('- one\n\n- two').blocks).toEqual([{ type: 'list', items: ['one', 'two'], ordered: false }]);
  });

  it('ends a list at a blank line followed by anything else', () => {
    expect(p('- one\n\n1. two').blocks).toEqual([
      { type: 'list', items: ['one'], ordered: false },
      { type: 'list', items: ['two'], ordered: true },
    ]);
    expect(p('1. one\n\ntext\n\n2. two').blocks).toEqual([
      { type: 'list', items: ['one'], ordered: true },
      { type: 'paragraph', text: 'text' },
      { type: 'list', items: ['two'], ordered: true },
    ]);
    expect(p('1. one\n\n').blocks).toEqual([{ type: 'list', items: ['one'], ordered: true }]);
  });

  it('keeps source order when a list mixes plain items and examples', () => {
    expect(p('- one\n- 雨だ。*→ Rain.*\n- two').blocks).toEqual([
      { type: 'list', items: ['one'], ordered: false },
      { type: 'example', japanese: '雨だ。', english: 'Rain.' },
      { type: 'list', items: ['two'], ordered: false },
    ]);
  });

  it('keeps fenced code verbatim as a formula', () => {
    expect(p('```\na\nb\n```').blocks).toEqual([{ type: 'formula', text: 'a\nb' }]);
    expect(p('```\n# [[x]]\n').blocks).toEqual([{ type: 'formula', text: '# [[x]]' }]);
  });

  it('reads tables, unescaping pipes and padding short rows', () => {
    expect(p('| A | B |\n|---|:-:|\n| 1 | x \\| y |\n| 2 |').blocks).toEqual([
      { type: 'table', header: true, rows: [['A', 'B'], ['1', 'x | y'], ['2', '']] }]);
  });

  it('reduces a wikilink with an escaped pipe inside a table cell', () => {
    expect(p('| A |\n|---|\n| [[x\\|label]] |').blocks).toEqual([{ type: 'table', header: true, rows: [['A'], ['label']] }]);
  });

  it('treats a pipe line without an alignment row as a paragraph', () => {
    expect(p('| not a table').blocks).toEqual([{ type: 'paragraph', text: '| not a table' }]);
  });
});

describe('parseNote edge input', () => {
  it('treats CRLF like LF', () => {
    expect(p('# T\n## A\r\ntext\r\n')).toEqual(p('# T\n## A\ntext\n'));
  });

  it('returns no blocks for empty or frontmatter-only notes', () => {
    expect(p('').blocks).toEqual([]);
    expect(p('---\ntags: [a]\n---\n').blocks).toEqual([]);
  });
});
