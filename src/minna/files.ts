/** The text of the note files (design 5.8), and the proof that the app reads each lesson as intended. */
import { isKanaOnly, kataToHira } from '../lib/japanese.js';
import { parseTextbookFile } from '../parser/parseTextbookFile.js';
import { formatLine, withoutGroups } from './place.js';
import type { Line } from './types.js';

const TITLE = 'Minna no Nihongo';
const BOOK_II_FROM = 26;

const words = (count: number) => `${count} ${count === 1 ? 'word' : 'words'}`;
const lessonName = (lesson: number) => `minna-l${String(lesson).padStart(2, '0')}`;
const bullets = (lines: Line[]) => lines.map((line) => `> -   ${formatLine(line)}`);

/** The path of a lesson file inside the output folder. */
export const lessonPath = (lesson: number) => `minna/${lessonName(lesson)}.md`;
export const INDEX_PATH = 'minna/minna.md';

export function lessonFile(lesson: number, vocabulary: Line[], leftOut: Line[]): string {
  const content = [
    '---',
    `tags: [japanese, vocabulary, minna, ${lessonName(lesson)}]`,
    `textbook: ${TITLE}`,
    `chapter: L${lesson}`,
    `entry_count: ${vocabulary.length}`,
    '---',
    '',
    `# ${TITLE} Lesson ${lesson} — Vocabulary`,
    '',
    `[[minna|← ${TITLE} index]] · ${words(vocabulary.length)}`,
    '',
    '---',
    '',
    `> [!example]+ Vocabulary (${vocabulary.length})`,
    ...bullets(vocabulary),
  ];
  // A note callout is not read by the app, so these stay in the file only.
  if (leftOut.length) content.push('', `> [!note]- Left out of the app (${leftOut.length})`, ...bullets(leftOut));
  return `${content.join('\n')}\n`;
}

/** No `chapter:`, so the app reads no words from the index page. */
export function indexPage(lessons: { lesson: number; words: number }[], sourceVersion: string): string {
  const total = lessons.reduce((sum, row) => sum + row.words, 0);
  const rows: string[] = [];
  let book = '';
  for (const row of lessons) {
    const own = row.lesson < BOOK_II_FROM ? 'Book I' : 'Book II';
    if (own !== book) rows.push(`| **${own}** | |`);
    book = own;
    // The bar of the link is escaped, or it would end the table cell.
    rows.push(`| [[${lessonName(row.lesson)}\\|Lesson ${row.lesson}]] | ${row.words} |`);
  }
  return `${[
    '---',
    'tags: [japanese, vocabulary, minna, moc]',
    `textbook: ${TITLE}`,
    '---',
    '',
    `# ${TITLE} — Vocabulary Index`,
    '',
    `${words(total)} from MinnaNoDS ${sourceVersion}, second-edition entries.`,
    '',
    '| Lesson | Words |',
    '|---|---|',
    ...rows,
  ].join('\n')}\n`;
}

/** Problems found when the app's parser reads `content`; empty when it gives back exactly `vocabulary`, in order, as Minna no Nihongo lesson `lesson`. */
export function readBack(content: string, lesson: number, vocabulary: Line[]): string[] {
  const { entries, unparsed } = parseTextbookFile(content);
  const problems = unparsed.map((u) => `Lesson ${lesson}: the app cannot read line ${u.line} (${u.reason}): ${u.text}`);
  if (entries.length !== vocabulary.length) {
    problems.push(`Lesson ${lesson}: the app reads ${words(entries.length)}, ${vocabulary.length} were written`);
  }

  vocabulary.slice(0, entries.length).forEach((line, i) => {
    const entry = entries[i];
    const expected = {
      sourceType: 'minna',
      sourceRef: `${TITLE} L${lesson}`,
      term: line.term,
      reading: line.reading === null ? null : kataToHira(withoutGroups(line.reading)),
      gloss: line.gloss,
    };
    const differences = (Object.keys(expected) as (keyof typeof expected)[])
      .filter((key) => entry[key] !== expected[key])
      .map((key) => `${key} is ${JSON.stringify(entry[key])}, not ${JSON.stringify(expected[key])}`);
    // A kana word's context note goes in front of its term (design 5.6).
    if (line.reading !== null && isKanaOnly(withoutGroups(line.term))) differences.push('a kana word carries a reading');
    // An indented bullet would be filed under the one before it.
    if (entry.children.length) differences.push('lines are filed under it');
    if (differences.length) problems.push(`Lesson ${lesson}, ${formatLine(line)}: ${differences.join('; ')}`);
  });
  return problems;
}
