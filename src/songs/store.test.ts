import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SONG } from '../../tests/songVault.js';
import { NoteStore } from '../notes/store.js';
import { SongStore, songSlug } from './store.js';

let vault: string;

const write = (rel: string, text: string) => {
  const abs = path.join(vault, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
};

const loaded = () => {
  const store = new SongStore();
  store.load(vault);
  return store;
};

beforeEach(() => {
  vault = fs.mkdtempSync(path.join(os.tmpdir(), 'songs-'));
  write('songs/rainy-day.md', SONG);
  write('songs/花火.md', '# はなび\n\n> [!quote]\n> - あ\n');
  write('songs/_draft.md', '# Draft\n');
  write('songs/.hidden.md', '# Hidden\n');
  write('songs/notes.txt', 'not markdown');
  write('songs/live/deep.md', '# Deep\n');
  write('grammar/counters.md', '# Counters\n');
});

afterEach(() => {
  fs.rmSync(vault, { recursive: true, force: true });
});

describe('songSlug', () => {
  it('gives an address from the file name, hashed when the name is not a-z 0-9 -', () => {
    expect(songSlug('rainy-day.md')).toBe('song-rainy-day');
    expect(songSlug('Rainy-Day.md')).toBe('song-rainy-day');
    expect(songSlug('花火.md')).toMatch(/^song-[0-9a-f]{8}$/);
  });
});

describe('SongStore', () => {
  it('loads only the .md files directly in songs/', () => {
    expect(loaded().list().map((s) => s.file).sort()).toEqual(['songs/rainy-day.md', 'songs/花火.md']);
  });

  it('holds a page with its sheet and its counts; the list leaves the sheet out', () => {
    const store = loaded();
    expect(store.get('song-rainy-day')).toMatchObject({
      file: 'songs/rainy-day.md', title: '雨の日', titleRuby: '雨（あめ）の日（ひ）', titleReading: 'あめのひ',
      artist: 'うたう人（ひと）', lineCount: 3, wordCount: 4,
    });
    expect(store.get('song-rainy-day')!.stanzas).toHaveLength(2);
    expect(store.list()[0]).not.toHaveProperty('stanzas');
    expect(store.get('song-none')).toBeNull();
  });

  it('sorts the list by title, then by file', () => {
    write('songs/b.md', '# さくら\n');
    write('songs/c.md', '# あめ\n');
    const store = loaded();
    // Added after the load, so that only the file tie-break can put it before c.md.
    write('songs/a.md', '# あめ\n');
    store.update(vault, 'songs/a.md');
    const titled = store.list().filter((s) => ['さくら', 'あめ'].includes(s.title));
    expect(titled.map((s) => s.file)).toEqual(['songs/a.md', 'songs/c.md', 'songs/b.md']);
  });

  it('finds a page by its file, with a Japanese name too', () => {
    const store = loaded();
    expect(store.byFile('songs/花火.md')).toMatchObject({ slug: songSlug('花火.md'), title: 'はなび' });
    expect(store.byFile('songs/none.md')).toBeNull();
  });

  it('matches the folder in any letter case and keeps the path as on disk', () => {
    fs.renameSync(path.join(vault, 'songs'), path.join(vault, 'Songs'));
    expect(loaded().get('song-rainy-day')!.file).toBe('Songs/rainy-day.md');
  });

  it('updates and removes single files, and ignores files that are not songs', () => {
    const store = loaded();
    write('songs/rainy-day.md', '# New title\n');
    store.update(vault, 'songs/rainy-day.md');
    expect(store.get('song-rainy-day')).toMatchObject({ title: 'New title', lineCount: 0, wordCount: 0 });
    for (const rel of ['grammar/counters.md', 'songs/live/deep.md', 'songs/_draft.md', 'songs/notes.txt']) {
      store.update(vault, rel);
    }
    expect(store.list()).toHaveLength(2);
    store.remove('songs/rainy-day.md');
    expect(store.get('song-rainy-day')).toBeNull();
  });

  it('loads nothing, quietly, from a vault without songs', () => {
    const store = new SongStore();
    store.load(path.join(vault, 'grammar'));
    expect(store.list()).toEqual([]);
  });

  it('leaves the grammar notes to the note store', () => {
    const notes = new NoteStore();
    notes.load(vault);
    expect(notes.list().map((p) => p.title)).toEqual(['Counters']);
  });
});
