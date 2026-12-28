import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadGrammarPoints } from '../grammar/load.js';
import { NoteStore, noteSlug } from './store.js';

const COUNTERS = `# Counters

*Counting small things*

| Counter | Counts |
|---|---|
| 匹（ひき） | small animals |
`;

let vault: string;

const write = (rel: string, text: string) => {
  const abs = path.join(vault, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
};

const loaded = () => {
  const store = new NoteStore();
  store.load(vault);
  return store;
};

const slugs = (store: NoteStore) => store.list().map((p) => p.slug);

beforeEach(() => {
  vault = fs.mkdtempSync(path.join(os.tmpdir(), 'notes-'));
  write('grammar/counters.md', COUNTERS);
  write('grammar/pairs.md', '# Verb pairs\n\ntext\n');
  write('grammar/_draft.md', '# Draft\n');
  write('grammar/.hidden.md', '# Hidden\n');
  write('grammar/notes.txt', 'not markdown');
  write('grammar/sub/deep.md', '# Deep\n');
  write('lessons/2026/2026-01.md', '# Lesson\n');
});

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(vault, { recursive: true, force: true });
});

describe('noteSlug', () => {
  it('uses the lowercased file name when it is a valid slug', () => {
    expect(noteSlug('counters.md')).toBe('note-counters');
    expect(noteSlug('Counters.md')).toBe('note-counters');
  });

  it('hashes any other file name', () => {
    expect(noteSlug('Verb Pairs.md')).toMatch(/^note-[0-9a-f]{8}$/);
    expect(noteSlug('助数詞.md')).toMatch(/^note-[0-9a-f]{8}$/);
    expect(noteSlug('助数詞.md')).not.toBe(noteSlug('Verb Pairs.md'));
  });

  it('cannot collide with a bundled grammar slug', () => {
    const bundled = loadGrammarPoints('./grammar-data');
    expect(bundled.length).toBeGreaterThan(0);
    expect(bundled.filter((p) => p.slug.startsWith('note-'))).toEqual([]);
  });
});

