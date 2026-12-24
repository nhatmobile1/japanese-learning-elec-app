/** Which blocks of a grammar-guide article are shown (design §7.4). */
import type { GrammarContentBlock } from '../types';
import { isFormulaDuplicate } from './formula';

/** A scraped page artefact, meaningless inside the app. */
const isTableOfContents = (b: GrammarContentBlock): boolean =>
  b.type === 'heading' && (b.text ?? '').trim().toLowerCase() === 'table of contents';

/**
 * The blocks to render, in order. Drops, in this order:
 * 1. "Table of Contents" headings;
 * 2. the mangled plain-paragraph copy Tofugu pages carry right after each formula;
 * 3. every heading with no content before the next heading or the end (this removes the stray
 *    "Grammar Equations" heading, and a run of empty headings goes entirely).
 */
export function visibleBlocks(blocks: GrammarContentBlock[]): GrammarContentBlock[] {
  const kept = blocks.filter((b, i) => {
    if (isTableOfContents(b)) return false;
    if (b.type === 'paragraph' && i > 0) {
      const prev = blocks[i - 1];
      if (prev.type === 'formula' && isFormulaDuplicate(prev.japanese ?? prev.text ?? '', b.text ?? '')) return false;
    }
    return true;
  });
  return kept.filter((b, i) => b.type !== 'heading' || (i + 1 < kept.length && kept[i + 1].type !== 'heading'));
}
