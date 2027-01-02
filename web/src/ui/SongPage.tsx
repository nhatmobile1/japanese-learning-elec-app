import type { JSX } from 'react';
import { cleanGloss, splitLine } from '../lib/content';
import type { WordRef } from '../lib/viewModel';
import type { SearchResultWord, SongWordLine } from '../types';
import { setPref, usePrefs } from './appearance';
import { JapaneseRuns, MixedRuby, Ruby } from './Ruby';
import type { Library } from './useLibrary';

function wordRef(w: SearchResultWord): WordRef {
  return {
    normTerm: w.normTerm,
    term: w.term,
    reading: w.reading,
    gloss: w.gloss,
    kind: w.kind,
    sources: w.sources,
    lessonCount: w.lessonCount,
  };
}

/** One word of the song, as written there. It is a button only when it has a word page to open. */
function WordRow({ line, lib }: { line: SongWordLine; lib: Library }): JSX.Element {
  const gloss = cleanGloss(line.gloss).text;
  const word = line.word;
  const content = (
    <>
      <span className="ga-note-term">
        <Ruby text={splitLine(line.raw).ja} />
      </span>
      {gloss && (
        <span className="ga-note-gloss">
          <JapaneseRuns text={gloss} />
        </span>
      )}
    </>
  );
  if (!word) return <div className="ga-note">{content}</div>;
  return (
    <button
      type="button"
      className="ga-note"
      onClick={() => lib.dispatch({ type: 'link', open: { type: 'word', word: wordRef(word) } })}
    >
      {content}
    </button>
  );
}

/** Detail pane for a song: the sing-along sheet and the song's words. The parent keys it by open item. */
export default function SongPage({ lib }: { lib: Library }): JSX.Element {
  const { song: data, error } = lib.detail;
  const english = usePrefs().songEnglish;
  // Until the song loads the pane stays empty; a failed load shows only the error.
  if (!data) {
    return <div className="detail-in">{error && <p className="wd-error">{error}</p>}</div>;
  }

  const { song, stanzas, words } = data;
  return (
    <div className={english ? 'detail-in sg-page' : 'detail-in sg-page no-en'}>
      <div className="sg-cols" data-words={words.length > 0}>
        <header className="wd-head">
          <h1 className="ga-title">
            <Ruby text={song.titleRuby} />
          </h1>
          {song.artist && (
            <p className="sg-artist">
              <MixedRuby text={song.artist} />
            </p>
          )}
          <div className="sg-bar">
            <span className="tag lesson">Your notes</span>
            <span className="wd-dot" aria-hidden="true">
              ·
            </span>
            <span>
              <JapaneseRuns text={song.file} />
            </span>
            <div className="seg" role="group" aria-label="Translation">
              <button type="button" aria-pressed={english} onClick={() => setPref('songEnglish', true)}>
                With English
              </button>
              <button type="button" aria-pressed={!english} onClick={() => setPref('songEnglish', false)}>
                Japanese only
              </button>
            </div>
          </div>
        </header>
        {stanzas.length > 0 && (
          <div className="sg-lines">
            {stanzas.map((lines, s) => (
              <div key={s} className="sg-stanza">
                {lines.map((line, i) => (
                  <div key={i} className="sg-line">
                    <p className="sg-ja">
                      <Ruby text={line.ja} />
                    </p>
                    {line.en !== null && (
                      <p className="sg-en">
                        <JapaneseRuns text={line.en} />
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
        {words.length > 0 && (
          <section className="wd-sec sg-words">
            <h2>
              Words in this song <span className="count">{words.length.toLocaleString('en-US')}</span>
            </h2>
            <ul className="ga-notes">
              {words.map((w) => (
                <li key={w.id}>
                  <WordRow line={w} lib={lib} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
