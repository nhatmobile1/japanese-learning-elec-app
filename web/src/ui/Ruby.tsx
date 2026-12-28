import { Fragment, useMemo, type JSX } from 'react';
import { parseFurigana, type RubySegment } from '../lib/furigana';
import { splitJapanese } from '../lib/inline';
import { markRuby } from '../lib/viewModel';

function segments(segs: RubySegment[]): JSX.Element[] {
  return segs.map((s, i) =>
    s.ruby !== undefined ? (
      <ruby key={i}>
        {s.base}
        <rt>{s.ruby}</rt>
      </ruby>
    ) : (
      <Fragment key={i}>{s.base}</Fragment>
    ),
  );
}

/**
 * Japanese text with 漢字（かな） notation typeset as ruby. `mark` highlights each literal
 * occurrence of a term, matched across ruby segments (the ruby of a covered segment is inside
 * the highlight).
 */
export function Ruby({ text, mark }: { text: string; mark?: string }): JSX.Element {
  const groups = useMemo(() => markRuby(parseFurigana(text), mark ?? ''), [text, mark]);
  return (
    <span lang="ja">
      {groups.map((g, i) =>
        g.hit ? <mark key={i}>{segments(g.segs)}</mark> : <Fragment key={i}>{segments(g.segs)}</Fragment>,
      )}
    </span>
  );
}

/** Mixed text with lang="ja" on each run of Japanese. */
export function JapaneseRuns({ text }: { text: string }): JSX.Element {
  return (
    <>
      {splitJapanese(text).map((r, i) =>
        r.ja ? (
          <span key={i} lang="ja">
            {r.text}
          </span>
        ) : (
          <Fragment key={i}>{r.text}</Fragment>
        ),
      )}
    </>
  );
}

/** JapaneseRuns with 漢字（かな） typeset as ruby. */
export function MixedRuby({ text }: { text: string }): JSX.Element {
  return (
    <>
      {parseFurigana(text).map((s, i) =>
        s.ruby !== undefined ? (
          <ruby key={i} lang="ja">
            {s.base}
            <rt>{s.ruby}</rt>
          </ruby>
        ) : (
          <JapaneseRuns key={i} text={s.base} />
        ),
      )}
    </>
  );
}