describe('NoteStore contents', () => {
  it('loads only the .md files directly in grammar/', () => {
    const store = loaded();
    expect(slugs(store)).toEqual(['note-counters', 'note-pairs']);
    expect(store.list()[0]).toEqual({
      slug: 'note-counters',
      title: 'Counters',
      description: 'Counting small things',
      source: 'notes',
      jlptLevel: null,
      categories: [],
    });
  });

  it('serves a page with its blocks and cells', () => {
    const page = loaded().get('note-counters')!;
    expect(page.file).toBe('grammar/counters.md');
    expect(page.blocks).toHaveLength(1);
    expect(page.cells.length).toBeGreaterThan(0);
    expect(loaded().get('note-nothing')).toBeNull();
  });

  it('matches the folder name case-insensitively and keeps the path as on disk', () => {
    fs.renameSync(path.join(vault, 'grammar'), path.join(vault, 'Grammar'));
    expect(loaded().get('note-counters')!.file).toBe('Grammar/counters.md');
  });

  it('sorts the list by title', () => {
    write('grammar/a.md', '# Zebra\n');
    write('grammar/z.md', '# Apple\n');
    expect(loaded().list().map((p) => p.title)).toEqual(['Apple', 'Counters', 'Verb pairs', 'Zebra']);
  });

  it('replaces what it held when loaded again', () => {
    const store = loaded();
    fs.rmSync(path.join(vault, 'grammar/pairs.md'));
    store.load(vault);
    expect(slugs(store)).toEqual(['note-counters']);
  });

  it('ignores updates for files that do not count', () => {
    const store = loaded();
    store.update(vault, 'grammar/_draft.md');
    store.update(vault, 'grammar/.hidden.md');
    store.update(vault, 'grammar/notes.txt');
    store.update(vault, 'grammar/sub/deep.md');
    store.update(vault, 'lessons/2026/2026-01.md');
    expect(slugs(store)).toEqual(['note-counters', 'note-pairs']);
  });

  it('updates and removes single files', () => {
    const store = loaded();
    write('grammar/counters.md', '# New title\n');
    store.update(vault, 'grammar/counters.md');
    expect(store.get('note-counters')!.title).toBe('New title');
    store.remove('grammar/pairs.md');
    expect(store.get('note-pairs')).toBeNull();
  });

  // A case-only rename can reach the store as "add" followed by "unlink".
  it.each([
    ['counters.md', 'Counters.md'],
    ['Counters.md', 'counters.md'],
  ])('keeps the page when %s is renamed to %s and the add comes first', (from, to) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    fs.renameSync(path.join(vault, 'grammar/counters.md'), path.join(vault, 'grammar', from));
    const store = loaded();
    fs.renameSync(path.join(vault, 'grammar', from), path.join(vault, 'grammar', to));
    store.update(vault, `grammar/${to}`);
    store.remove(`grammar/${from}`);
    expect(store.get('note-counters')?.file).toBe(`grammar/${to}`);
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once and adds nothing for a file it cannot read', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = loaded();
    store.update(vault, 'grammar/missing.md');
    expect(slugs(store)).toEqual(['note-counters', 'note-pairs']);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('loads nothing, quietly, from a vault that is not there', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = new NoteStore();
    store.load('/no/such/vault');
    expect(store.list()).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  // A file named after another file's hash is the one collision a case-insensitive disk allows.
  it('keeps the file that sorts first when two share a slug', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const slug = noteSlug('助数詞.md');
    const first = `grammar/${slug.slice('note-'.length)}.md`;
    write('grammar/助数詞.md', '# Second\n');
    write(first, '# First\n');
    const store = loaded();
    expect(store.get(slug)!.file).toBe(first);
    expect(warn).toHaveBeenCalledTimes(1);
    store.update(vault, 'grammar/助数詞.md');
    expect(store.get(slug)!.file).toBe(first);
  });

  it('lets the file that sorts first take over a slug on update', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const slug = noteSlug('助数詞.md');
    const first = `grammar/${slug.slice('note-'.length)}.md`;
    write('grammar/助数詞.md', '# Second\n');
    const store = loaded();
    write(first, '# First\n');
    store.update(vault, first);
    expect(store.get(slug)!.file).toBe(first);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('NoteStore search', () => {
  const scoreOf = (q: string) => loaded().searchPages(q)[0]?.score;

  it('returns a note as a grammar-point result', () => {
    write('grammar/counters.md', COUNTERS.replace('# Counters', '# 助数詞 — Counters'));
    expect(loaded().searchPages('counter')).toEqual([
      {
        normTerm: null,
        term: '助数詞 — Counters',
        reading: null,
        gloss: 'Counting small things',
        kind: 'grammar-point',
        occurrenceCount: 0,
        lessonCount: 0,
        sources: [{ sourceType: 'reference', sourceRef: 'Notes' }],
        score: 400, // title substring
        slug: 'note-counters',
      },
    ]);
  });

  it('scores by the grammar-point tiers', () => {
    expect(scoreOf('Counters')).toBe(1000);
    expect(scoreOf('count')).toBe(600); // title prefix
    expect(scoreOf('erb pai')).toBe(400); // title substring
    expect(scoreOf('small')).toBe(300); // whole word in the description
    expect(scoreOf('mall thi')).toBe(150); // other description substring
  });

  it('never matches on the slug, which is made up from the file name', () => {
    expect(loaded().searchPages('note')).toEqual([]);
    expect(loaded().searchPages('note-pairs')).toEqual([]);
  });

  it('matches a title prefix after a leading 〜', () => {
    write('grammar/te.md', '# 〜てしまう\n');
    expect(scoreOf('テシマ')).toBe(600);
  });

  it('returns nothing for a blank query', () => {
    expect(loaded().searchPages('')).toEqual([]);
    expect(loaded().searchPages('   ')).toEqual([]);
  });

  it('finds chart rows across all notes', () => {
    expect(loaded().searchRows('ひき')).toMatchObject([{ kind: 'chart-row', slug: 'note-counters' }]);
  });
});
