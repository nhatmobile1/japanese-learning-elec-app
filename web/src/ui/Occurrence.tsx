import type { JSX } from 'react';
import { splitLine } from '../lib/content';
import { occurrenceRef } from '../lib/viewModel';
import type { Entry } from '../types';
import { JapaneseRuns, Ruby } from './Ruby';

/** Japanese half through Ruby, English half beneath; either may be empty. */
function Line({ raw, mark }: { raw: string; mark?: string }): JSX.Element {
  const { ja, en } = splitLine(raw);
  return (
    <>
      {ja && (
        <p className="occ-ja">
          <Ruby text={ja} mark={mark} />
        </p>
      )}
      {en && <p className="occ-en">{en}</p>}
    </>
  );
}

/**
 * One occurrence row (design §7.3): the date or textbook tag on the left, which opens the note
 * in Obsidian, and the line with its parent and children on the right. With `canOpen` false (no
 * vault path) the left cell is plain text. With `song` the left cell is the song's title instead,
 * which opens the song's page when `onOpen` is set.
 */
export function Occurrence({
  entry,
  mark,
  onOpenNote,
  canOpen = true,
  song,
}: {
  entry: Entry;
  mark?: string;
  onOpenNote: (file: string) => void;
  canOpen?: boolean;
  song?: { title: string; onOpen: (() => void) | null };
}): JSX.Element {
  const ref = occurrenceRef(entry);
  const label =
    ref.kind === 'date' ? (
      <time dateTime={entry.source_ref}>{ref.text}</time>
    ) : (
      <>
        <span className="tag">
          <JapaneseRuns text={ref.text} />
        </span>
        {ref.section && (
          <span className="occ-sect" lang="ja">
            {ref.section}
          </span>
        )}
      </>
    );
  const parent = entry.parent ? splitLine(entry.parent.raw) : null;
  const children = entry.children ?? [];

  return (
    <li className="occ-row">
      <div className="occ-ref">
        {song ? (
          song.onOpen ? (
            <button
              type="button"
              className="occ-open occ-song"
              aria-label="Open this song"
              title="Open this song"
              onClick={song.onOpen}
            >
              <JapaneseRuns text={song.title} />
            </button>
          ) : (
            <JapaneseRuns text={song.title} />
          )
        ) : canOpen && entry.file ? (
          <button
            type="button"
            className="occ-open"
            aria-label="Open this note in Obsidian"
            title="Open this note in Obsidian"
            onClick={() => onOpenNote(entry.file)}
          >
            {label}
          </button>
        ) : (
          label
        )}
      </div>
      <div className="occ-body">
        {parent && (
          <p className="occ-ctx">
            {parent.ja && <Ruby text={parent.ja} />}
            {parent.en && (
              <>
                {parent.ja && ' — '}
                {parent.en}
              </>
            )}
          </p>
        )}
        <div className={parent ? 'occ-line nested' : 'occ-line'}>
          <Line raw={entry.raw} mark={mark} />
        </div>
        {children.map((c) => (
          <div key={c.id} className="occ-kid">
            <Line raw={c.raw} />
          </div>
        ))}
      </div>
    </li>
  );
}
