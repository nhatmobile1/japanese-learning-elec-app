import path from 'node:path';
import { PageStore, pageSlug } from '../notes/pageStore.js';
import { parseSong, type SongLine } from './parseSong.js';

export interface SongPage {
  slug: string;
  file: string; // vault-relative, forward slashes, letter case as on disk
  title: string;
  titleRuby: string;
  titleReading: string | null;
  artist: string | null;
  stanzas: SongLine[][];
  lineCount: number; // lines of the sheet
  wordCount: number; // top-level word lines
}

export type SongSummary = Omit<SongPage, 'stanzas'>;

export const songSlug = (fileName: string): string => pageSlug('song', fileName);

export class SongStore extends PageStore<SongPage> {
  constructor() {
    super('song', 'song', '[songs]');
  }

  protected build(text: string, file: string, slug: string): SongPage {
    const { title, titleRuby, titleReading, artist, stanzas, entries } = parseSong(text, path.posix.basename(file));
    return {
      slug, file, title, titleRuby, titleReading, artist, stanzas,
      lineCount: stanzas.flat().length,
      wordCount: entries.length,
    };
  }

  /** By title in Japanese order, then by file. */
  list(): SongSummary[] {
    return [...this.pages.values()]
      .sort((a, b) => a.title.localeCompare(b.title, 'ja') || a.file.localeCompare(b.file))
      .map(({ stanzas: _stanzas, ...summary }) => summary);
  }

  /** The page of this exact path. */
  byFile(file: string): SongPage | null {
    return [...this.pages.values()].find((page) => page.file === file) ?? null;
  }
}
