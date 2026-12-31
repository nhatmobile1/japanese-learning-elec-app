/** Decides which dictionary entry one of the owner's vocabulary words is (spec §7.2). */
import { hasKanji, kataToHira, stripReadings } from '../lib/japanese.js';
import type { Reference } from './reference.js';
import { COMMON_TAGS, SEARCH_ONLY, type DictEntry, type DictForm, type Outcome } from './types.js';

export interface OwnWord { term: string; reading: string | null; gloss: string | null }
export interface Candidate { entry: DictEntry; form: string; kind: 'k' | 'r'; common: boolean }
export interface MatchResult {
  outcome: Outcome;
  /** Set for 'auto' and 'chosen'. */
  entry: DictEntry | null;
  /** The candidate that became the entry. */
  matched: Candidate | null;
  /** Common first, then ascending seq. */
  candidates: Candidate[];
  /** True when the candidates came from the する/します/な rules. */
  shortened: boolean;
  /** The word's written form, before any shortening. */
  written: string;
  /** The form looked up: the stem when shortened. */
  form: string;
  /** The reading used for narrowing: the stem's when shortened. */
  reading: string | null;
}

/** The part-of-speech codes the owner's notes use: the keys of `POS_LABELS` in web/src/lib/content.ts. */
export const OWN_POS_CODES: string[] = [
  'n', 'v', 'u-v', 'ru-v', 'irr-v', 'vt', 'adv', 'adj', 'i-adj', 'い-adj', 'na-adj', 'な-adj',
  'exp', 'suf', 'pre', 'pref', 'part', 'pron', 'conj', 'int', 'num', 'ctr',
];

const FILLER = new Set(
  ('the and for with from that this something someone somebody one ones not you your are was has have '
    + 'its etc into out off about').split(' '),
);

/** Endings that can be taken off a word with no entry, and the tag an entry then needs. */
const SHORTENINGS = [
  { ending: 'する', pos: 'vs' },
  { ending: 'します', pos: 'vs' },
  { ending: 'な', pos: 'adj-na' },
];

/** The term without furigana groups, ［…］ asides, whitespace and leading or trailing 〜. */
export function writtenForm(term: string): string {
  return stripReadings(term)
    .replace(/［[^］]*］/g, '')
    .replace(/\s/g, '')
    .replace(/^[〜～]+|[〜～]+$/g, '');
}

function withoutEnding(word: string): string {
  const ending = ['ing', 'ed', 'es', 's'].find((e) => word.endsWith(e) && word.length - e.length >= 3);
  return ending ? word.slice(0, -ending.length) : word;
}

/** The words of a meaning that are worth comparing. */
export function meaningWords(text: string | null): Set<string> {
  const kept = (text ?? '').split(/\s+/).filter((token) => {
    const code = /^\*?([^\s*]+)\.\*?$/.exec(token)?.[1];
    return code === undefined || !OWN_POS_CODES.includes(code);
  });
  const words = kept.join(' ').toLowerCase().match(/[a-z]{3,}/g) ?? [];
  return new Set(words.filter((word) => !FILLER.has(word)).map(withoutEnding));
}

const isCommon = (form: DictForm) => form.pri.some((tag) => COMMON_TAGS.includes(tag));
export const isSearchOnly = (form: DictForm) => form.info.some((tag) => SEARCH_ONLY.includes(tag));

interface Found { candidate: Candidate; searchOnly: boolean }

/** The entries of `seqs` with the form that `matches`; of several, a common one, else one that is not search-only. */
function load(ref: Reference, seqs: number[], kind: 'k' | 'r', matches: (text: string) => boolean): Found[] {
  const found: Found[] = [];
  for (const seq of new Set(seqs)) {
    const entry = ref.entry(seq);
    if (!entry) continue;
    const forms = (kind === 'k' ? entry.kanji : entry.readings).filter((f) => matches(f.text));
    const form = forms.find(isCommon) ?? forms.find((f) => !isSearchOnly(f)) ?? forms[0];
    if (!form) continue;
    found.push({ candidate: { entry, form: form.text, kind, common: isCommon(form) }, searchOnly: isSearchOnly(form) });
  }
  return found;
}

