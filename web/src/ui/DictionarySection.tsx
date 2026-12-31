import { Fragment, useState, type JSX, type ReactNode } from 'react';
import { formLabel, posLabels, senseTags } from '../lib/dictLabels';
import type { RefEntry, RefForm, RefSense, WordReference } from '../types';
import { JapaneseRuns } from './Ruby';

/** Senses shown before "Show all N". */
const SENSES_SHOWN = 5;

const DOT = ' · ';

/** The word types of sense `i` when they differ from those of the sense before it; the tag line covers the first. */
function changedPos(senses: RefSense[], i: number): string {
  if (i === 0) return '';
  const pos = posLabels(senses[i].pos).join(DOT);
  return pos === posLabels(senses[i - 1].pos).join(DOT) ? '' : pos;
}

/** The dictionary's spelling for a word found through a shortened form, then word types, then "Common word". */
function TagLine({ entry }: { entry: RefEntry }): JSX.Element | null {
  const { spelling, senses, common } = entry;
  const labels = [...posLabels(senses[0]?.pos ?? []), ...(common ? ['Common word'] : [])].join(DOT);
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

function Entry({ entry }: { entry: RefEntry }): JSX.Element {
  const [all, setAll] = useState(false);
  const { senses, alsoWritten, alsoRead, readingsAreAll, example } = entry;
  const shown = all ? senses : senses.slice(0, SENSES_SHOWN);
  return (
    <section className="wd-sec">
      <h2>
        Dictionary <span className="count">{senses.length.toLocaleString('en-US')}</span>
        <span className="dx-credit">JMdict</span>
      </h2>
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
        <button type="button" className="wd-more" onClick={() => setAll(true)}>
          {`Show all ${senses.length.toLocaleString('en-US')}`}
        </button>
      )}
      {(alsoWritten.length > 0 || alsoRead.length > 0 || example) && (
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
        </dl>
      )}
    </section>
  );
}

/** What the dictionary says about the word, once it is known which entry the word is. */
export function DictionarySection({ reference }: { reference: WordReference }): JSX.Element | null {
  const { match, dictionary } = reference;
  if ((match !== 'auto' && match !== 'chosen') || !dictionary) return null;
  return <Entry entry={dictionary} />;
}
