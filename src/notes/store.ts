import path from 'node:path';
import type { GrammarContentBlock, GrammarPoint } from '../grammar/types.js';
import { foldForSearch } from '../lib/japanese.js';
import { enMatcher, scoreGrammarPoint, type SearchResultWord } from '../search.js';
import { chartCells, searchChartRows, type ChartCell } from './chart.js';
import { PageStore, pageSlug } from './pageStore.js';
import { parseNote } from './parseNote.js';

export interface NotePage {
  slug: string;
  file: string; // vault-relative, forward slashes
  title: string;
  description: string;
  blocks: GrammarContentBlock[];
  cells: ChartCell[];
}

export const noteSlug = (fileName: string): string => pageSlug('note', fileName);

export class NoteStore extends PageStore<NotePage> {
  constructor() {
    super('grammar', 'note', '[notes]');
  }

  protected build(text: string, file: string, slug: string): NotePage {
    const { title, description, blocks } = parseNote(text, path.posix.basename(file));
    return { slug, file, title, description, blocks, cells: chartCells(blocks) };
  }

  list(): GrammarPoint[] {
    return [...this.pages.values()]
      .sort((a, b) => a.title.localeCompare(b.title, 'ja'))
      .map(({ slug, title, description }) => ({
        slug, title, description, categories: [], source: 'notes', jlptLevel: null,
      }));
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
