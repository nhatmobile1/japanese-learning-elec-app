/** The words the owner's notes already have, and the spelling they give a textbook word (design 5.5). */
import { DatabaseSync } from 'node:sqlite';
import type { Reference } from '../dict/reference.js';
import { isKanaOnly, kataToHira, normalizeTerm } from '../lib/japanese.js';
import { matchOf } from './dictionary.js';
import { withoutGroups } from './place.js';
import type { Line } from './types.js';

export interface NoteWord { term: string; reading: string | null; occurrences: number; seq: number | null }

/** The vocabulary words of a copy of the notes index, opened read-only, each with its single dictionary entry or null. */
export function loadNoteWords(indexFile: string, ref: Reference): NoteWord[] {
  const db = new DatabaseSync(indexFile, { readOnly: true });
  try {
    const rows = db.prepare("SELECT term, reading, gloss, occurrence_count FROM words WHERE kind = 'vocab'").all();
    return rows.map((row) => {
      const term = row.term as string;
      const reading = row.reading as string | null;
      const { seq } = matchOf(ref, { term, reading, gloss: (row.gloss as string | null) ?? '' });
      return { term, reading, occurrences: row.occurrence_count as number, seq };
    });
  } finally {
    db.close();
  }
}

/** The kana a word is read as, for comparing two spellings; null when the notes do not say. */
function spokenAs({ term, reading }: { term: string; reading: string | null }): string | null {
  const bare = withoutGroups(term);
  const kana = withoutGroups(reading ?? '') || (isKanaOnly(bare) ? bare : '');
  return kana ? kataToHira(kana) : null;
}

/**
 * The term and reading of `line` once it is written `term`. A kana word gets no reading: the line's
 * leading context note goes in front of the term (［電話を～］かける), and a trailing ［な］ stays
 * behind it unless the term ends in な.
 */
function respelled(line: Line, term: string): Pick<Line, 'term' | 'reading'> {
  if (isKanaOnly(term)) {
    const note = /^［[^］]*］/.exec(line.reading ?? line.term)?.[0] ?? '';
    const trailingNa = [line.term, line.reading].some((part) => part?.endsWith('［な］'));
    return { term: `${note}${term}${trailingNa && !term.endsWith('な') ? '［な］' : ''}`, reading: null };
  }
  const reading = line.reading ?? line.term;
  if (!term.endsWith('な') || line.term.endsWith('な')) return { term, reading };
  return { term, reading: `${reading.replace(/［な］$/, '')}な` };
}

/**
 * Design 5.5. `from` is the spelling replaced, or null when the line is unchanged.
 * The note word must be the same entry, read the same; only for a な-adjective line
 * (one with ［な］) may it be read with one final な more. `respelled` says how the new
 * spelling is written.
 */
export function matchSpelling(line: Line, notes: NoteWord[], seqOf: (line: Line) => number | null): { line: Line; from: string | null } {
  const unchanged = { line, from: null };
  const own = normalizeTerm(line.term);
  if (notes.some((note) => normalizeTerm(note.term) === own)) return unchanged;

  const seq = seqOf(line);
  const spoken = spokenAs(line);
  if (seq === null || spoken === null) return unchanged;

  const naAdjective = [line.term, line.reading].some((part) => part?.includes('［な］'));
  const readAlike = (note: NoteWord) => {
    const theirs = spokenAs(note);
    return theirs === spoken || (naAdjective && theirs === `${spoken}な`);
  };

  const [best] = notes
    // A term with a group, furigana or a space is a phrase as noted, not a spelling to copy.
    .filter((note) => note.seq === seq && readAlike(note) && !/[［（\s]/.test(note.term))
    .sort((a, b) => b.occurrences - a.occurrences || (a.term < b.term ? -1 : 1));
  if (!best) return unchanged;

  return { line: { ...respelled(line, best.term), gloss: line.gloss }, from: line.term };
}
