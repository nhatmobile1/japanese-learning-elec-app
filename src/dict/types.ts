export const REFERENCE_FORMAT = 1;
export const COMMON_TAGS = ['news1', 'ichi1', 'spec1', 'spec2', 'gai1'];
export const SEARCH_ONLY = ['sK', 'sk'];

export interface DictForm { text: string; info: string[]; pri: string[] }
export interface DictReading extends DictForm { restr: string[]; noKanji: boolean }
export interface DictGloss { text: string; type?: string }
export interface DictLoan { lang: string; text: string; type?: string; wasei?: boolean }
export interface DictSense {
  pos: string[]; stagk: string[]; stagr: string[]; gloss: DictGloss[];
  field: string[]; misc: string[]; dial: string[]; info: string[];
  xref: string[]; ant: string[]; lsource: DictLoan[];
}
export interface DictEntry { seq: number; kanji: DictForm[]; readings: DictReading[]; senses: DictSense[] }

export interface KanjiRecord {
  literal: string;
  codepoints: { type: string; value: string }[];
  radicals: { type: string; value: string }[];
  grade: number | null; strokes: number[]; freq: number | null; jlpt: number | null;
  variants: { type: string; value: string }[]; radNames: string[];
  dicRefs: { type: string; value: string; vol?: string; page?: string }[];
  queryCodes: { type: string; value: string; misclass?: string }[];
  groups: { readings: { type: string; value: string; onType?: string; status?: string }[]; meanings: { lang: string; value: string }[] }[];
  nanori: string[];
}

export interface ExamplePair { jaId: number; enId: number; ja: string; en: string }
export interface ExampleLink { headword: string; reading: string | null; seq: number | null; sense: number | null; form: string | null; checked: boolean }

/** What the API sends (spec §7.3, §7.5, §7.7). `web/src/types.ts` repeats these by hand in Task 10. */
export interface RefSense { pos: string[]; glosses: string[]; field: string[]; misc: string[]; dial: string[]; notes: string[] }
export interface RefForm { text: string; info: string[] }
export interface RefEntry {
  seq: number; common: boolean; senses: RefSense[];
  alsoWritten: RefForm[]; alsoRead: RefForm[];
  /** True when the word has no reading of its own among the entry's: the page labels the row "Reading". */
  readingsAreAll: boolean;
  /** Set only for an entry found through a shortened form. */
  spelling: { form: string; reading: string | null } | null;
  example: { ja: string; en: string } | null;
  /** The table of forms of a verb or adjective; null when the word gets none. */
  forms: RefFormRow[] | null;
}
export interface RefCandidate { seq: number; headword: string; reading: string | null; common: boolean; pos: string[]; senses: string[][]; senseCount: number }
/** A word of the owner's notes, as the word list sends it. */
export interface RefWord { normTerm: string; term: string; reading: string | null; gloss: string | null; kind: string; occurrenceCount: number; lessonCount: number; sources: { sourceType: string; sourceRef: string }[]; score: number }
/** A row of a word's table of forms (design 2026-12-31 §6.2). The page labels them. */
export type FormRowKey = 'plain' | 'polite' | 'past' | 'te' | 'potential' | 'passive' | 'causative' | 'causative-passive' | 'volitional' | 'ba' | 'nara' | 'imperative' | 'adverb';
/** `reading` is set only where a kanji is read differently from one form to the next (§6.4). */
export interface RefFormCell { text: string; reading: string | null }
export interface RefFormRow { row: FormRowKey; affirmative: RefFormCell; negative: RefFormCell | null }
export interface RefKanji { literal: string; meanings: string[]; kun: string[]; on: string[]; strokes: number | null; grade: number | null; parts: string[]; words: RefWord[] }
export type Outcome = 'none' | 'auto' | 'ambiguous' | 'chosen' | 'dismissed';
export interface WordReference { match: Outcome; dictionary: RefEntry | null; candidates: RefCandidate[]; kanji: RefKanji[] }
export interface ReferenceInfo { builtAt: string; dataDate: string; sources: { name: string; date: string | null; records: number }[]; names: boolean; allSentences: boolean }