function findByWriting(ref: Reference, form: string, reading: string | null): Found[] {
  const found = load(ref, ref.seqsByText(form, 'k'), 'k', (text) => text === form);
  if (!reading) return found;
  const fold = kataToHira(reading);
  const narrowed = found.filter(({ candidate }) => candidate.entry.readings.some((r) => kataToHira(r.text) === fold));
  return narrowed.length > 0 ? narrowed : found;
}

function findByKana(ref: Reference, form: string): Found[] {
  const byReading = ref.seqsByText(form, 'r');
  const byWriting = ref.seqsByText(form, 'k').filter((seq) => !byReading.includes(seq));
  if (byReading.length + byWriting.length > 0) {
    const same = (text: string) => text === form;
    return [...load(ref, byReading, 'r', same), ...load(ref, byWriting, 'k', same)];
  }
  const fold = kataToHira(form);
  return load(ref, ref.seqsByFoldedReading(fold), 'r', (text) => kataToHira(text) === fold);
}

function findCandidates(ref: Reference, form: string, reading: string | null): Candidate[] {
  if (!form) return [];
  const found = hasKanji(form) ? findByWriting(ref, form, reading) : findByKana(ref, form);
  const proper = found.filter((f) => !f.searchOnly);
  return (proper.length > 0 ? proper : found)
    .map((f) => f.candidate)
    .sort((a, b) => Number(b.common) - Number(a.common) || a.entry.seq - b.entry.seq);
}

/** The candidate that shares the most meaning words with the word, a level score going to the only common one. */
function choose(candidates: Candidate[], gloss: string | null): Candidate | null {
  if (candidates.length < 2) return candidates[0] ?? null;
  const own = meaningWords(gloss);
  const scores = candidates.map(({ entry }) => {
    const theirs = meaningWords(entry.senses.flatMap((s) => s.gloss.map((g) => g.text)).join(' '));
    return [...own].filter((word) => theirs.has(word)).length;
  });
  const best = Math.max(...scores);
  if (best === 0) return null;
  const top = candidates.filter((_, i) => scores[i] === best);
  if (top.length === 1) return top[0];
  const common = top.filter((c) => c.common);
  return common.length === 1 ? common[0] : null;
}

/** `choice`: undefined = nothing saved, null = "none of these", a number = a saved entry number. */
export function matchWord(ref: Reference, word: OwnWord, choice?: number | null): MatchResult {
  const written = writtenForm(word.term);
  let form = written;
  let reading = word.reading || null;
  let shortened = false;
  let candidates = findCandidates(ref, form, reading);

  const rule = candidates.length === 0 ? SHORTENINGS.find(({ ending }) => written.endsWith(ending)) : undefined;
  if (rule) {
    const stem = written.slice(0, -rule.ending.length);
    const stemReading = reading?.endsWith(rule.ending) ? reading.slice(0, -rule.ending.length) || null : reading;
    const tagged = findCandidates(ref, stem, stemReading)
      .filter(({ entry }) => entry.senses.some((s) => s.pos.includes(rule.pos)));
    if (tagged.length > 0) {
      candidates = tagged;
      form = stem;
      reading = stemReading;
      shortened = true;
    }
  }

  const result = (outcome: Outcome, matched: Candidate | null): MatchResult =>
    ({ outcome, entry: matched?.entry ?? null, matched, candidates, shortened, written, form, reading });

  if (candidates.length === 0) return result('none', null);
  if (candidates.length > 1 && choice !== undefined) {
    if (choice === null) return result('dismissed', null);
    const chosen = candidates.find(({ entry }) => entry.seq === choice);
    if (chosen) return result('chosen', chosen);
  }
  const winner = choose(candidates, word.gloss);
  return result(winner ? 'auto' : 'ambiguous', winner);
}
