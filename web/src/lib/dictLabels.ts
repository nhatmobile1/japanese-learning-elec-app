import type { FormRowKey, RefSense } from '../types';

/** Plain labels for the dictionary's tag codes. A code in no table here has no label and is not shown. */
const WORD_TYPES: Record<string, string> = {
  n: 'noun', 'n-pr': 'proper noun', 'n-adv': 'adverbial noun', 'n-t': 'time noun', 'n-pref': 'prefix',
  pref: 'prefix', 'n-suf': 'suffix', suf: 'suffix', pn: 'pronoun', num: 'number', ctr: 'counter',
  prt: 'particle', conj: 'conjunction', int: 'interjection', exp: 'expression', adv: 'adverb',
  'adv-to': 'と-adverb', 'adj-i': 'い-adjective', 'adj-ix': 'い-adjective', 'adj-na': 'な-adjective',
  'adj-no': 'の-adjective', 'adj-pn': 'pre-noun adjective', 'adj-t': 'たる-adjective',
  'adj-f': 'used before a noun', aux: 'auxiliary', 'aux-v': 'auxiliary verb',
  'aux-adj': 'auxiliary adjective', cop: 'copula', v1: 'ru-verb', 'v1-s': 'ru-verb', vz: 'ru-verb',
  vk: 'irregular verb', 'vs-i': 'irregular verb', 'vs-s': 'irregular verb', vs: 'する-verb',
  vt: 'transitive 他動詞', vi: 'intransitive 自動詞',
};

const MISC: Record<string, string> = {
  uk: 'usually written in kana', abbr: 'abbreviation', arch: 'archaic', chn: "children's language",
  col: 'colloquial', dated: 'dated', derog: 'derogatory', euph: 'euphemism', fam: 'familiar', fem: 'feminine',
  form: 'formal', hist: 'historical', hon: 'honorific', hum: 'humble', id: 'idiom', joc: 'humorous',
  'm-sl': 'manga slang', male: 'masculine', 'net-sl': 'internet slang', obs: 'obsolete',
  'on-mim': 'sound or mimetic word', poet: 'poetic', pol: 'polite', proverb: 'proverb', quote: 'quotation',
  rare: 'rare', sens: 'sensitive', sl: 'slang', vulg: 'vulgar', X: 'rude', yoji: 'four-character idiom',
};

const DIALECTS: Record<string, string> = {
  bra: 'Brazilian Japanese', hob: 'Hokkaido dialect', ksb: 'Kansai dialect', ktb: 'Kanto dialect',
  kyb: 'Kyoto dialect', kyu: 'Kyushu dialect', nab: 'Nagano dialect', osb: 'Osaka dialect',
  rkb: 'Ryukyu dialect', thb: 'Tohoku dialect', tsb: 'Tosa dialect', tsug: 'Tsugaru dialect',
};

const FIELDS: Record<string, string> = {
  agric: 'agriculture', anat: 'anatomy', archeol: 'archeology', archit: 'architecture', art: 'art',
  astron: 'astronomy', audvid: 'audiovisual', aviat: 'aviation', baseb: 'baseball', biochem: 'biochemistry',
  biol: 'biology', bot: 'botany', boxing: 'boxing', Buddh: 'Buddhism', bus: 'business', cards: 'card games',
  chem: 'chemistry', chmyth: 'Chinese mythology', Christn: 'Christianity', civeng: 'civil engineering',
  cloth: 'clothing', comp: 'computing', cryst: 'crystallography', dent: 'dentistry', ecol: 'ecology',
  econ: 'economics', elec: 'electrical engineering', electr: 'electronics', embryo: 'embryology',
  engr: 'engineering', ent: 'entomology', figskt: 'figure skating', film: 'film', finc: 'finance',
  fish: 'fishing', food: 'food', gardn: 'gardening', genet: 'genetics', geogr: 'geography', geol: 'geology',
  geom: 'geometry', go: 'go (game)', golf: 'golf', gramm: 'grammar', grmyth: 'Greek mythology',
  horse: 'horse racing', internet: 'Internet', jpmyth: 'Japanese mythology', kabuki: 'kabuki', law: 'law',
  ling: 'linguistics', logic: 'logic', MA: 'martial arts', mahj: 'mahjong', manga: 'manga',
  math: 'mathematics', mech: 'mechanical engineering', med: 'medicine', met: 'meteorology', mil: 'military',
  min: 'mineralogy', mining: 'mining', motor: 'motorsport', music: 'music', noh: 'noh', ornith: 'ornithology',
  paleo: 'paleontology', pathol: 'pathology', pharm: 'pharmacology', phil: 'philosophy', photo: 'photography',
  physics: 'physics', physiol: 'physiology', politics: 'politics', print: 'printing',
  prowres: 'professional wrestling', psy: 'psychiatry', psyanal: 'psychoanalysis', psych: 'psychology',
  rail: 'railway', rommyth: 'Roman mythology', Shinto: 'Shinto', shogi: 'shogi', ski: 'skiing',
  sports: 'sports', stat: 'statistics', stockm: 'stock market', sumo: 'sumo', surg: 'surgery',
  telec: 'telecommunications', tradem: 'trademark', tv: 'television', vet: 'veterinary', vidg: 'video games',
  zool: 'zoology',
};

