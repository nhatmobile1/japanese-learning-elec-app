import { Fragment, useState, type JSX, type ReactNode } from 'react';
import { gradeLabel, kunParts } from '../lib/dictLabels';
import { wordRow, type OpenItem } from '../lib/viewModel';
import type { RefKanji } from '../types';
import { JapaneseRuns } from './Ruby';

/** Kanji shown before "Show all N". */
const KANJI_SHOWN = 4;
/** Words shown under a kanji before "Show all N". */
const KANJI_WORDS_SHOWN = 5;

function Readings({ kun, on }: { kun: string[]; on: string[] }): JSX.Element | null {
  if (kun.length === 0 && on.length === 0) return null;
  return (
    <p className="kj-readings" lang="ja">
      {kun.length > 0 && (
        <span>
          <span className="kj-label">訓</span>{' '}
          {kun.map((reading, i) => {
            const { stem, okurigana } = kunParts(reading);
            return (
              <Fragment key={i}>
                {i > 0 && '、'}
                {stem}
                {okurigana && <span className="kj-okurigana">{okurigana}</span>}
              </Fragment>
            );
          })}
        </span>
      )}
      {on.length > 0 && (
        <span>
          <span className="kj-label">音</span> {on.join('、')}
        </span>
      )}
    </p>
  );
}

function Facts({ kanji }: { kanji: RefKanji }): JSX.Element | null {
  const { strokes, parts } = kanji;
  const grade = gradeLabel(kanji.grade);
  const facts: ReactNode[] = [];
  if (strokes !== null) facts.push(strokes === 1 ? '1 stroke' : `${strokes} strokes`);
  if (grade) facts.push(grade);
  if (parts.length > 0) {
    facts.push(
      <>
        parts <span lang="ja">{parts.join(' ')}</span>
      </>,
    );
  }
  if (facts.length === 0) return null;
  return (
    <p className="kj-facts">
      {facts.map((fact, i) => (
        <Fragment key={i}>
          {i > 0 && ' · '}
          {fact}
        </Fragment>
      ))}
    </p>
  );
}

/** The owner's other words written with one kanji; each opens its page. */
function KanjiWords({ kanji, onOpen }: { kanji: RefKanji; onOpen: (open: OpenItem) => void }): JSX.Element | null {
  const [all, setAll] = useState(false);
  const { literal, words } = kanji;
  if (words.length === 0) return null;
  const shown = all ? words : words.slice(0, KANJI_WORDS_SHOWN);
  const count = words.length.toLocaleString('en-US');
  return (
    <>
      <h3 className="kj-words-h">
        Your words with <span lang="ja">{literal}</span> <span className="count">{count}</span>
      </h3>
      <ul className="kj-words">
        {shown.map((word) => {
          const row = wordRow(word);
          return (
            <li key={row.key}>
              <button type="button" className="kj-word" onClick={() => onOpen(row.open)}>
                <span className="kj-word-term" lang="ja">
                  {row.term}
                </span>
                {row.reading !== null && !row.long && (
                  <span className="kj-word-reading" lang="ja">
                    {row.reading}
                  </span>
                )}
                <span className="kj-word-gloss">
                  <JapaneseRuns text={row.gloss} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length < words.length && (
        <button type="button" className="wd-more" onClick={() => setAll(true)}>
          {`Show all ${count}`}
        </button>
      )}
    </>
  );
}

/** The kanji of the word, each with its meanings, readings, facts and the owner's words that share it. */
export function KanjiSection({
  kanji,
  onOpen,
}: {
  kanji: RefKanji[];
  onOpen: (open: OpenItem) => void;
}): JSX.Element | null {
  const [all, setAll] = useState(false);
  if (kanji.length === 0) return null;
  const shown = all ? kanji : kanji.slice(0, KANJI_SHOWN);
  return (
    <section className="wd-sec">
      <h2>
        Kanji <span className="count">{kanji.length.toLocaleString('en-US')}</span>
        <span className="dx-credit">KANJIDIC</span>
      </h2>
      <ul className="occ">
        {shown.map((k) => (
          <li key={k.literal} className="occ-row">
            <div className="kj-char" lang="ja">
              {k.literal}
            </div>
            <div className="occ-body">
              {k.meanings.length > 0 && (
                <p className="dx-gloss">
                  <JapaneseRuns text={k.meanings.join(', ')} />
                </p>
              )}
              <Readings kun={k.kun} on={k.on} />
              <Facts kanji={k} />
              <KanjiWords kanji={k} onOpen={onOpen} />
            </div>
          </li>
        ))}
      </ul>
      {shown.length < kanji.length && (
        <button type="button" className="wd-more" onClick={() => setAll(true)}>
          {`Show all ${kanji.length.toLocaleString('en-US')}`}
        </button>
      )}
    </section>
  );
}
