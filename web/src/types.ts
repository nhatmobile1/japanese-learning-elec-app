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
}