/** In the order `formLabel` tries them. */
const FORMS: [label: string, codes: string[]][] = [
  ['rare', ['rK', 'rk']],
  ['old', ['oK', 'ok']],
  ['irregular', ['iK', 'ik', 'io']],
];

/** The rows of the forms table. */
export const FORM_ROW_LABELS: Record<FormRowKey, string> = {
  plain: 'Plain', polite: 'Polite', past: 'Past', te: 'て-form', potential: 'Potential', passive: 'Passive',
  causative: 'Causative', 'causative-passive': 'Causative-passive', volitional: 'Volitional', ba: 'ば-form',
  nara: 'なら', imperative: 'Imperative', adverb: 'Adverb',
};

export const FORM_COLUMN_LABELS = { affirmative: 'Affirmative', negative: 'Negative' };

/** The dictionary has one `v5` code per verb ending; all of them are u-verbs. */
const U_VERB = 'u-verb';

/** Romaji terms the dictionary's own descriptions use; no label may contain one. */
export const ROMAJI_DENY: string[] = [
  'godan', 'ichidan', 'nidan', 'yodan', 'futsuumeishi', 'keiyoushi', 'keiyodoshi', 'fukushi', 'rentaishi',
  'kandoushi', 'jisho', 'ateji', 'gikun', 'jukujikun', 'yojijukugo', '-ben',
];

/** Own keys only, so a code such as `constructor` finds nothing. */
const lookUp = (table: Record<string, string>, code: string): string | undefined =>
  Object.prototype.hasOwnProperty.call(table, code) ? table[code] : undefined;

const labelled = (table: Record<string, string>, codes: string[]): string[] =>
  codes.flatMap((code) => lookUp(table, code) ?? []);

/** Word-type labels in the file's order, repeats removed. */
export function posLabels(codes: string[]): string[] {
  const labels = codes.flatMap((code) => (code.startsWith('v5') ? U_VERB : (lookUp(WORD_TYPES, code) ?? [])));
  return [...new Set(labels)];
}

export function senseTags(s: RefSense): string[] {
  return [...labelled(FIELDS, s.field), ...labelled(MISC, s.misc), ...labelled(DIALECTS, s.dial)];
}

export function formLabel(info: string[]): string | null {
  return FORMS.find(([, codes]) => codes.some((code) => info.includes(code)))?.[0] ?? null;
}

/** Splits a kanji's kun reading: what follows the `.` is okurigana, an outer `-` shows as `〜`. */
export function kunParts(reading: string): { stem: string; okurigana: string } {
  const [stem, ...rest] = reading.replace(/^-|-$/g, '〜').split('.');
  return { stem, okurigana: rest.join('.') };
}

export function gradeLabel(grade: number | null): string | null {
  if (grade === null) return null;
  if (grade >= 1 && grade <= 6) return `taught in grade ${grade}`;
  if (grade === 8) return 'taught in secondary school';
  return grade === 9 || grade === 10 ? 'used in names' : null;
}

/** True when more than 31 whole calendar days lie between the data's date and today. */
export function isStale(dataDate: string, today: Date): boolean {
  const [year, month, day] = dataDate.split('-').map(Number);
  // Both days counted in UTC, so a daylight-saving change cannot shorten one.
  const days = (Date.UTC(today.getFullYear(), today.getMonth(), today.getDate()) - Date.UTC(year, month - 1, day)) / 86_400_000;
  return days > 31;
}

/** Every label this module can produce. */
export const ALL_LABELS: string[] = [
  ...[WORD_TYPES, MISC, DIALECTS, FIELDS].flatMap((table) => Object.values(table)),
  U_VERB,
  ...FORMS.map(([label]) => label),
  ...Array.from({ length: 10 }, (_, i) => gradeLabel(i + 1)).flatMap((label) => label ?? []),
  ...Object.values(FORM_ROW_LABELS),
  ...Object.values(FORM_COLUMN_LABELS),
];
