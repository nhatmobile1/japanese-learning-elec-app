/**
 * From the source entries to the note files and the report. Reads and writes no file.
 * A line takes the spelling of the notes unless its decisions row says keepSpelling,
 * or that would give two lines of one entry the same term.
 */
import { kataToHira, normalizeTerm } from '../lib/japanese.js';
import { INDEX_PATH, indexPage, lessonFile, lessonPath, readBack } from './files.js';
import { matchSpelling, type NoteWord } from './notes.js';
import { placeEntries, withoutGroups } from './place.js';
import type { Decision, Dictionary, Line, SourceEntry } from './types.js';

export interface Report {
  sourceVersion: string; secondEdition: number; notImported: number; leftOut: number; vocabularyEntries: number; vocabularyLines: number;
  changedSpellings: { id: string; from: string; to: string }[];
  decided: string[];                                          // `lesson-number` of every entry a decisions row settled
  undecided: string[];                                        // `lesson-number term` of vocabulary lines the matcher cannot decide
  sharedSpellings: { spelling: string; readings: string[] }[]; // one normalised spelling, more than one reading (design 7.5)
  readBackProblems: string[];
}

export function run(opts: {
  entries: SourceEntry[]; decisions: Decision[]; dict: Dictionary; sourceVersion: string;
  notes: NoteWord[] | null; matchOf: (line: Line) => { seq: number | null; ambiguous: boolean };
}): { files: Map<string, string>; report: Report } {
  const { entries, decisions, dict, sourceVersion, notes, matchOf } = opts;
  const placed = placeEntries(entries, decisions, dict);
  const rows = new Map(decisions.map((row) => [row.id.join('-'), row]));
  const report: Report = {
    sourceVersion,
    secondEdition: entries.filter((entry) => entry.edition.includes(2)).length,
    notImported: 0,
    leftOut: 0,
    vocabularyEntries: 0,
    vocabularyLines: 0,
    changedSpellings: [],
    decided: [],
    undecided: [],
    sharedSpellings: [],
    readBackProblems: [],
  };
  const lessons = new Map<number, { vocabulary: Line[]; leftOut: Line[] }>();
  const readingsOf = new Map<string, Set<string>>();

  for (const item of placed) {
    const number = item.entry.id[0];
    const id = item.entry.id.join('-');
    let lesson = lessons.get(number);
    if (!lesson) lessons.set(number, (lesson = { vocabulary: [], leftOut: [] }));
    const row = rows.get(id);
    if (row) report.decided.push(id);

    if (item.where === 'not imported') {
      report.notImported++;
    } else if (item.where === 'left out') {
      report.leftOut++;
      lesson.leftOut.push(...item.lines);
    } else {
      report.vocabularyEntries++;
      const taken = new Set(item.lines.map((own) => normalizeTerm(own.term)));
      for (const own of item.lines) {
        let line = own;
        if (notes && !row?.keepSpelling) {
          const matched = matchSpelling(own, notes, (l) => matchOf(l).seq);
          if (matched.from !== null && !taken.has(normalizeTerm(matched.line.term))) {
            taken.add(normalizeTerm(matched.line.term));
            report.changedSpellings.push({ id, from: matched.from, to: matched.line.term });
            line = matched.line;
          }
        }
        lesson.vocabulary.push(line);
        if (matchOf(line).ambiguous) report.undecided.push(`${id} ${line.term}`);

        // A line without a reading is read as it is written.
        const spelling = normalizeTerm(line.term);
        const reading = kataToHira(withoutGroups(line.reading ?? line.term));
        readingsOf.set(spelling, (readingsOf.get(spelling) ?? new Set()).add(reading));
      }
    }
  }

  if (report.notImported + report.leftOut + report.vocabularyEntries !== report.secondEdition) {
    throw new Error(
      `the counts do not add up: ${report.notImported} not imported + ${report.leftOut} left out + `
      + `${report.vocabularyEntries} vocabulary entries, of ${report.secondEdition} second-edition entries`,
    );
  }
  report.sharedSpellings = [...readingsOf]
    .filter(([, readings]) => readings.size > 1)
    .map(([spelling, readings]) => ({ spelling, readings: [...readings] }));

  const inOrder = [...lessons].sort(([a], [b]) => a - b);
  report.vocabularyLines = inOrder.reduce((sum, [, lesson]) => sum + lesson.vocabulary.length, 0);

  const index = inOrder.map(([lesson, { vocabulary }]) => ({ lesson, words: vocabulary.length }));
  const files = new Map([[INDEX_PATH, indexPage(index, sourceVersion)]]);
  for (const [number, { vocabulary, leftOut }] of inOrder) {
    const content = lessonFile(number, vocabulary, leftOut);
    report.readBackProblems.push(...readBack(content, number, vocabulary));
    files.set(lessonPath(number), content);
  }
  return { files, report };
}
