import type { Decision, Dictionary, Line, Placed, SourceEntry } from './types.js';

/** Every entry and row that no rule settles, reported in one go. */
export class UnsettledError extends Error {
  constructor(readonly problems: string[]) {
    super(`${problems.length} unsettled:\n${problems.join('\n')}`);
    this.name = 'UnsettledError';
  }
}

export const formatLine = ({ term, reading, gloss }: Line): string => (reading ? `${term}（${reading}） - ${gloss}` : `${term} - ${gloss}`);

const SENTENCE_END = /[。？！]$/;
const GROUP = /［[^］]*］/g;

const label = (id: [number, number], japanese: string) => `[${id.join(', ')}] ${japanese}`;
/** The text without its ［…］ groups. */
export const withoutGroups = (text: string) => text.replace(GROUP, '');
/** Spaces go, and the textbook's dash in a counter becomes the ～ of the notes. */
const tidy = (text: string) => text.replace(/[ \u3000]/g, '').replace(/－/g, '～');

/**
 * Places every second-edition entry (design 5.2, 5.4, 5.6): not imported, left
 * out, or vocabulary. Throws UnsettledError when anything is not settled.
 */
export function placeEntries(entries: SourceEntry[], decisions: Decision[], dict: Dictionary): Placed[] {
  const problems: string[] = [];
  const rows = matchRows(entries, decisions, problems);
  const placed: Placed[] = [];

  for (const entry of entries) {
    if (!entry.edition.includes(2)) continue;
    const japanese = entry.kanji ?? entry.kana;
    const row = rows.get(entry);

    if (SENTENCE_END.test(japanese)) {
      if (row) problems.push(`${label(entry.id, japanese)}: a sentence is not imported, but the table has a row for it`);
      else placed.push({ where: 'not imported', entry });
      continue;
    }

    const gloss = row?.gloss ?? entry.en;
    let lines: Line[];
    if (row?.lines) {
      lines = row.lines.map((line) => ({ term: line.term, reading: line.reading, gloss: line.gloss ?? gloss }));
    } else {
      const line = lineByRule(entry, row?.form, gloss, dict);
      if (typeof line === 'string') {
        problems.push(`${label(entry.id, japanese)}: ${line}`);
        continue;
      }
      lines = [line];
    }

    if (row?.leftOut) placed.push({ where: 'left out', entry, reason: row.leftOut, lines });
    else placed.push({ where: 'vocabulary', entry, lines });
  }

  if (problems.length) throw new UnsettledError(problems);
  return placed;
}

/** The rows that fit an entry; a row that fits none is a problem. */
function matchRows(entries: SourceEntry[], decisions: Decision[], problems: string[]): Map<SourceEntry, Decision> {
  const byId = new Map(entries.map((entry) => [entry.id.join('-'), entry]));
  const rows = new Map<SourceEntry, Decision>();
  for (const row of decisions) {
    const entry = byId.get(row.id.join('-'));
    const name = label(row.id, row.source);
    if (!entry) problems.push(`${name}: the table's row has no entry in the source`);
    else if ((entry.kanji ?? entry.kana) !== row.source) problems.push(`${name}: the source now has ${entry.kanji ?? entry.kana}`);
    else if (!entry.edition.includes(2)) problems.push(`${name}: the table's row is for a first-edition-only entry`);
    else rows.set(entry, row);
  }
  return rows;
}

/** The one line an entry gives by rule, or why it gives none. */
function lineByRule(entry: SourceEntry, form: Decision['form'], gloss: string, dict: Dictionary): Line | string {
  const japanese = tidy(entry.kanji ?? entry.kana);
  const kana = tidy(entry.kana);
  if (/[、（／\p{Script=Latin}]/u.test(japanese) || kana.includes('（') || japanese.startsWith('ー')) {
    return 'irregular shape, needs lines in the table';
  }
  if (withoutGroups(japanese).endsWith('ます')) return verbLine(entry.kanji !== null, japanese, kana, form, gloss, dict);
  if (entry.kanji !== null) return line(withoutGroups(japanese), kana, gloss);
  return line(japanese, null, gloss);
}

function verbLine(
  hasKanji: boolean,
  japanese: string,
  kana: string,
  form: Decision['form'],
  gloss: string,
  dict: Dictionary,
): Line | string {
  const polite = withoutGroups(japanese);
  const found = form ?? provenForm(hasKanji, polite, withoutGroups(kana), dict);
  if (typeof found === 'string') return found;

  // A group that the table's form already holds is not added a second time.
  const groups = (japanese.match(GROUP) ?? []).filter((group) => !`${found.term}${found.reading ?? ''}`.includes(group));
  if (groups.length === 0) return line(found.term, found.reading, gloss);
  if (groups.length > 1 || !japanese.endsWith(groups[0])) return 'a ［…］ group before the end of a verb';
  // A kana verb never gets a reading: its note goes in front of the term (［電話を～］かける).
  if (found.reading === null) return line(`${groups[0]}${found.term}`, null, gloss);
  return line(found.term, `${groups[0]}${found.reading}`, gloss);
}

/** The dictionary form of a ます form: proven, never guessed. */
function provenForm(hasKanji: boolean, polite: string, politeKana: string, dict: Dictionary): NonNullable<Decision['form']> | string {
  const forms = dict.dictionaryForms(polite, politeKana);
  if (forms.length === 1) return forms[0];
  const stem = polite.slice(0, -'します'.length);
  if (polite.endsWith('します') && dict.isSuruNoun(stem)) {
    return { term: `${stem}する`, reading: hasKanji ? `${politeKana.slice(0, -'します'.length)}する` : null };
  }
  return forms.length
    ? `more than one dictionary form (${forms.map((f) => f.term).join(', ')}), needs a form in the table`
    : 'no proven dictionary form, needs a form in the table';
}

/** A reading that only repeats the term is no reading. */
const line = (term: string, reading: string | null, gloss: string): Line => ({ term, reading: reading === term ? null : reading, gloss });
