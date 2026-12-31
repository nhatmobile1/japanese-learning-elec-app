import { useState, type JSX } from 'react';
import { FORM_COLUMN_LABELS, FORM_ROW_LABELS } from '../lib/dictLabels';
import type { RefFormCell, RefFormRow } from '../types';
import { JapaneseRuns } from './Ruby';

/** Rows of a long table shown before "Show all N" (design §6.5). */
const FORMS_SHOWN = 5;
/** The longest table that always shows whole. */
const FORMS_WHOLE = 7;

function Cell({ cell }: { cell: RefFormCell }): JSX.Element {
  return (
    <td>
      <span lang="ja">{cell.text}</span>
      {cell.reading !== null && (
        <span className="fm-reading" lang="ja">
          {cell.reading}
        </span>
      )}
    </td>
  );
}

/** The forms of a verb or adjective. Every row is rendered; the CSS decides which show. */
export function FormsSection({ forms }: { forms: RefFormRow[] }): JSX.Element {
  const [all, setAll] = useState(false);
  const short = forms.length > FORMS_WHOLE;
  return (
    <section className="wd-sec">
      <h2>Forms</h2>
      <table className={all ? 'fm-table fm-all' : 'fm-table'}>
        <thead>
          <tr>
            <td />
            <th scope="col">{FORM_COLUMN_LABELS.affirmative}</th>
            <th scope="col">{FORM_COLUMN_LABELS.negative}</th>
          </tr>
        </thead>
        <tbody>
          {forms.map(({ row, affirmative, negative }, i) => (
            <tr key={row} className={short && i >= FORMS_SHOWN ? 'fm-extra' : undefined}>
              <th scope="row">
                <JapaneseRuns text={FORM_ROW_LABELS[row]} />
              </th>
              <Cell cell={affirmative} />
              {negative ? <Cell cell={negative} /> : <td />}
            </tr>
          ))}
        </tbody>
      </table>
      {short && !all && (
        <button type="button" className="wd-more fm-more" onClick={() => setAll(true)}>
          {`Show all ${forms.length}`}
        </button>
      )}
    </section>
  );
}
