/**
 * The text stored in the reference file for an entry and a kanji: their JSON without what can be
 * restored when reading, which more than halves the file. Nothing is lost.
 */
import type { DictEntry, DictForm, DictGloss, DictLoan, DictSense, KanjiRecord } from './types.js';

type Group = KanjiRecord['groups'][number];
type Tuple = (string | null)[];

/** `JSON.stringify`'s replacer: leaves out empty lists, `false` and `null`. */
function dropEmpty(_key: string, value: unknown): unknown {
  return value === false || value === null || (Array.isArray(value) && value.length === 0) ? undefined : value;
}

// The stored shapes: any property that would be empty is missing.
type PackedForm = Partial<DictForm> & { text: string };
type PackedReading = PackedForm & { restr?: string[]; noKanji?: boolean };
type PackedSense = Partial<Omit<DictSense, 'gloss' | 'lsource'>> & { gloss?: (string | DictGloss)[]; lsource?: DictLoan[] };
interface PackedEntry { kanji?: PackedForm[]; readings?: PackedReading[]; senses?: PackedSense[] }

export function packEntry(e: DictEntry): string {
  const packed: PackedEntry = {
    kanji: e.kanji,
    readings: e.readings,
    senses: e.senses.map((s) => ({ ...s, gloss: s.gloss.map((g) => (g.type ? g : g.text)) })),
  };
  return JSON.stringify(packed, dropEmpty);
}

export function unpackEntry(seq: number, data: string): DictEntry {
  const { kanji = [], readings = [], senses = [] } = JSON.parse(data) as PackedEntry;
  return {
    seq,
    kanji: kanji.map(({ text, info = [], pri = [] }) => ({ text, info, pri })),
    readings: readings.map(({ text, info = [], pri = [], restr = [], noKanji = false }) => ({ text, info, pri, restr, noKanji })),
    senses: senses.map(({
      pos = [], stagk = [], stagr = [], gloss = [], field = [], misc = [], dial = [], info = [],
      xref = [], ant = [], lsource = [],
    }) => ({
      pos, stagk, stagr, gloss: gloss.map((g) => (typeof g === 'string' ? { text: g } : g)),
      field, misc, dial, info, xref, ant, lsource,
    })),
  };
}

/** A record's values in a fixed order, without the absent ones at the end. */
function tuple(...values: (string | undefined)[]): Tuple {
  const out: Tuple = values.map((v) => v ?? null);
  while (out.at(-1) === null) out.pop();
  return out;
}

/** The named properties that have a value in a tuple; an absent one is left off the record. */
function present<K extends string>(keys: K[], values: Tuple): Partial<Record<K, string>> {
  const out: Partial<Record<K, string>> = {};
  keys.forEach((key, i) => {
    const value = values[i];
    if (value != null) out[key] = value;
  });
  return out;
}

const typeValue = (r: { type: string; value: string }) => tuple(r.type, r.value);
const fromTypeValue = ([type, value]: Tuple) => ({ type: type!, value: value! });

interface PackedKanji {
  codepoints?: Tuple[]; radicals?: Tuple[]; grade?: number; strokes?: number[]; freq?: number; jlpt?: number;
  variants?: Tuple[]; radNames?: string[]; dicRefs?: Tuple[]; queryCodes?: Tuple[];
  groups?: { readings?: Tuple[]; meanings?: Tuple[] }[]; nanori?: string[];
}

export function packKanji(k: KanjiRecord): string {
  // JSON.stringify leaves out an undefined property, which is how the literal is dropped.
  return JSON.stringify({
    ...k,
    literal: undefined,
    codepoints: k.codepoints.map(typeValue),
    radicals: k.radicals.map(typeValue),
    variants: k.variants.map(typeValue),
    dicRefs: k.dicRefs.map((r) => tuple(r.type, r.value, r.vol, r.page)),
    queryCodes: k.queryCodes.map((c) => tuple(c.type, c.value, c.misclass)),
    groups: k.groups.map((g) => ({
      readings: g.readings.map((r) => tuple(r.type, r.value, r.onType, r.status)),
      meanings: g.meanings.map((m) => tuple(m.lang, m.value)),
    })),
  }, (key, value) => {
    // A null inside a tuple holds the place of an absent value and has to stay.
    if (value === null && /^\d+$/.test(key)) return value;
    return dropEmpty(key, value);
  });
}

export function unpackKanji(literal: string, data: string): KanjiRecord {
  const {
    codepoints = [], radicals = [], grade = null, strokes = [], freq = null, jlpt = null,
    variants = [], radNames = [], dicRefs = [], queryCodes = [], groups = [], nanori = [],
  } = JSON.parse(data) as PackedKanji;
  return {
    literal,
    codepoints: codepoints.map(fromTypeValue),
    radicals: radicals.map(fromTypeValue),
    grade, strokes, freq, jlpt,
    variants: variants.map(fromTypeValue),
    radNames,
    dicRefs: dicRefs.map(([type, value, ...rest]) => ({ type: type!, value: value!, ...present(['vol', 'page'], rest) })),
    queryCodes: queryCodes.map(([type, value, ...rest]) => ({ type: type!, value: value!, ...present(['misclass'], rest) })),
    groups: groups.map(({ readings = [], meanings = [] }): Group => ({
      readings: readings.map(([type, value, ...rest]) => ({ type: type!, value: value!, ...present(['onType', 'status'], rest) })),
      meanings: meanings.map(([lang, value]) => ({ lang: lang!, value: value! })),
    })),
    nanori,
  };
}
