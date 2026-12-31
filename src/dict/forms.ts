/**
 * The forms of a verb or adjective, worked out by rule from its JMdict word class (design
 * 2026-12-31 §6). Nothing is stored. A wrong form is worse than none, so a word the rules do not
 * fit gets no table.
 */
import { hasKanji, kataToHira } from '../lib/japanese.js';
import type { FormRowKey, RefFormRow } from './types.js';

export const FORMS_CLASSES = ['v1', 'v1-s', 'v5b', 'v5g', 'v5k', 'v5k-s', 'v5m', 'v5n', 'v5r', 'v5r-i', 'v5s', 'v5t', 'v5u', 'v5u-s', 'v5aru', 'vk', 'vs-i', 'adj-i', 'adj-ix', 'adj-na'] as const;
export type FormsClass = (typeof FORMS_CLASSES)[number];

/** A row as written: its key, its affirmative and its negative. */
type Row = [row: FormRowKey, affirmative: string, negative: string | null];

/** The kana a form of the class ends in. `v5r-i`, `vk` and `adj-na` are checked apart. */
const ENDINGS: Record<Exclude<FormsClass, 'v5r-i' | 'vk' | 'adj-na'>, string> = {
  v1: 'る', 'v1-s': 'る',
  v5b: 'ぶ', v5g: 'ぐ', v5k: 'く', 'v5k-s': 'く', v5m: 'む', v5n: 'ぬ', v5r: 'る', v5s: 'す', v5t: 'つ', v5u: 'う', 'v5u-s': 'う', v5aru: 'る',
  'vs-i': 'する', 'adj-i': 'い', 'adj-ix': 'い',
};

/** The five-step verbs (§6.3): the last kana, its A, I, E and O, and what て-form and past end in. */
const FIVE_STEP: Record<string, { a: string; i: string; e: string; o: string; te: string; ta: string }> = {
  う: { a: 'わ', i: 'い', e: 'え', o: 'お', te: 'って', ta: 'った' },
  く: { a: 'か', i: 'き', e: 'け', o: 'こ', te: 'いて', ta: 'いた' },
  ぐ: { a: 'が', i: 'ぎ', e: 'げ', o: 'ご', te: 'いで', ta: 'いだ' },
  す: { a: 'さ', i: 'し', e: 'せ', o: 'そ', te: 'して', ta: 'した' },
  つ: { a: 'た', i: 'ち', e: 'て', o: 'と', te: 'って', ta: 'った' },
  ぬ: { a: 'な', i: 'に', e: 'ね', o: 'の', te: 'んで', ta: 'んだ' },
  ぶ: { a: 'ば', i: 'び', e: 'べ', o: 'ぼ', te: 'んで', ta: 'んだ' },
  む: { a: 'ま', i: 'み', e: 'め', o: 'も', te: 'んで', ta: 'んだ' },
  る: { a: 'ら', i: 'り', e: 'れ', o: 'ろ', te: 'って', ta: 'った' },
};

/** The rows ある and いらっしゃる and its like do not have. */
const VOICE_ROWS: FormRowKey[] = ['potential', 'passive', 'causative', 'causative-passive'];

function fiveStep(cls: FormsClass, form: string): Row[] {
  const s = form.slice(0, -1);
  const kana = FIVE_STEP[form.slice(-1)];
  const a = s + kana.a;
  const i = s + kana.i;
  const e = s + kana.e;
  // 行く and 問う have their own て-form and past.
  const te = s + (cls === 'v5k-s' ? 'って' : cls === 'v5u-s' ? 'うて' : kana.te);
  const ta = s + (cls === 'v5k-s' ? 'った' : cls === 'v5u-s' ? 'うた' : kana.ta);
  // The short causative-passive, except for a verb in す.
  const causativePassive = a + (form.endsWith('す') ? 'せられ' : 'され');
  const rows: Row[] = [
    ['plain', form, `${a}ない`],
    ['polite', `${i}ます`, `${i}ません`],
    ['past', ta, `${a}なかった`],
    ['te', te, `${a}なくて`],
    ['potential', `${e}る`, `${e}ない`],
    ['passive', `${a}れる`, `${a}れない`],
    ['causative', `${a}せる`, `${a}せない`],
    ['causative-passive', `${causativePassive}る`, `${causativePassive}ない`],
    ['volitional', `${s}${kana.o}う`, null],
    ['ba', `${e}ば`, `${a}なければ`],
    ['imperative', e, `${form}な`],
  ];
  if (cls === 'v5r-i') return aru(form, rows);
  if (cls === 'v5aru') return honorific(s, rows);
  return rows;
}

/** ある, and words ending in がある: the る row, but the plain negatives are built on ない. */
function aru(form: string, rows: Row[]): Row[] {
  const p = form.slice(0, -2);
  const negatives: Partial<Record<FormRowKey, string>> = {
    plain: `${p}ない`, past: `${p}なかった`, te: `${p}なくて`, ba: `${p}なければ`,
  };
  return rows
    .filter(([row]) => !VOICE_ROWS.includes(row))
    .map(([row, affirmative, negative]) => [row, affirmative, negatives[row] ?? negative]);
}

