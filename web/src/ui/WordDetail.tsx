import { Fragment, useState, type JSX, type ReactNode } from 'react';
import { cleanGloss, formatDate, formatMonth, isTextbookSource, textbookTags } from '../lib/content';
import { headword } from '../lib/furigana';
import { pageGroups, type PageGroup, type SectionKey } from '../lib/pageLayout';
import { distinctTextbook, foldLessons, notePlaces, songLines } from '../lib/viewModel';
import type { Entry } from '../types';
import { DictionarySection } from './DictionarySection';
import { FormsSection } from './FormsSection';
import { KanjiSection } from './KanjiSection';
import { Occurrence } from './Occurrence';
import { Ruby } from './Ruby';
import type { Library } from './useLibrary';

/** Terms longer than this use the smaller headword size (same rule as the list's rows). */
const LONG_TERM = 9;
/** Mentions shown before "Show all N". */
const MENTIONS_SHOWN = 8;

const byDateDesc = (a: Entry, b: Entry): number =>
  a.source_ref < b.source_ref ? 1 : a.source_ref > b.source_ref ? -1 : 0;

/** "2024-05-09" → "May 2024"; null for anything that is not a date. */
function month(s: string | null | undefined): string | null {
  return s && /^\d{4}-\d{2}/.test(s) ? formatMonth(s) : null;
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }): JSX.Element {
  return (
    <section className="wd-sec">
      <h2>
        {title} <span className="count">{count.toLocaleString('en-US')}</span>
      </h2>
      {children}
    </section>
  );
}

