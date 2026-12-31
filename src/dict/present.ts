/** Shapes a match into what the word page receives (spec §7.3 to §7.5, §7.7). */
import { hasKanji } from '../lib/japanese.js';
import { isSearchOnly, matchWord, type Candidate, type MatchResult, type OwnWord } from './match.js';
import type { Reference } from './reference.js';
import type {
  DictEntry, DictForm, DictReading, RefCandidate, RefEntry, RefForm, RefKanji, RefSense, WordReference,
} from './types.js';

/** True when the notes already hold an example of the word: a nested line or a sentence (spec §7.4). */
export function hasOwnExample(
  occurrences: { children?: unknown[] }[],
  mentions: { kind: string; parent_id: number | null }[],
): boolean {
  return occurrences.some((o) => (o.children?.length ?? 0) > 0)
    || mentions.some((m) => m.kind === 'sentence' || m.parent_id !== null);
}

const appliesTo = (reading: DictReading, form: string) => reading.restr.length === 0 || reading.restr.includes(form);
const refForm = ({ text, info }: DictForm): RefForm => ({ text, info });

/** The word's own form and reading, as one candidate entry sees them. */
interface Own {
  /** Null when the word matched through a reading. */
  written: string | null;
  reading: string | null;
  /** The own reading, when it is one of the entry's. */
  entryReading: DictReading | null;
}

function ownOf(m: MatchResult, { entry, form, kind }: Candidate): Own {
  const reading = kind === 'k' ? m.reading : m.form;
  return {
    written: kind === 'k' ? form : null,
    reading,
    entryReading: entry.readings.find((r) => r.text === reading) ?? null,
  };
}

/** The senses not kept for another written form or another reading. */
function sensesFor(entry: DictEntry, { written, entryReading }: Own): RefSense[] {
  return entry.senses
    .filter((s) => written === null || s.stagk.length === 0 || s.stagk.includes(written))
    .filter((s) => entryReading === null || s.stagr.length === 0 || s.stagr.includes(entryReading.text))
    .map((s) => ({
      pos: s.pos, glosses: s.gloss.map((g) => g.text), field: s.field, misc: s.misc, dial: s.dial, notes: s.info,
    }));
}

/** The best stored sentence: under the own written form, then another one, then a reading when nothing has kanji. */
function exampleFor(ref: Reference, entry: DictEntry, { written }: Own): RefEntry['example'] {
  const headwords = entry.kanji.filter((k) => k.text !== written && !isSearchOnly(k)).map((k) => k.text);
  if (written !== null) headwords.unshift(written);
  if (!entry.kanji.some((k) => hasKanji(k.text))) headwords.push(...entry.readings.map((r) => r.text));
  for (const headword of headwords) {
    const link = ref.links(headword).find((l) =>
      (l.reading === null || entry.readings.some((r) => r.text === l.reading))
      && (l.seq === null || l.seq === entry.seq));
    if (link) return { ja: link.ja, en: link.en };
  }
  return null;
}

/** The dictionary's spelling of a shortened word. The reading is null when the form is itself a reading. */
function spellingFor(entry: DictEntry, { written, entryReading }: Own, form: string): RefEntry['spelling'] {
  if (written === null) return { form, reading: null };
  const reading = entryReading ?? entry.readings.find((r) => appliesTo(r, written));
  return { form, reading: reading?.text ?? null };
}

export function entryPayload(ref: Reference, m: MatchResult, withExample: boolean): RefEntry | null {
  if (!m.entry || !m.matched) return null;
  const { entry } = m;
  const own = ownOf(m, m.matched);
  const { written, reading, entryReading } = own;
  return {
    seq: entry.seq,
    common: m.matched.common,
    senses: sensesFor(entry, own),
    alsoWritten: entry.kanji
      .filter((k) => !isSearchOnly(k) && k.text !== written && (entryReading === null || appliesTo(entryReading, k.text)))
      .map(refForm),
    alsoRead: entry.readings
      .filter((r) => !isSearchOnly(r) && r.text !== reading && (written === null || appliesTo(r, written)))
      .map(refForm),
    readingsAreAll: written !== null && entryReading === null,
    spelling: m.shortened ? spellingFor(entry, own, m.form) : null,
    example: withExample ? exampleFor(ref, entry, own) : null,
  };
}

function refCandidate(m: MatchResult, candidate: Candidate): RefCandidate {
  const { entry, common } = candidate;
  const own = ownOf(m, candidate);
  const senses = sensesFor(entry, own);
  const headword = entry.kanji.find((k) => !isSearchOnly(k))?.text;
  const reading = headword === undefined
    ? null
    : (own.entryReading ?? entry.readings.find((r) => appliesTo(r, headword)))?.text ?? null;
  return {
    seq: entry.seq,
    headword: headword ?? entry.readings[0].text,
    reading,
    common,
    pos: senses[0]?.pos ?? [],
    senses: senses.slice(0, 3).map((s) => s.glosses),
    senseCount: senses.length,
  };
}

/** The entries the owner can choose from, in the order `matchWord` gives them. */
export function candidatePayload(m: MatchResult): RefCandidate[] {
  if (m.outcome === 'none' || m.outcome === 'auto') return [];
  return m.candidates.map((candidate) => refCandidate(m, candidate));
}

/** The distinct kanji of `written` that the reference knows, in order. */
export function kanjiPayload(ref: Reference, written: string): RefKanji[] {
  const sent: RefKanji[] = [];
  // Iterating a string takes whole code points, so a character outside the basic plane is looked up whole.
  for (const ch of new Set(written)) {
    const kanji = ref.kanji(ch);
    if (!kanji) continue;
    const readings = (type: string) =>
      kanji.groups.flatMap((g) => g.readings.filter((r) => r.type === type).map((r) => r.value));
    sent.push({
      literal: ch,
      meanings: kanji.groups.flatMap((g) => g.meanings.filter((x) => x.lang === 'en').map((x) => x.value)),
      kun: readings('ja_kun'),
      on: readings('ja_on'),
      strokes: kanji.strokes[0] ?? null,
      grade: kanji.grade,
      parts: ref.parts(ch).filter((part) => part !== ch),
    });
  }
  return sent;
}

/** Everything the page receives about one word. `choice` is as in `matchWord`. */
export function wordReference(
  ref: Reference,
  word: OwnWord,
  choice: number | null | undefined,
  ownExample: boolean,
): WordReference {
  const m = matchWord(ref, word, choice);
  return {
    match: m.outcome,
    dictionary: entryPayload(ref, m, !ownExample),
    candidates: candidatePayload(m),
    kanji: kanjiPayload(ref, m.written),
  };
}