/** いらっしゃる, おっしゃる, くださる, なさる: い where the る row has り, and in the imperative. */
function honorific(s: string, rows: Row[]): Row[] {
  return rows
    .filter(([row]) => !VOICE_ROWS.includes(row))
    .map(([row, affirmative, negative]): Row => {
      if (row === 'polite') return [row, `${s}います`, `${s}いません`];
      if (row === 'imperative') return [row, `${s}い`, negative];
      return [row, affirmative, negative];
    });
}

function oneStep(cls: FormsClass, form: string): Row[] {
  const s = form.slice(0, -1);
  return [
    ['plain', form, `${s}ない`],
    ['polite', `${s}ます`, `${s}ません`],
    ['past', `${s}た`, `${s}なかった`],
    ['te', `${s}て`, `${s}なくて`],
    ['potential', `${s}られる`, `${s}られない`],
    ['passive', `${s}られる`, `${s}られない`],
    ['causative', `${s}させる`, `${s}させない`],
    ['causative-passive', `${s}させられる`, `${s}させられない`],
    ['volitional', `${s}よう`, null],
    ['ba', `${s}れば`, `${s}なければ`],
    // くれる has the bare imperative, くれ.
    ['imperative', cls === 'v1-s' ? s : `${s}ろ`, `${s}るな`],
  ];
}

const KURU: Row[] = [
  ['plain', 'くる', 'こない'],
  ['polite', 'きます', 'きません'],
  ['past', 'きた', 'こなかった'],
  ['te', 'きて', 'こなくて'],
  ['potential', 'こられる', 'こられない'],
  ['passive', 'こられる', 'こられない'],
  ['causative', 'こさせる', 'こさせない'],
  ['causative-passive', 'こさせられる', 'こさせられない'],
  ['volitional', 'こよう', null],
  ['ba', 'くれば', 'こなければ'],
  ['imperative', 'こい', 'くるな'],
];

/** The 来る rows with each cell rewritten. */
const kuru = (cell: (kana: string) => string): Row[] =>
  KURU.map(([row, affirmative, negative]) => [row, cell(affirmative), negative === null ? null : cell(negative)]);

function suru(form: string): Row[] {
  const s = form.slice(0, -2);
  const rows: Row[] = [
    ['plain', form, `${s}しない`],
    ['polite', `${s}します`, `${s}しません`],
    ['past', `${s}した`, `${s}しなかった`],
    ['te', `${s}して`, `${s}しなくて`],
    ['potential', `${s}できる`, `${s}できない`],
    ['passive', `${s}される`, `${s}されない`],
    ['causative', `${s}させる`, `${s}させない`],
    ['causative-passive', `${s}させられる`, `${s}させられない`],
    ['volitional', `${s}しよう`, null],
    ['ba', `${s}すれば`, `${s}しなければ`],
    ['imperative', `${s}しろ`, `${s}するな`],
  ];
  // 気ができる is not the potential of 気がする.
  return /[がを]$/.test(s) ? rows.filter(([row]) => row !== 'potential') : rows;
}

function iAdjective(form: string): Row[] {
  const s = form.slice(0, -1);
  return [
    ['plain', form, `${s}くない`],
    ['past', `${s}かった`, `${s}くなかった`],
    ['te', `${s}くて`, `${s}くなくて`],
    ['ba', `${s}ければ`, `${s}くなければ`],
    ['adverb', `${s}く`, null],
  ];
}

/** A word read with a final いい: the plain affirmative is itself, every other cell is built on よい. */
function iiAdjective(word: string): Row[] {
  return iAdjective(`${word.slice(0, -2)}よい`)
    .map(([row, affirmative, negative]) => [row, row === 'plain' ? word : affirmative, negative]);
}

function naAdjective(form: string): Row[] {
  return [
    ['plain', `${form}だ`, `${form}じゃない`],
    ['past', `${form}だった`, `${form}じゃなかった`],
    ['te', `${form}で`, `${form}じゃなくて`],
    ['nara', `${form}なら`, `${form}じゃなければ`],
    ['adverb', `${form}に`, null],
  ];
}

/** The table's cells; `read` holds the same rows in kana, for the tables that show readings. */
function table(written: Row[], read?: Row[]): RefFormRow[] {
  return written.map(([row, affirmative, negative], n) => ({
    row,
    affirmative: { text: affirmative, reading: read?.[n][1] ?? null },
    negative: negative === null ? null : { text: negative, reading: read?.[n][2] ?? null },
  }));
}

