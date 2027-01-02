/** Where in a page's tables a chart-row hit landed. `row: null` is the header row, `col: null` a whole row. */
export interface ChartAnchor {
  table: number;
  row: number | null;
  col: number | null;
}

export interface SearchResultWord {
  normTerm: string | null;
  term: string;
  reading: string | null;
  gloss: string | null;
  kind: string;
  occurrenceCount: number;
  lessonCount: number;
  sources: { sourceType: string; sourceRef: string }[];
  score: number;
  slug?: string;
  anchor?: ChartAnchor;
}

export interface Entry {
  id: number;
  term: string | null;
  reading: string | null;
  gloss: string | null;
  raw: string;
  kind: string;
  source_type: string;
  source_ref: string;
  section: string | null;
  file: string;
  line: number;
  norm_term: string | null;
  children?: Entry[];
  /** Set when this line is nested under another entry (an example phrase under a word). */
  parent?: { id: number; raw: string; source_ref: string } | null;
}

/** What the API sends about a word from the dictionary reference file; repeats `src/dict/types.ts` by hand. */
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
  forms: RefFormRow[] | null;
}
export type FormRowKey = 'plain' | 'polite' | 'past' | 'te' | 'potential' | 'passive' | 'causative' | 'causative-passive' | 'volitional' | 'ba' | 'nara' | 'imperative' | 'adverb';
export interface RefFormCell { text: string; reading: string | null }
export interface RefFormRow { row: FormRowKey; affirmative: RefFormCell; negative: RefFormCell | null }
export interface RefCandidate { seq: number; headword: string; reading: string | null; common: boolean; pos: string[]; senses: string[][]; senseCount: number }
export interface RefKanji { literal: string; meanings: string[]; kun: string[]; on: string[]; strokes: number | null; grade: number | null; parts: string[]; words: SearchResultWord[] }
export type Outcome = 'none' | 'auto' | 'ambiguous' | 'chosen' | 'dismissed';
export interface WordReference { match: Outcome; dictionary: RefEntry | null; candidates: RefCandidate[]; kanji: RefKanji[] }
export interface ReferenceInfo { builtAt: string; dataDate: string; sources: { name: string; date: string | null; records: number }[]; names: boolean; allSentences: boolean }

export interface WordResponse {
  word: {
    norm_term: string;
    term: string;
    reading: string | null;
    gloss: string | null;
    occurrence_count: number;
    lesson_count: number;
    first_seen: string | null;
    last_seen: string | null;
  } | null;
  occurrences: Entry[];
  mentions: Entry[];
  grammarRefs?: { slug: string; title: string; jlptLevel: string | null }[];
  reference?: WordReference | null;
  /** The songs the word is in. */
  songs?: { file: string; slug: string; title: string }[];
}

export interface SongSummary {
  slug: string;
  file: string;
  title: string;
  /** The title as typed, readings in （…） included. */
  titleRuby: string;
  titleReading: string | null;
  /** May carry readings in the same notation. */
  artist: string | null;
  lineCount: number;
  wordCount: number;
}

export interface SongLine {
  ja: string;
  en: string | null;
}

export interface SongWordLine {
  id: number;
  raw: string;
  gloss: string | null;
  kind: string;
  word: SearchResultWord | null;
}

export interface SongResponse {
  song: SongSummary;
  stanzas: SongLine[][];
  words: SongWordLine[];
}

export interface BrowsePage<T> {
  total: number;
  page: number;
  results: T[];
}

export interface GrammarPointSummary {
  slug: string;
  title: string;
  description: string;
  categories: string[];
  source: string;
  jlptLevel: string | null;
  /** The vault-relative path of a note page; only its detail response carries it. */
  file?: string;
}

export interface GrammarContentBlock {
  type: 'heading' | 'paragraph' | 'formula' | 'example' | 'table' | 'callout' | 'list';
  text?: string;
  level?: number;
  japanese?: string;
  english?: string;
  rows?: string[][];
  title?: string;
  items?: string[];
  ordered?: boolean;
  header?: boolean;
}

export interface GrammarDetailResponse {
  point: GrammarPointSummary;
  content: { content: GrammarContentBlock[] } | null;
  lessonNotes: {
    normTerm: string;
    term: string;
    reading: string | null;
    gloss: string | null;
    kind: string;
    sources: { sourceType: string; sourceRef: string }[];
    lessonCount: number;
  }[];
}

export interface Status {
  entryCount: number;
  wordCount: number;
  counts: { vocab: number; grammar: number; sentence: number };
  textbooks: { name: string; count: number }[];
  vaultPath: string | null;
  reference?: ReferenceInfo | null;
}
