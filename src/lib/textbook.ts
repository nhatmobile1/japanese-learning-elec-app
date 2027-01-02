/** The source types that are textbook chapters. Their order gives words.chapter_sort its book prefix. */
export const TEXTBOOK_SOURCE_TYPES = ['genki', 'quartet', 'minna'] as const;

/** The same names as a quoted list, for `source_type IN (…)`. */
export const TEXTBOOK_SOURCES_SQL: string = TEXTBOOK_SOURCE_TYPES.map((t) => `'${t}'`).join(',');

/** Textbook name of a source_ref such as 'Quartet I L10': everything before the last space-separated token. */
export function textbookOf(sourceRef: string): string {
  const i = sourceRef.lastIndexOf(' ');
  return i < 0 ? sourceRef : sourceRef.slice(0, i);
}

/** Chapter number of a source_ref: 'L07' -> 7, 'G' -> 0, anything else -> null. */
export function chapterOf(sourceRef: string): number | null {
  const token = sourceRef.slice(sourceRef.lastIndexOf(' ') + 1);
  if (token === 'G') return 0;
  const m = /^L(\d+)$/.exec(token);
  return m ? Number(m[1]) : null;
}
