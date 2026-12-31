import { Fragment, useId, useLayoutEffect, useRef, useState, type JSX, type ReactNode, type RefObject } from 'react';
import { formLabel, posLabels, senseTags } from '../lib/dictLabels';
import type { RefCandidate, RefEntry, RefForm, RefSense, WordReference } from '../types';
import { JapaneseRuns } from './Ruby';

/** Senses shown before "Show all N". */
const SENSES_SHOWN = 5;
/** Candidate entries shown before "Show all N". */
const CANDIDATES_SHOWN = 6;
/** Places in the notes named above the candidates. */
const PLACES_SHOWN = 3;

const DOT = ' · ';

const num = (n: number): string => n.toLocaleString('en-US');

/** Word types, then "Common word". */
const tagText = (pos: string[], common: boolean): string =>
  [...posLabels(pos), ...(common ? ['Common word'] : [])].join(DOT);

interface Place {
  label: string;
  file: string;
}

/** The section's one heading; it takes the focus when the body under it is swapped. */
function Heading({ count, headRef }: { count: string | null; headRef: RefObject<HTMLHeadingElement | null> }): JSX.Element {
  return (
    <h2 ref={headRef} tabIndex={-1}>
      Dictionary {count !== null && <span className="count">{count}</span>}
      <span className="dx-credit">JMdict</span>
    </h2>
  );
}

/** The word types of sense `i` when they differ from those of the sense before it; the tag line covers the first. */
function changedPos(senses: RefSense[], i: number): string {
  if (i === 0) return '';
  const pos = posLabels(senses[i].pos).join(DOT);
  return pos === posLabels(senses[i - 1].pos).join(DOT) ? '' : pos;
}

/** The dictionary's spelling for a word found through a shortened form, then word types, then "Common word". */
function TagLine({ entry }: { entry: RefEntry }): JSX.Element | null {
  const { spelling, senses, common } = entry;
  const labels = tagText(senses[0]?.pos ?? [], common);
  if (!spelling && !labels) return null;
  return (
    <p className="dx-tags">
      {spelling && (
        <span className="dx-spelling">
          <span lang="ja">{spelling.form}</span>
          {spelling.reading && (
            <>
              {' '}
              <span lang="ja">{spelling.reading}</span>
            </>
          )}
        </span>
      )}
      {spelling && labels && DOT}
      <JapaneseRuns text={labels} />
    </p>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }): JSX.Element {
  return (
    <div className="occ-row dx-row">
      <dt className="occ-ref">{label}</dt>
      <dd className="occ-body">{children}</dd>
    </div>
  );
}

function Forms({ forms }: { forms: RefForm[] }): JSX.Element {
  return (
    <p className="dx-ja">
      {forms.map((form, i) => {
        const label = formLabel(form.info);
        return (
          <Fragment key={i}>
            {i > 0 && DOT}
            <span lang="ja">{form.text}</span>
            {label && <span className="dx-form"> {label}</span>}
          </Fragment>
        );
      })}
    </p>
  );
}