/** Whether the form ends the way its class does, and is not a word the rules are known to miss (§6.1). */
function fits(cls: FormsClass, form: string): boolean {
  // ござる is filed under v5r, and its polite form is ございます.
  if (/(ござる|御座る)$/.test(form)) return false;
  if (cls === 'adj-na') return true;
  if (cls === 'vk') return /(来る|くる)$/.test(form);
  // 有る, 在る and つつある do not conjugate as ある does.
  if (cls === 'v5r-i') return form === 'ある' || form.endsWith('がある');
  if (!form.endsWith(ENDINGS[cls])) return false;
  if (cls === 'v5k-s') return !form.endsWith('ゆく');
  // 行く words filed under plain v5k would get 行いた for 行った.
  if (cls === 'v5k') return !/(行く|往く|逝く|征く|いく|ゆく)$/.test(form);
  // たまう, たもう and たゆとう are filed under v5u-s but do not conjugate as 問う does.
  if (cls === 'v5u-s') return /(問う|訪う|請う|乞う|恋う)$/.test(form);
  // のたもう is a sound-changed のたまう: たもわない is not a word.
  if (cls === 'v5u') return !form.endsWith('たもう');
  // 食いつきがいい is an いい-adjective filed under the wrong class.
  if (cls === 'adj-i') return !/[がのもは]いい$/.test(form);
  return true;
}

/** True when the kana written at the end of `before` are how `read` ends, katakana folded. */
function kanaFit(before: string, read: string): boolean {
  const run = /[ぁ-ゟァ-ヺー-ヿ]*$/.exec(before)![0];
  return kataToHira(read).endsWith(kataToHira(run));
}

/**
 * The table of `form` conjugated as `cls`, or null when it gets none. `reading` is the reading of
 * `form`; only 来る and an いい-adjective written with kanji need it.
 */
export function conjugate(cls: FormsClass, form: string, reading: string | null): RefFormRow[] | null {
  if (!fits(cls, form)) return null;
  switch (cls) {
    case 'v1':
    case 'v1-s':
      return table(oneStep(cls, form));
    case 'vk': {
      const s = form.slice(0, -2);
      if (form.endsWith('くる')) return table(kuru((kana) => s + kana));
      if (!reading?.endsWith('くる')) return null;
      // Written with the kanji, the first kana of each is 来.
      const readStem = reading.slice(0, -2);
      // あったま来る is not read あたまにくる: a reading of another spelling would show in every cell.
      if (!kanaFit(s, readStem)) return null;
      return table(kuru((kana) => `${s}来${kana.slice(1)}`), kuru((kana) => readStem + kana));
    }
    case 'vs-i':
      return table(suru(form));
    case 'adj-i':
      return table(iAdjective(form));
    case 'adj-ix':
      if (form.endsWith('いい')) return table(iiAdjective(form));
      if (form.endsWith('よい')) return table(iAdjective(form));
      // 気持ち良い is not read きぶんいい: the kana before the kanji must be in the reading.
      if (hasKanji(form.slice(-2, -1)) && reading && /(いい|よい)$/.test(reading)
        && !kanaFit(form.slice(0, -2), reading.slice(0, -2))) return null;
      // Written with kanji (良い), the reading says which of the two it is.
      if (reading?.endsWith('いい')) return table(iAdjective(form), iiAdjective(reading));
      return reading?.endsWith('よい') ? table(iAdjective(form)) : null;
    case 'adj-na':
      return table(naAdjective(form));
    default:
      return table(fiveStep(cls, form));
  }
}

/** What a word's forms are worked out from (design §6.1). */
export interface FormsInput {
  /** The note's written form, before anything was taken off it. */
  noted: string;
  /** True when the entry was found by taking する, します or な off the note. */
  shortened: boolean;
  /** The dictionary form the note matched. */
  form: string;
  /** The reading of `form`: the word's own, else the entry's first that applies to it; null when there is none. */
  reading: string | null;
  /** The word-type codes of each sense the page shows, in order. */
  senses: string[][];
  /** The word-type codes of each dictionary entry spelled `${form}する`, all its senses together. Empty when there is none. */
  suruEntries: string[][];
  /** True when the note may be the polite form of a す-verb: すごします is 過ごす, not a する-verb. */
  mayBePolite: boolean;
}

const isFormsClass = (code: string): code is FormsClass => (FORMS_CLASSES as readonly string[]).includes(code);

/** The table of one of the owner's words, or null when it gets none. */
export function wordForms({ noted, shortened, form, reading, senses, suruEntries, mayBePolite }: FormsInput): RefFormRow[] | null {
  if (senses.length === 0) return null;
  // A noun noted with する is a する-verb, whatever the entry's senses say it is.
  if (shortened && /(する|します)$/.test(noted)) {
    // すごします is 過ごす in the polite form: すごする would be wrong.
    if (noted.endsWith('します') && mayBePolite) return null;
    // 供します is 供する, which has its own entry as a special verb: 供できる would be wrong.
    const special = suruEntries.some((pos) => pos.includes('vs-s') || pos.includes('vs-c') || !pos.includes('vs-i'));
    return special ? null : conjugate('vs-i', `${form}する`, null);
  }
  // 愛す and 達す are filed under an ordinary class they only partly follow.
  if (senses.some((pos) => pos.includes('vs-c'))) return null;
  // Only the first sense counts: まだ is a な-adjective in its fifth, and まだに is not a word.
  const classes = new Set(senses[0].filter(isFormsClass));
  // 厭う is filed as both v5u and v5u-s: which of the two it follows is not certain.
  if (classes.size !== 1) return null;
  const [cls] = classes;
  return conjugate(cls, form, reading);
}
