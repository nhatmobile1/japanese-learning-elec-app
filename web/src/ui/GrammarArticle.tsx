import { Fragment, type JSX, type ReactNode } from 'react';
import { cleanGloss } from '../lib/content';
import { splitConjugationLines, splitFormulaLines } from '../lib/formula';
import { parseFurigana } from '../lib/furigana';
import { visibleBlocks } from '../lib/grammarBlocks';
import type { WordRef } from '../lib/viewModel';
import type { GrammarContentBlock, GrammarDetailResponse } from '../types';
import { Inline, NoteBlocks } from './NoteBlocks';
import { JapaneseRuns, Ruby } from './Ruby';
import type { Library } from './useLibrary';

/** Kana or kanji: a category such as だ/です is Japanese, "Verb Form" is not. */
const JAPANESE = /[぀-ヿ㐀-鿿]/;

/**
 * Mixed English/Japanese article text (paragraphs, headings, table cells). 漢字（かな） becomes ruby
 * marked lang="ja"; the rest stays in the page language, and the text's font stack falls back to
 * the Japanese text face for the Japanese fragments.
 */
function Mixed({ text }: { text: string }): JSX.Element {
  return (
    <>
      {parseFurigana(text).map((s, i) =>
        s.ruby !== undefined ? (
          <ruby key={i} lang="ja">
            {s.base}
            <rt>{s.ruby}</rt>
          </ruby>
        ) : (
          <Fragment key={i}>{s.base}</Fragment>
        ),
      )}
    </>
  );
}

/** One article block, ported from the old GrammarDetail renderer and restyled (design §7.4). */
function Block({ b }: { b: GrammarContentBlock }): JSX.Element {
  switch (b.type) {
    case 'heading':
      return (
        <h3 className="ga-h">
          <Mixed text={b.text ?? ''} />
        </h3>
      );
    case 'paragraph':
      return (
        <p className="ga-p">
          <Mixed text={b.text ?? ''} />
        </p>
      );
    case 'formula':
      // Tofugu formulas carry the equations in `japanese` (fixture-style ones in `text`).
      return (
        <p className="ga-formula">
          {splitFormulaLines(b.text ?? b.japanese ?? '').map((line, i) => (
            <span key={i} className="ga-formula-line">
              <Ruby text={line} />
            </span>
          ))}
        </p>
      );
    case 'table':
      return (
        <div className="ga-table-scroll">
          <table className="ga-table">
            <tbody>
              {(b.rows ?? []).map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>
                      {j === 1 && row.length === 2 ? (
                        splitConjugationLines(cell).map((line, k) => (
                          <span key={k} className="ga-cell-line">
                            <Mixed text={line} />
                          </span>
                        ))
                      ) : (
                        <Mixed text={cell} />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return (
        <div className="ga-ex">
          <p className="ga-ex-ja">
            <Ruby text={b.japanese ?? ''} />
          </p>
          {b.english && <p className="ga-ex-en">{b.english}</p>}
        </div>
      );
  }
}

function noteRef(n: GrammarDetailResponse['lessonNotes'][number]): WordRef {
  return {
    normTerm: n.normTerm,
    term: n.term,
    reading: n.reading,
    gloss: n.gloss,
    kind: n.kind,
    sources: n.sources,
    lessonCount: n.lessonCount,
  };
}

/** Detail pane for a grammar-guide point (design §7.4). The parent keys it by open item. */
export default function GrammarArticle({ lib }: { lib: Library }): JSX.Element {
  const { open, point: data, error } = lib.detail;
  // Until the point loads the pane stays empty; a failed load shows only the error (no header data).
  if (!data) {
    return <div className="detail-in">{error && <p className="wd-error">{error}</p>}</div>;
  }

  const { point, lessonNotes } = data;
  // A page made from the owner's own note: its own renderer, and no lesson section.
  const note = point.source === 'notes';
  const content = data.content?.content ?? [];
  const blocks = note ? content : visibleBlocks(content);
  const category = point.categories[0];
  const meta: ReactNode[] = [];
  if (note) {
    meta.push(
      <span key="note" className="tag lesson">
        Your notes
      </span>,
    );
    if (point.file) {
      meta.push(
        <span key="file">
          <JapaneseRuns text={point.file} />
        </span>,
      );
    }
  }
  if (point.jlptLevel) {
    meta.push(
      <span key="jlpt" className={`tag ${point.jlptLevel.toLowerCase()}`}>
        {point.jlptLevel}
      </span>,
    );
  }
  if (category) {
    meta.push(
      <span key="cat" lang={JAPANESE.test(category) ? 'ja' : undefined}>
        {category}
      </span>,
    );
  }
  if (point.source === 'lessons') {
    meta.push(
      <span key="lessons" className="tag">
        From your lessons
      </span>,
    );
  }

  return (
    <div className="detail-in">
      <header className="wd-head">
        <h1 className="ga-title">
          <span lang="ja">{point.title}</span>
        </h1>
        {point.description && <p className="ga-desc">{note ? <Inline text={point.description} /> : point.description}</p>}
        {meta.length > 0 && (
          <div className="wd-meta">
            {meta.flatMap((m, i) =>
              i === 0
                ? [m]
                : [
                    <span key={'dot' + i} className="wd-dot" aria-hidden="true">
                      ·
                    </span>,
                    m,
                  ],
            )}
          </div>
        )}
      </header>
      {!note && lessonNotes.length > 0 && (
        <section className="wd-sec">
          <h2>
            From your lessons <span className="count">{lessonNotes.length.toLocaleString('en-US')}</span>
          </h2>
          <ul className="ga-notes">
            {lessonNotes.map((n) => {
              const gloss = cleanGloss(n.gloss).text;
              return (
                <li key={n.normTerm}>
                  <button
                    type="button"
                    className="ga-note"
                    onClick={() => lib.dispatch({ type: 'link', open: { type: 'word', word: noteRef(n) } })}
                  >
                    <span className="ga-note-term">
                      <Ruby text={n.term} />
                    </span>
                    {gloss && <span className="ga-note-gloss">{gloss}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {blocks.length > 0 && (
        <div className="ga-body">
          {note ? (
            <NoteBlocks blocks={blocks} anchor={(open?.type === 'grammar-point' && open.anchor) || null} />
          ) : (
            blocks.map((b, i) => <Block key={i} b={b} />)
          )}
        </div>
      )}
    </div>
  );
}
