import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SLUG_RE } from '../grammar/load.js';
import type { GrammarContentBlock, GrammarPoint } from '../grammar/types.js';
import { routeFile } from '../indexer.js';
import { foldForSearch } from '../lib/japanese.js';
import { enMatcher, scoreGrammarPoint, type SearchResultWord } from '../search.js';
import { chartCells, searchChartRows, type ChartCell } from './chart.js';
import { parseNote } from './parseNote.js';

export interface NotePage {
  slug: string;
  file: string; // vault-relative, forward slashes
  title: string;
  description: string;
  blocks: GrammarContentBlock[];
  cells: ChartCell[];
}

export function noteSlug(fileName: string): string {
  const name = fileName.replace(/\.md$/i, '').toLowerCase();
  const id = SLUG_RE.test(name) ? name : createHash('sha1').update(fileName).digest('hex').slice(0, 8);
  return `note-${id}`;
}

/** A `.md` file directly in `grammar/`, not hidden and not a draft. */
function isNote(file: string): boolean {
  const [, name, ...deeper] = file.split('/');
  return routeFile(file) === 'grammar' && !deeper.length && !/^[._]/.test(name) && name.endsWith('.md');
}

/** A folder that is not there just means there are no notes. */
function readDir(dir: string): fs.Dirent[] {
  try {
    return fs.readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.warn(`[notes] failed to read ${dir}: ${String(err)}`);
    return [];
  }
}

export class NoteStore {
  private pages = new Map<string, NotePage>(); // by slug

  load(vaultPath: string): void {
    this.pages.clear();
    for (const dir of readDir(vaultPath)) {
      if (!dir.isDirectory() || dir.name.toLowerCase() !== 'grammar') continue;
      for (const entry of readDir(path.join(vaultPath, dir.name))) {
        if (!entry.isDirectory()) this.update(vaultPath, `${dir.name}/${entry.name}`);
      }
    }
  }

  update(vaultPath: string, relPath: string): void {
    const file = relPath.split(path.sep).join('/');
    if (!isNote(file)) return;
    let text: string;
    try {
      text = fs.readFileSync(path.join(vaultPath, file), 'utf8');
    } catch (err) {
      console.warn(`[notes] failed to read ${file}: ${String(err)}`);
      return;
    }

    const fileName = path.posix.basename(file);
    const slug = noteSlug(fileName);
    const held = this.pages.get(slug);
    // A path differing only in letter case is the same file, renamed.
    if (held && held.file.toLowerCase() !== file.toLowerCase()) {
      // The file that sorts first keeps the slug, whatever order they arrive in.
      const first = path.posix.basename(held.file) < fileName;
      const [winner, loser] = first ? [held.file, file] : [file, held.file];
      console.warn(`[notes] skipping ${loser}: ${winner} already has the slug ${slug}`);
      if (first) return;
    }

    const { title, description, blocks } = parseNote(text, fileName);
    this.pages.set(slug, { slug, file, title, description, blocks, cells: chartCells(blocks) });
  }

  remove(relPath: string): void {
    // Exact match: after a case-only rename, the old path must not drop the new page.
    const target = relPath.split(path.sep).join('/');
    for (const page of this.pages.values()) {
      if (page.file === target) this.pages.delete(page.slug);
    }
  }

  list(): GrammarPoint[] {
    return [...this.pages.values()]
      .sort((a, b) => a.title.localeCompare(b.title, 'ja'))
      .map(({ slug, title, description }) => ({
        slug, title, description, categories: [], source: 'notes', jlptLevel: null,
      }));
  }

  get(slug: string): NotePage | null {
    return this.pages.get(slug) ?? null;
  }

  /** Pages matching `q`, in the grammar-point tiers minus the slug ones: a note's slug is made up. */
  searchPages(q: string): SearchResultWord[] {
    const qJa = foldForSearch(q);
    const qEn = q.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');
    if (!qJa) return [];
    const en = enMatcher(qEn);

    return [...this.pages.values()]
      .map((page) => ({
        page,
        // No slug to match on.
        fields: { slug: '', title_f: foldForSearch(page.title), desc_f: page.description.normalize('NFKC').toLowerCase() },
      }))
      .filter(({ fields }) => fields.title_f.includes(qJa) || fields.desc_f.includes(qEn))
      .map(({ page, fields }) => ({
        normTerm: null,
        term: page.title,
        reading: null,
        gloss: page.description,
        kind: 'grammar-point',
        occurrenceCount: 0,
        lessonCount: 0,
        sources: [{ sourceType: 'reference', sourceRef: 'Notes' }],
        score: scoreGrammarPoint(fields, qJa, en),
        slug: page.slug,
      }))
      .sort((a, b) => b.score - a.score);
  }

  searchRows(q: string): SearchResultWord[] {
    return searchChartRows([...this.pages.values()], q);
  }
}
