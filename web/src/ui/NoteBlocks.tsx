import { useEffect, type JSX, type ReactNode } from 'react';
import { parseInline, type InlineNode } from '../lib/inline';
import type { ChartAnchor, GrammarContentBlock } from '../types';
import { JapaneseRuns, MixedRuby } from './Ruby';

function nodes(list: InlineNode[]): ReactNode[] {
  return list.map((n, i) => {
    switch (n.type) {
      case 'text':
        return <MixedRuby key={i} text={n.text} />;
      case 'bold':
        return <strong key={i}>{nodes(n.children)}</strong>;
      case 'italic':
        return <em key={i}>{nodes(n.children)}</em>;
      case 'code':
        return (
          <code key={i}>
            <JapaneseRuns text={n.text} />
          </code>
        );
      case 'br':
        return <br key={i} />;
    }
  });
}

/** A line of a note: inline Markdown, furigana, and lang="ja" on each Japanese run. */
export function Inline({ text }: { text: string }): JSX.Element {
  return <>{nodes(parseInline(text))}</>;
}

function List({ items, ordered }: { items: string[]; ordered: boolean }): JSX.Element {
  const Tag = ordered ? 'ol' : 'ul';
  return (
    <Tag className="ga-list">
      {items.map((item, i) => (
        <li key={i}>
          <Inline text={item} />
        </li>
      ))}
    </Tag>
  );
}

/** Callout text: a blank line starts a new paragraph, and a run of `- ` lines is a bulleted list. */
function CalloutText({ text }: { text: string }): JSX.Element {
  const parts: { bullets: boolean; lines: string[] }[] = [];
  let open = false; // whether the next line may join the last part
  for (const line of text.split('\n')) {
    if (!line.trim()) {
      open = false;
      continue;
    }
    const bullets = line.startsWith('- ');
    const content = bullets ? line.slice(2) : line;
    const last = parts[parts.length - 1];
    if (open && last.bullets === bullets) last.lines.push(content);
    else parts.push({ bullets, lines: [content] });
    open = true;
  }
  return (
    <>
      {parts.map(({ bullets, lines }, i) =>
        bullets ? (
          <List key={i} items={lines} ordered={false} />
        ) : (
          <p key={i}>
            <Inline text={lines.join('<br>')} />
          </p>
        ),
      )}
    </>
  );
}

const rowId = (table: number, row: number | null): string => `ct-${table}-${row ?? 'h'}`;

/**
 * One table, numbered as the server numbers it (`chartCells` in src/notes/chart.ts): the first row is
 * the header row (`row: null`), body rows count from 0 after it, columns from 0.
 */
function Table({ block, table, anchor }: { block: GrammarContentBlock; table: number; anchor: ChartAnchor | null }): JSX.Element {
  const [first, ...body] = block.rows ?? [];
  const header = block.header === true;
  const grid = header && !first[0]?.trim();
  const target = anchor?.table === table ? anchor : null;

  const line = (cells: string[], row: number | null): JSX.Element => {
    const inRow = target !== null && target.row === row;
    return (
      <tr key={row ?? 'h'} id={rowId(table, row)} className={inRow && target.col === null ? 'hit' : undefined}>
        {cells.map((cell, col) => {
          // A hit on a header cell stands for its whole column.
          const hit = target !== null && target.col === col && (inRow || target.row === null);
          const scope = header && row === null ? 'col' : grid && col === 0 ? 'row' : undefined;
          const Cell = scope ? 'th' : 'td';
          return (
            <Cell key={col} scope={scope} data-col={col} className={hit ? 'hit' : undefined}>
              <Inline text={cell} />
            </Cell>
          );
        })}
      </tr>
    );
  };

  return (
    <div className="ga-table-scroll">
      <table className={grid ? 'ga-table grid' : 'ga-table'}>
        {header && <thead>{line(first, null)}</thead>}
        <tbody>
          {!header && line(first, null)}
          {body.map((cells, row) => line(cells, row))}
        </tbody>
      </table>
    </div>
  );
}

function Block({ b }: { b: GrammarContentBlock }): JSX.Element {
  switch (b.type) {
    case 'heading':
      return b.level === 3 ? (
        <h4 className="ga-h sub">
          <Inline text={b.text ?? ''} />
        </h4>
      ) : (
        <h3 className="ga-h">
          <Inline text={b.text ?? ''} />
        </h3>
      );
    case 'callout':
      return (
        <div className="ga-callout">
          {b.title && (
            <p className="ga-callout-title">
              <Inline text={b.title} />
            </p>
          )}
          <CalloutText text={b.text ?? ''} />
        </div>
      );
    case 'list':
      return <List items={b.items ?? []} ordered={b.ordered === true} />;
    case 'formula':
      // A fenced block is verbatim: its own line breaks, and no inline markup.
      return (
        <p className="ga-formula">
          {(b.text ?? '').split('\n').map((line, i) => (
            <span key={i} className="ga-formula-line">
              <MixedRuby text={line} />
            </span>
          ))}
        </p>
      );
    case 'example':
      return (
        <div className="ga-ex">
          <p className="ga-ex-ja" lang="ja">
            <Inline text={b.japanese ?? ''} />
          </p>
          {b.english && (
            <p className="ga-ex-en">
              <Inline text={b.english} />
            </p>
          )}
        </div>
      );
    default:
      return (
        <p className="ga-p">
          <Inline text={b.text ?? ''} />
        </p>
      );
  }
}

/** The body of a vault note page. A chart hit's `anchor` tints its cell, column or row and scrolls to it. */
export function NoteBlocks({ blocks, anchor }: { blocks: GrammarContentBlock[]; anchor: ChartAnchor | null }): JSX.Element {
  // An effect, not a layout effect: AppWindow's layout effect puts a newly opened item at the top, and
  // a child's layout effects run before its parent's. An anchor whose target is gone scrolls nowhere.
  useEffect(() => {
    if (!anchor) return;
    const row = document.getElementById(rowId(anchor.table, anchor.row));
    const target = anchor.col === null ? row : row?.querySelector<HTMLElement>(`[data-col="${anchor.col}"]`);
    // A grid's row labels stay at the left edge (ui.css), where a wide target would stop underneath them.
    const label = row?.querySelector<HTMLElement>('.ga-table.grid th:first-child');
    if (target && label) target.style.scrollMarginLeft = `${label.offsetWidth}px`;
    target?.scrollIntoView({ block: 'center' });
  }, [anchor, blocks]);

  let tables = 0;
  return (
    <>
      {blocks.map((b, i) => {
        if (b.type !== 'table') return <Block key={i} b={b} />;
        // The server skips a table without rows when it numbers them.
        return b.rows?.length ? <Table key={i} block={b} table={tables++} anchor={anchor} /> : null;
      })}
    </>
  );
}