/** The entry itself. `onChange` is set when the owner chose it, and adds the row that leads back to the choice. */
function Entry({
  entry,
  saving,
  onChange,
}: {
  entry: RefEntry;
  saving: boolean;
  onChange: ((button: HTMLElement) => void) | null;
}): JSX.Element {
  const [all, setAll] = useState(false);
  const { senses, alsoWritten, alsoRead, readingsAreAll, example } = entry;
  const shown = all ? senses : senses.slice(0, SENSES_SHOWN);
  return (
    <>
      <TagLine entry={entry} />
      <ol className="occ">
        {shown.map((sense, i) => {
          const pos = changedPos(senses, i);
          const about = [...senseTags(sense), ...sense.notes].join(DOT);
          return (
            <li key={i} className="occ-row dx-row">
              <div className="occ-ref">{i + 1}</div>
              <div className="occ-body">
                {pos && (
                  <p className="dx-small">
                    <JapaneseRuns text={pos} />
                  </p>
                )}
                <p className="dx-gloss">
                  <JapaneseRuns text={sense.glosses.join('; ')} />
                </p>
                {about && (
                  <p className="dx-small">
                    <JapaneseRuns text={about} />
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {shown.length < senses.length && (
        <button type="button" className="wd-more" disabled={saving} onClick={() => setAll(true)}>
          {`Show all ${num(senses.length)}`}
        </button>
      )}
      {(alsoWritten.length > 0 || alsoRead.length > 0 || example || onChange) && (
        <dl className="dx-rows">
          {alsoWritten.length > 0 && (
            <Row label="Also written">
              <Forms forms={alsoWritten} />
            </Row>
          )}
          {alsoRead.length > 0 && (
            <Row label={readingsAreAll ? 'Reading' : 'Also read'}>
              <Forms forms={alsoRead} />
            </Row>
          )}
          {example && (
            <Row label="Example">
              <p className="dx-ja" lang="ja">
                {example.ja}
              </p>
              <div className="dx-ex">
                <p className="dx-en">
                  <JapaneseRuns text={example.en} />
                </p>
                <span className="dx-credit">Tatoeba</span>
              </div>
            </Row>
          )}
          {onChange && (
            <Row label="Your choice">
              <button type="button" className="wd-more" disabled={saving} onClick={(e) => onChange(e.currentTarget)}>
                Change
              </button>
            </Row>
          )}
        </dl>
      )}
    </>
  );
}

/** The places the word is in the notes, so its lesson can be looked at before choosing. */
function Places({
  places,
  saving,
  canOpen,
  onOpenNote,
}: {
  places: Place[];
  saving: boolean;
  canOpen: boolean;
  onOpenNote: (file: string) => void;
}): JSX.Element | null {
  if (places.length === 0) return null;
  const more = places.length - PLACES_SHOWN;
  return (
    <p className="dx-places">
      <span>In your notes:</span>
      {places.slice(0, PLACES_SHOWN).map((place, i) =>
        canOpen && place.file ? (
          <button
            key={i}
            type="button"
            className="wd-date"
            title="Open this note in Obsidian"
            disabled={saving}
            onClick={() => onOpenNote(place.file)}
          >
            <JapaneseRuns text={place.label} />
          </button>
        ) : (
          <span key={i} className="wd-date">
            <JapaneseRuns text={place.label} />
          </span>
        ),
      )}
      {more > 0 && <span>{`and ${num(more)} more below`}</span>}
    </p>
  );
}

function CandidateRow({
  candidate,
  isCurrent,
  saving,
  onUse,
}: {
  candidate: RefCandidate;
  isCurrent: boolean;
  saving: boolean;
  onUse: (button: HTMLElement) => void;
}): JSX.Element {
  const { headword, reading, common, pos, senses, senseCount } = candidate;
  const labels = tagText(pos, common);
  const more = senseCount - senses.length;
  // The button is named by its own words, the headword and the reading, each read in its own language.
  const id = useId();
  const buttonId = `${id}-use`;
  const headwordId = `${id}-headword`;
  const readingId = `${id}-reading`;
  const meaningId = `${id}-meaning`;
  return (
    <li className="occ-row dx-row">
      <div id={headwordId} className="dx-hw" lang="ja">
        {headword}
      </div>
      <div className="occ-body dx-cand">
        <div className="dx-cand-text">
          {(reading || labels) && (
            <p className="dx-small">
              {reading && (
                <span id={readingId} className="dx-spelling" lang="ja">
                  {reading}
                </span>
              )}
              {reading && labels && DOT}
              <JapaneseRuns text={labels} />
            </p>
          )}
          {senses.map((glosses, i) => (
            <p key={i} id={i === 0 ? meaningId : undefined} className="dx-gloss">
              <JapaneseRuns text={glosses.join('; ')} />
            </p>
          ))}
          {more > 0 && <p className="dx-small">{more === 1 ? 'and 1 more meaning' : `and ${num(more)} more meanings`}</p>}
        </div>
        {isCurrent ? (
          <span className="dx-current">Current choice</span>
        ) : (
          <button
            id={buttonId}
            type="button"
            className="wd-more"
            aria-labelledby={[buttonId, headwordId, ...(reading ? [readingId] : [])].join(' ')}
            aria-describedby={senses.length > 0 ? meaningId : undefined}
            disabled={saving}
            onClick={(e) => onUse(e.currentTarget)}
          >
            Use this entry
          </button>
        )}
      </div>
    </li>
  );
}

/** The entries the word may be, each with a button to settle on it. */
function Candidates({
  candidates,
  current,
  saving,
  saveError,
  onChoose,
  onCancel,
  children,
}: {
  candidates: RefCandidate[];
  /** The entry chosen before, if any. */
  current: number | null;
  saving: boolean;
  saveError: boolean;
  onChoose: (entry: number | null, button: HTMLElement) => void;
  /** Null when there is nothing to go back to. */
  onCancel: ((button: HTMLElement) => void) | null;
  children: ReactNode;
}): JSX.Element {
  const [all, setAll] = useState(false);
  // A failure belongs to these rows: after Cancel and Change the old one is not shown again.
  const [tried, setTried] = useState(false);
  const shown = all ? candidates : candidates.slice(0, CANDIDATES_SHOWN);
  const choose = (entry: number | null, button: HTMLElement): void => {
    setTried(true);
    onChoose(entry, button);
  };
  return (
    <>
      <p className="dx-lead">Your note fits more than one dictionary word. Choose the one you mean.</p>
      {tried && saveError && (
        <p className="dx-lead" role="alert">
          Couldn't save your choice.
        </p>
      )}
      {children}
      <ul className="occ dx-cands">
        {shown.map((c) => (
          <CandidateRow
            key={c.seq}
            candidate={c}
            isCurrent={c.seq === current}
            saving={saving}
            onUse={(button) => choose(c.seq, button)}
          />
        ))}
      </ul>
      {shown.length < candidates.length && (
        <button type="button" className="wd-more" disabled={saving} onClick={() => setAll(true)}>
          {`Show all ${num(candidates.length)}`}
        </button>
      )}
      <div className="dx-foot">
        <button type="button" className="wd-more" disabled={saving} onClick={(e) => choose(null, e.currentTarget)}>
          None of these
        </button>
        {onCancel && (
          <button type="button" className="wd-more" disabled={saving} onClick={(e) => onCancel(e.currentTarget)}>
            Cancel
          </button>
        )}
      </div>
    </>
  );
}

/** What the dictionary says about the word, or the choice between the entries it may be. */
export function DictionarySection({
  reference,
  saving,
  saveError,
  onChoose,
  places,
  canOpen,
  onOpenNote,
}: {
  reference: WordReference;
  saving: boolean;
  saveError: boolean;
  /** Null: none of the entries. */
  onChoose: (entry: number | null) => void;
  places: Place[];
  canOpen: boolean;
  onOpenNote: (file: string) => void;
}): JSX.Element | null {
  const { match, dictionary, candidates } = reference;
  // The answer "Change" was pressed on; a saved choice brings a new one, which closes the rows.
  const [changing, setChanging] = useState<WordReference | null>(null);
  const choosing = match === 'ambiguous' || changing === reference;

  // A pressed button goes with the body it was in, or loses the focus while disabled for a save. Once
  // that is over the focus returns to it, or to the heading when it is gone; it is never taken from elsewhere.
  const headRef = useRef<HTMLHeadingElement>(null);
  const pressed = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const button = pressed.current;
    if (saving || !button) return;
    pressed.current = null;
    if (document.activeElement !== document.body) return;
    (button.isConnected ? button : headRef.current)?.focus();
  }, [saving, choosing, reference]);

  const change = (button: HTMLElement): void => {
    pressed.current = button;
    setChanging(reference);
  };

  let count: string | null = null;
  let body: ReactNode;
  if (choosing) {
    count = `${num(candidates.length)} possible entries`;
    body = (
      <Candidates
        candidates={candidates}
        current={match === 'chosen' && dictionary ? dictionary.seq : null}
        saving={saving}
        saveError={saveError}
        onChoose={(entry, button) => {
          pressed.current = button;
          onChoose(entry);
        }}
        onCancel={
          match === 'ambiguous'
            ? null
            : (button) => {
                pressed.current = button;
                setChanging(null);
              }
        }
      >
        <Places places={places} saving={saving} canOpen={canOpen} onOpenNote={onOpenNote} />
      </Candidates>
    );
  } else if (match === 'dismissed') {
    body = (
      <>
        <p className="dx-lead">You chose none of the dictionary's entries for this word.</p>
        <button type="button" className="wd-more" disabled={saving} onClick={(e) => change(e.currentTarget)}>
          Change
        </button>
      </>
    );
  } else if ((match === 'auto' || match === 'chosen') && dictionary) {
    count = num(dictionary.senses.length);
    body = <Entry entry={dictionary} saving={saving} onChange={match === 'chosen' ? change : null} />;
  } else {
    return null;
  }
  return (
    <section className="wd-sec">
      <Heading count={count} headRef={headRef} />
      {body}
    </section>
  );
}
