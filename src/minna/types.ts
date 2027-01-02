/** One entry of the MinnaNoDS source file, as the tool uses it. */
export interface SourceEntry { id: [number, number]; edition: number[]; kanji: string | null; kana: string; en: string }

/** One vocabulary bullet to be written. */
export interface Line { term: string; reading: string | null; gloss: string }

/** A row of decisions.json: what was settled by hand for one entry. */
export interface Decision {
  id: [number, number];
  /** The entry's Japanese as the source has it: `kanji ?? kana`. */
  source: string;
  leftOut?: 'name' | 'low use';
  form?: { term: string; reading: string | null };
  lines?: { term: string; reading: string | null; gloss?: string }[];
  gloss?: string;
  /** The entry's lines are written as placed, never re-spelled from the notes. */
  keepSpelling?: true;
}

export type Placed =
  | { where: 'not imported'; entry: SourceEntry }
  | { where: 'left out'; entry: SourceEntry; reason: 'name' | 'low use'; lines: Line[] }
  | { where: 'vocabulary'; entry: SourceEntry; lines: Line[] };

export interface Dictionary {
  /** Dictionary forms proven for a ます form (design 5.4.1); `politeReading` is its kana. */
  dictionaryForms(polite: string, politeReading: string): { term: string; reading: string | null }[];
  /** True when the reference file has `noun` as a する-noun. */
  isSuruNoun(noun: string): boolean;
}
