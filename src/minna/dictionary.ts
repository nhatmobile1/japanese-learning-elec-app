/** What the import tool asks of the reference file: proof of a dictionary form, and the matcher's entry. */
import { conjugate, FORMS_CLASSES, type FormsClass } from '../dict/forms.js';
import { matchWord } from '../dict/match.js';
import type { Reference } from '../dict/reference.js';
import type { DictEntry } from '../dict/types.js';
import { hasKanji } from '../lib/japanese.js';
import { withoutGroups } from './place.js';
import type { Dictionary, Line } from './types.js';

/** The kana a ます stem ends in, and the one the five-step verb of that stem ends in. */
const U_ROW: Record<string, string> = {
  い: 'う', き: 'く', ぎ: 'ぐ', し: 'す', ち: 'つ', に: 'ぬ', び: 'ぶ', み: 'む', り: 'る',
};

/** Every writing the dictionary form of a ます form could have. Most are not words: each needs proof. */
function possibleForms(polite: string): string[] {
  if (!polite.endsWith('ます')) return [];
  const stem = polite.slice(0, -'ます'.length);
  const head = stem.slice(0, -1);
  const last = stem.slice(-1);
  const forms = [`${stem}る`];
  if (U_ROW[last]) forms.push(head + U_ROW[last]);
  if (last === 'し') forms.push(`${head}する`);
  if (last === 'き') forms.push(`${head}くる`);
  // なさる and the others of its class have い where a five-step verb has り.
  if (last === 'い') forms.push(`${head}る`);
  return forms;
}

/** The entries that have `text` as a writing; a word in kana may be an entry's reading. */
function entriesWritten(ref: Reference, text: string): DictEntry[] {
  const seqs = [...ref.seqsByText(text, 'k'), ...(hasKanji(text) ? [] : ref.seqsByText(text, 'r'))];
  return [...new Set(seqs)].flatMap((seq) => ref.entry(seq) ?? []);
}

const politeOf = (cls: FormsClass, form: string, reading: string | null): string | undefined =>
  conjugate(cls, form, reading)?.find((row) => row.row === 'polite')?.affirmative.text;

export function referenceDictionary(ref: Reference): Dictionary {
  return {
    dictionaryForms(polite, politeReading) {
      const proven = new Map<string, { term: string; reading: string | null }>();
      for (const term of possibleForms(polite)) {
        const written = hasKanji(term);
        for (const entry of entriesWritten(ref, term)) {
          const pos = new Set(entry.senses.flatMap((sense) => sense.pos));
          for (const cls of FORMS_CLASSES.filter((code) => pos.has(code))) {
            if (!written) {
              if (politeOf(cls, term, null) === polite) proven.set(term, { term, reading: null });
              continue;
            }
            const reading = entry.readings.find((r) =>
              !r.noKanji && (r.restr.length === 0 || r.restr.includes(term))
              && politeOf(cls, term, r.text) === polite && politeOf(cls, r.text, null) === politeReading)?.text;
            if (reading) proven.set(`${term} ${reading}`, { term, reading });
          }
        }
      }
      return [...proven.values()];
    },

    isSuruNoun: (noun) => entriesWritten(ref, noun).some((entry) => entry.senses.some((sense) => sense.pos.includes('vs'))),
  };
}

/** The one dictionary entry the app's matcher picks for a line by itself (outcome 'auto'); `ambiguous` when it cannot decide. */
export function matchOf(ref: Reference, line: Line): { seq: number | null; ambiguous: boolean } {
  const reading = withoutGroups(line.reading ?? '') || null;
  const { outcome, entry } = matchWord(ref, { term: line.term, reading, gloss: line.gloss });
  return { seq: outcome === 'auto' ? entry!.seq : null, ambiguous: outcome === 'ambiguous' };
}