/** Detail pane for a word, grammar note or sentence (design §7.3). The parent keys it by open item. */
export default function WordDetail({
  lib,
  onOpenNote,
}: {
  lib: Library;
  onOpenNote: (file: string) => void;
}): JSX.Element {
  const { open, word: data, loading, error } = lib.detail;
  const [allMentions, setAllMentions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  if (open?.type !== 'word') {
    // Design §7.2: a search with no matches leaves a one-line hint here, never while the list loads.
    const { list } = lib;
    const noMatches =
      open === null && !list.loading && list.error === null && list.rows.length === 0 && lib.loc.query.trim() !== '';
    return (
      <div className="detail-in">
        {noMatches && <p className="detail-hint">No matches. Press Esc to clear the search.</p>}
      </div>
    );
  }

  const w = open.word;
  const canOpen = Boolean(lib.status?.vaultPath);
  const chooseEntry = (entry: number | null): void => {
    if (w.normTerm === null) return;
    setSaving(true);
    setSaveError(false);
    lib
      .saveChoice(w.normTerm, entry)
      .catch(() => setSaveError(true))
      .finally(() => setSaving(false));
  };
  // A term can carry its own furigana (上手（じょうず）). A short headword shows the bare term with
  // the reading beside it; a long one (a sentence) keeps the furigana as ruby.
  const { base: termBase, reading, long } = headword(w.term, w.reading, LONG_TERM);
  const gloss = cleanGloss(w.gloss ?? data?.word?.gloss ?? null);
  const lessons = w.lessonCount;
  const first = month(data?.word?.first_seen);
  const last = month(data?.word?.last_seen);
  const meta: ReactNode[] = [];
  if (gloss.pos) meta.push(<span key="pos">{gloss.pos}</span>);
  for (const t of textbookTags(w.sources)) {
    meta.push(
      <span key={'tb:' + t} className="tag">
        {t}
      </span>,
    );
  }
  if (lessons > 0) meta.push(<span key="n">{lessons === 1 ? '1 lesson' : `${lessons.toLocaleString('en-US')} lessons`}</span>);
  if (first && last && first !== last) meta.push(<span key="span">{`${first} – ${last}`}</span>);

  const header = (
    <header className="wd-head">
      <div className="wd-hw-line">
        <h1 className={long ? 'wd-hw long' : 'wd-hw'}>
          {long ? <Ruby text={w.term} /> : <span lang="ja">{termBase}</span>}
        </h1>
        {reading !== null && (
          <span className="wd-reading" lang="ja">
            {reading}
          </span>
        )}
      </div>
      {gloss.text && <p className="wd-gloss">{gloss.text}</p>}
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
  );

  let groups: PageGroup[] = [];
  const sections: Partial<Record<SectionKey, ReactNode>> = {};
  if (!error && !loading && data) {
    const occ = data.occurrences;
    const textbook = distinctTextbook(occ);
    const lessonOcc = occ.filter((e) => e.source_type === 'lesson').sort(byDateDesc);
    // Grammar notes (and any other non-textbook source) sit with the lesson notes, after them.
    // Song lines have their own section.
    const otherNotes = occ.filter(
      (e) => e.source_type !== 'lesson' && e.source_type !== 'song' && !isTextbookSource(e.source_type),
    );
    const songOcc = songLines(occ, data.songs);
    const fold = foldLessons(w.term, lessonOcc);
    const plain = fold.folded ? lessonOcc.filter((e) => !fold.notes.includes(e)) : [];
    const notes = [...fold.notes, ...otherNotes];
    const mentions = data.mentions;
    const shownMentions = allMentions ? mentions : mentions.slice(0, MENTIONS_SHOWN);
    const refs = data.grammarRefs ?? [];

    if (data.reference) {
      if (data.reference.match !== 'none') {
        sections.dictionary = (
          <DictionarySection
            reference={data.reference}
            saving={saving}
            saveError={saveError}
            onChoose={chooseEntry}
            places={notePlaces(occ)}
            canOpen={canOpen}
            onOpenNote={onOpenNote}
          />
        );
      }
      const forms = data.reference.dictionary?.forms;
      if (forms) sections.forms = <FormsSection forms={forms} />;
      sections.kanji = (
        <KanjiSection kanji={data.reference.kanji} onOpen={(open) => lib.dispatch({ type: 'link', open })} />
      );
    }
    sections.notes = (
      <>
        {textbook.length > 0 && (
          <Section title="Textbook" count={textbook.length}>
            <ol className="occ">
              {textbook.map((e) => (
                <Occurrence key={e.id} entry={e} onOpenNote={onOpenNote} canOpen={canOpen} />
              ))}
            </ol>
          </Section>
        )}
        {plain.length > 0 && (
          <Section title="Studied on" count={plain.length}>
            <ul className="wd-dates">
              {plain.map((e) => (
                <li key={e.id}>
                  {canOpen && e.file ? (
                    <button
                      type="button"
                      className="wd-date"
                      aria-label={`Open the note of ${formatDate(e.source_ref)} in Obsidian`}
                      title="Open this note in Obsidian"
                      onClick={() => onOpenNote(e.file)}
                    >
                      <time dateTime={e.source_ref}>{formatDate(e.source_ref)}</time>
                    </button>
                  ) : (
                    <time className="wd-date" dateTime={e.source_ref}>
                      {formatDate(e.source_ref)}
                    </time>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        )}
        {notes.length > 0 && (
          <Section title={fold.folded ? 'Lesson notes' : 'Lessons'} count={notes.length}>
            <ol className="occ">
              {notes.map((e) => (
                <Occurrence key={e.id} entry={e} onOpenNote={onOpenNote} canOpen={canOpen} />
              ))}
            </ol>
          </Section>
        )}
        {songOcc.length > 0 && (
          <Section title="Songs" count={songOcc.length}>
            <ol className="occ">
              {songOcc.map(({ entry: e, slug }) => (
                <Occurrence
                  key={e.id}
                  entry={e}
                  onOpenNote={onOpenNote}
                  song={{
                    title: e.source_ref,
                    onOpen: slug === null ? null : () => lib.dispatch({ type: 'link', open: { type: 'song', slug } }),
                  }}
                />
              ))}
            </ol>
          </Section>
        )}
        {mentions.length > 0 && (
          <Section title="Mentioned in" count={mentions.length}>
            <ol className="occ">
              {shownMentions.map((e) => (
                <Occurrence key={e.id} entry={e} mark={termBase} onOpenNote={onOpenNote} canOpen={canOpen} />
              ))}
            </ol>
            {!allMentions && mentions.length > MENTIONS_SHOWN && (
              <button type="button" className="wd-more" onClick={() => setAllMentions(true)}>
                {`Show all ${mentions.length.toLocaleString('en-US')}`}
              </button>
            )}
          </Section>
        )}
        {refs.length > 0 && (
          <Section title="Related grammar" count={refs.length}>
            <ul className="wd-refs">
              {refs.map((g) => (
                <li key={g.slug}>
                  <button
                    type="button"
                    className="wd-ref"
                    onClick={() => lib.dispatch({ type: 'link', open: { type: 'grammar-point', slug: g.slug } })}
                  >
                    <span lang="ja">{g.title}</span>
                  </button>
                  {g.jlptLevel && <span className={`tag ${g.jlptLevel.toLowerCase()}`}>{g.jlptLevel}</span>}
                </li>
              ))}
            </ul>
          </Section>
        )}
      </>
    );
    groups = pageGroups({
      dictionary: sections.dictionary !== undefined,
      forms: sections.forms !== undefined,
      kanji: (data.reference?.kanji.length ?? 0) > 0,
      notes: [textbook, plain, notes, songOcc, mentions, refs].some((list) => list.length > 0),
    });
  }

  return (
    <div className="detail-in wd-page">
      <div className="wd-cols" data-groups={groups.length}>
        {header}
        {error ? (
          <p className="wd-error">{error}</p>
        ) : (
          groups.map((g, i) => (
            <div key={g.key} className="wd-group" data-slot={i + 1}>
              {g.sections.map((s) => (
                <Fragment key={s}>{sections[s]}</Fragment>
              ))}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
