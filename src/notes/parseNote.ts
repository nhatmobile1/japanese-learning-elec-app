import type { GrammarContentBlock } from '../grammar/types.js';

export interface ParsedNote {
  title: string;
  description: string;
  blocks: GrammarContentBlock[];
}

const HEADING_RE = /^(##|###)\s+(.+?)\s*$/;
const TITLE_RE = /^#\s+(.+?)\s*$/;
const FENCE_RE = /^\s*```/;
const QUOTE_RE = /^>\s?/;
const CALLOUT_RE = /^\[!\w+\][+-]?\s*(.*)$/;
const LIST_RE = /^\s*([-*+]|\d+[.)])\s+(.*)$/;
const RULE_RE = /^\s*-{3,}\s*$/;
const LINK_ONLY_RE = /^\s*\[\[[^\]]*\]\]\s*$/;
const PAGE_LINK_ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s+\[\[#[^\]]*\]\]\s*$/;
const TABLE_ALIGN_RE = /^\s*\|(\s*:?-+:?\s*\|)+\s*$/;
// One pair of single asterisks around the whole string; **bold** may appear inside.
const ITALIC_RE = /^\*(?!\*)((?:\*\*[^*]+\*\*|[^*])+)\*$/;
const ARROW_EXAMPLE_RE = /^(.+?)\s*\*→\s*(.+?)\*$/;

function plainLinks(text: string): string {
  return text.replace(/\[\[([^\]|]+)(?:\|([^\]]*))?\]\]/g, (_, target: string, label?: string) => label ?? target);
}

function splitFrontmatter(lines: string[]): { description: string; body: string[] } {
  const end = lines[0] === '---' ? lines.indexOf('---', 1) : -1;
  if (end === -1) return { description: '', body: lines };
  const found = lines.slice(1, end).find(l => l.startsWith('description:'));
  const value = found?.slice('description:'.length).trim() ?? '';
  return { description: value.replace(/^(["'])(.*)\1$/, '$2'), body: lines.slice(end + 1) };
}

function isTableStart(lines: string[], i: number): boolean {
  return lines[i].trimStart().startsWith('|') && TABLE_ALIGN_RE.test(lines[i + 1] ?? '');
}

function startsBlock(lines: string[], i: number): boolean {
  const line = lines[i];
  return (
    HEADING_RE.test(line) || TITLE_RE.test(line) || FENCE_RE.test(line) || QUOTE_RE.test(line) ||
    LIST_RE.test(line) || RULE_RE.test(line) || LINK_ONLY_RE.test(line) || isTableStart(lines, i)
  );
}

/** Index of the line after a `## Contents` section made only of in-page links, or null if it has other content. */
function endOfContents(lines: string[], start: number): number | null {
  let links = 0;
  let i = start + 1;
  for (; i < lines.length && !HEADING_RE.test(lines[i]); i++) {
    if (PAGE_LINK_ITEM_RE.test(lines[i])) links++;
    else if (lines[i].trim() && !RULE_RE.test(lines[i]) && !LINK_ONLY_RE.test(lines[i])) return null;
  }
  return links > 0 ? i : null;
}

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map(cell => plainLinks(cell.replace(/\\\|/g, '|').trim()));
}

function quoteBlock(quoted: string[]): GrammarContentBlock | null {
  const lines = quoted.map(plainLinks);
  const marker = lines[0].match(CALLOUT_RE);
  const text = (marker ? lines.slice(1) : lines).join('\n').replace(/^\n+|\n+$/g, '');
  if (marker) return { type: 'callout', title: marker[1].trim(), text };
  if (!text) return null;

  const parts = text.split('\n');
  const english = parts.length === 2 ? parts[1].trim().match(ITALIC_RE) : null;
  if (english) return { type: 'example', japanese: parts[0].trim(), english: english[1] };
  return { type: 'callout', title: '', text };
}

/** The next line from `i` on that is not blank. */
function skipBlank(lines: string[], i: number): number {
  while (i < lines.length && !lines[i].trim()) i++;
  return i;
}

/** Arrow items become examples; runs of the other items stay together as lists. */
function listBlocks(items: string[], ordered: boolean): GrammarContentBlock[] {
  const blocks: GrammarContentBlock[] = [];
  for (const item of items.map(plainLinks)) {
    const example = item.match(ARROW_EXAMPLE_RE);
    const last = blocks[blocks.length - 1];
    if (example) blocks.push({ type: 'example', japanese: example[1], english: example[2] });
    else if (last?.type === 'list') last.items!.push(item);
    else blocks.push({ type: 'list', items: [item], ordered });
  }
  return blocks;
}

export function parseNote(text: string, fileName: string): ParsedNote {
  const { description: declared, body: lines } = splitFrontmatter(text.replace(/^\uFEFF/, '').split(/\r?\n/));
  const blocks: GrammarContentBlock[] = [];
  let title = '';
  let description = declared;
  // True only between the title and whatever block comes first: where a subtitle can sit.
  let subtitleAllowed = false;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim() || RULE_RE.test(line) || LINK_ONLY_RE.test(line)) {
      i++;
      continue;
    }

    const titleMatch = title ? null : line.match(TITLE_RE);
    if (titleMatch) {
      title = plainLinks(titleMatch[1]);
      subtitleAllowed = true;
      i++;
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (heading) {
      subtitleAllowed = false;
      const skipTo = heading[1] === '##' && heading[2] === 'Contents' ? endOfContents(lines, i) : null;
      if (skipTo !== null) {
        i = skipTo;
        continue;
      }
      blocks.push({ type: 'heading', level: heading[1].length, text: plainLinks(heading[2]) });
      i++;
    } else if (FENCE_RE.test(line)) {
      const code: string[] = [];
      for (i++; i < lines.length && !FENCE_RE.test(lines[i]); i++) code.push(lines[i]);
      i++;
      blocks.push({ type: 'formula', text: code.join('\n').replace(/\n+$/, '') });
    } else if (QUOTE_RE.test(line)) {
      const quoted: string[] = [];
      for (; i < lines.length && QUOTE_RE.test(lines[i]); i++) quoted.push(lines[i].replace(QUOTE_RE, ''));
      const block = quoteBlock(quoted);
      if (block) blocks.push(block);
    } else if (LIST_RE.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: string[] = [];
      // Blank lines between items of the same kind do not end the list.
      for (let next = i; next < lines.length; next = skipBlank(lines, i)) {
        const item = lines[next].match(LIST_RE);
        if (!item || RULE_RE.test(lines[next]) || /^\d/.test(item[1]) !== ordered) break;
        items.push(item[2].trim());
        i = next + 1;
      }
      blocks.push(...listBlocks(items, ordered));
    } else if (isTableStart(lines, i)) {
      const header = tableCells(line);
      const rows = [header];
      for (i += 2; i < lines.length && lines[i].trimStart().startsWith('|'); i++) {
        const cells = tableCells(lines[i]);
        while (cells.length < header.length) cells.push('');
        rows.push(cells);
      }
      blocks.push({ type: 'table', header: true, rows });
    } else {
      const prose = [line.trim()];
      for (i++; i < lines.length && lines[i].trim() && !startsBlock(lines, i); i++) prose.push(lines[i].trim());
      const paragraph = plainLinks(prose.join(' '));
      const subtitle = subtitleAllowed && !declared ? paragraph.match(ITALIC_RE) : null;
      if (subtitle) description = subtitle[1];
      else blocks.push({ type: 'paragraph', text: paragraph });
    }
    subtitleAllowed = false;
  }

  return { title: title || fileName.replace(/\.md$/, ''), description, blocks };
}
