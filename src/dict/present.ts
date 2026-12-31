/** Shapes a match into what the word page receives (spec §7.3 to §7.5, §7.7). */
import { hasKanji, kataToHira } from '../lib/japanese.js';
import { wordForms } from './forms.js';
import { isSearchOnly, matchWord, type Candidate, type MatchResult, type OwnWord } from './match.js';
import type { Reference } from './reference.js';
import type {
  DictEntry, DictForm, DictReading, DictSense, RefCandidate, RefEntry, RefForm, RefKanji, RefSense, RefWord, WordReference,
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
const senseAppliesTo = (sense: DictSense, form: string) => sense.stagk.length === 0 || sense.stagk.includes(form);
const refForm = ({ text, info }: DictForm): RefForm => ({ text, info });
const refSense = (s: DictSense): RefSense => ({
  pos: s.pos, glosses: s.gloss.map((g) => g.text), field: s.field, misc: s.misc, dial: s.dial, notes: s.info,
});

/** The word's own form and reading, as one candidate entry sees them. */
interface Own {
  /** Null when the word matched through a reading. */
  written: string | null;
  reading: string | null;
  /** The own reading as the entry spells it, when it is one of the entry's. */
  entryReading: DictReading | null;
}

function ownOf(m: MatchResult, { entry, form, kind }: Candidate): Own {
  const reading = kind === 'k' ? m.reading : m.form;
  // The notes index keeps readings in hiragana, so one the entry has only in katakana is found by its fold.
  const fold = reading === null ? null : kataToHira(reading);
  return {
    written: kind === 'k' ? form : null,
    reading,
    entryReading: entry.readings.find((r) => r.text === reading)
      ?? entry.readings.find((r) => kataToHira(r.text) === fold)
      ?? null,
  };
}

/** The senses not kept for another written form or another reading. */
function sensesFor(entry: DictEntry, { written, entryReading }: Own): DictSense[] {
  return entry.senses
    .filter((s) => written === null || senseAppliesTo(s, written))
    .filter((s) => entryReading === null || s.stagr.length === 0 || s.stagr.includes(entryReading.text));
}

/**
 * The best stored sentence that agrees with the own reading and the senses sent: under the own written form,
 * then another one, then a reading when nothing has kanji.
 */
function exampleFor(ref: Reference, entry: DictEntry, own: Own, senses: DictSense[]): RefEntry['example'] {
  const { written, entryReading } = own;
  const headwords = entry.kanji
    .filter((k) => k.text !== written && !isSearchOnly(k))
    .filter((k) => entryReading === null || appliesTo(entryReading, k.text))
    .filter((k) => senses.some((s) => senseAppliesTo(s, k.text)))
    .map((k) => k.text);
  if (written !== null) headwords.unshift(written);
  const readings = (entryReading ? [entryReading] : entry.readings).map((r) => r.text);
  if (!entry.kanji.some((k) => hasKanji(k.text))) headwords.push(...readings);

  const usableReadings = new Set(readings.map(kataToHira));
  for (const headword of headwords) {
    const link = ref.links(headword).find((l) =>
      (l.seq === null || l.seq === entry.seq) && (l.reading === null || usableReadings.has(kataToHira(l.reading))));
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

/**
 * The reading the forms are built with: the own one, else the entry's first that applies to the written form.
 * A word matched through a reading is its own reading, so it needs none.
 */
function formsReading(entry: DictEntry, { written, reading }: Own): string | null {
  if (written === null) return null;
  return reading ?? entry.readings.find((r) => appliesTo(r, written))?.text ?? null;
}

/** For a noun noted with する: the word-type codes of each entry that is itself spelled with する. */
function suruEntries(ref: Reference, m: MatchResult, form: string): string[][] {
  if (!m.shortened || !/(する|します)$/.test(m.written)) return [];
  const text = `${form}する`;
  return [...new Set([...ref.seqsByText(text, 'k'), ...ref.seqsByText(text, 'r')])]
    .map((seq) => ref.entry(seq))
    .filter((entry) => entry !== null)
    .map((entry) => entry.senses.flatMap((s) => s.pos));
}

/** For a noun noted with します: whether the note may instead be the polite form of the す-verb `${form}す`. */
function mayBePolite(ref: Reference, m: MatchResult, entry: DictEntry, form: string): boolean {
  if (!m.shortened || !m.written.endsWith('します')) return false;
  const text = `${form}す`;
  const verbs = [...new Set([...ref.seqsByText(text, 'k'), ...ref.seqsByText(text, 'r')])]
    .map((seq) => ref.entry(seq))
    .filter((e) => e !== null)
    .filter((e) => e.senses.some((s) => s.pos.includes('v5s')));
  if (verbs.length === 0) return false;
  // すごします: written in kana, nothing tells it from 過ごす.
  if (!hasKanji(form)) return true;
  // 引越します may be 引越す, read ひっこす like the noun; 指示す is read さししめす, unlike 指示.
  const stems = new Set(verbs.flatMap((e) => e.readings)
    .filter((r) => r.text.endsWith('す'))
    .map((r) => kataToHira(`${r.text.slice(0, -1)}し`)));
  return entry.readings.some((r) => stems.has(kataToHira(r.text)));
}

export function entryPayload(ref: Reference, m: MatchResult, withExample: boolean): RefEntry | null {
  if (!m.entry || !m.matched) return null;
  const { entry } = m;
  const own = ownOf(m, m.matched);
  const { written, reading, entryReading } = own;
  const senses = sensesFor(entry, own);
  return {
    seq: entry.seq,
    common: m.matched.common,
    senses: senses.map(refSense),
    alsoWritten: entry.kanji
      .filter((k) => !isSearchOnly(k) && k.text !== written && (entryReading === null || appliesTo(entryReading, k.text)))
      .map(refForm),
    alsoRead: entry.readings
      .filter((r) => !isSearchOnly(r) && r.text !== reading && (written === null || appliesTo(r, written)))
      .map(refForm),
    readingsAreAll: written !== null && entryReading === null,
    spelling: m.shortened ? spellingFor(entry, own, m.form) : null,
    example: withExample ? exampleFor(ref, entry, own, senses) : null,
    forms: wordForms({
      noted: m.written,
      shortened: m.shortened,
      form: m.matched.form,
      reading: formsReading(entry, own),
      senses: senses.map((s) => s.pos),
      suruEntries: suruEntries(ref, m, m.matched.form),
      mayBePolite: mayBePolite(ref, m, entry, m.matched.form),
    }),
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
    senses: senses.slice(0, 3).map((s) => s.gloss.map((g) => g.text)),
    senseCount: senses.length,
  };
}

/** The entries the owner can choose from, in the order `matchWord` gives them. */
export function candidatePayload(m: MatchResult): RefCandidate[] {
  if (m.outcome === 'none' || m.outcome === 'auto') return [];
  return m.candidates.map((candidate) => refCandidate(m, candidate));
}

/** The distinct kanji of `written` that the reference knows, in order, each with what `wordsWith` finds for it. */
export function kanjiPayload(ref: Reference, written: string, wordsWith: (kanji: string) => RefWord[]): RefKanji[] {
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
      words: wordsWith(ch),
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
  wordsWith: (kanji: string) => RefWord[],
): WordReference {
  const m = matchWord(ref, word, choice);
  return {
    match: m.outcome,
    dictionary: entryPayload(ref, m, !ownExample),
    candidates: candidatePayload(m),
    kanji: kanjiPayload(ref, m.written, wordsWith),
  };
}
