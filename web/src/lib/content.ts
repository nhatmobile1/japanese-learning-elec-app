/** Pure helpers for presenting dictionary glosses, source references, lines and dates. */

export interface CleanGloss {
  text: string;
  pos: string | null;
}

export const POS_LABELS: Record<string, string> = {
  n: 'noun',
  v: 'verb',
  'u-v': 'u-verb',
  'ru-v': 'ru-verb',
  'irr-v': 'irregular verb',
  vt: 'transitive verb',
  adv: 'adverb',
  adj: 'adjective',
  'i-adj': 'い-adjective',
  'い-adj': 'い-adjective',
  'na-adj': 'な-adjective',
  'な-adj': 'な-adjective',
  exp: 'expression',
  suf: 'suffix',
  pre: 'prefix',
  pref: 'prefix',
  part: 'particle',
  pron: 'pronoun',
  conj: 'conjunction',
  int: 'interjection',
  num: 'number',
  ctr: 'counter',
};

/** Strip part-of-speech codes and markers from a gloss; the first code becomes the label. */
export function cleanGloss(gloss: string | null | undefined): CleanGloss {
  if (!gloss) return { text: '', pos: null };
  let pos: string | null = null;
  const kept: string[] = [];
  for (const token of gloss.split(/\s+/)) {
    const m = /^\*?([^\s*]+)\.\*?$/.exec(token);
    const label = m ? POS_LABELS[m[1]] : undefined;
    if (label) {
      pos ??= label;
    } else {
      kept.push(token);
    }
  }
  const text = kept.join(' ').replace(/[◎○●★☆*]/g, '').replace(/\s+/g, ' ').trim();
  return { text, pos };
}

/** "Genki L07" → "Genki 7"; "Genki G" → "Genki Greetings"; "Minna no Nihongo L6" → "Minna 6"; anything else unchanged. */
export function sourceLabel(sourceRef: string): string {
  const m = /^(.*\S)\s+(?:L0*(\d+)|(G))$/.exec(sourceRef);
  if (!m) return sourceRef;
  const book = m[1] === 'Minna no Nihongo' ? 'Minna' : m[1];
  return `${book} ${m[2] ?? 'Greetings'}`;
}

/** Only these source types are textbook chapters; 'lesson' and 'grammar-note' are the owner's notes. */
export function isTextbookSource(sourceType: string): boolean {
  return sourceType === 'genki' || sourceType === 'quartet' || sourceType === 'minna';
}

/** Textbook labels for a word's sources: non-textbook sources dropped, de-duplicated, order kept. */
export function textbookTags(sources: { sourceType: string; sourceRef: string }[]): string[] {
  const tags: string[] = [];
  for (const s of sources) {
    if (!isTextbookSource(s.sourceType)) continue;
    const label = sourceLabel(s.sourceRef);
    if (!tags.includes(label)) tags.push(label);
  }
  return tags;
}

/** Markdown emphasis markers (`**bold**`, `*em*`) never belong in displayed Japanese. */
function stripEmphasis(s: string): string {
  return s.replace(/\*+/g, '').trim();
}

/** Split "上司（じょうし）- boss" into Japanese and cleaned English parts. */
export function splitLine(raw: string): { ja: string; en: string } {
  const m = /^(.*?)\s*[-–—](?=\s)\s*(.*)$/s.exec(raw);
  if (!m) return { ja: stripEmphasis(raw), en: '' };
  return { ja: stripEmphasis(m[1]), en: cleanGloss(m[2]).text };
}

export function isIsoDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-14" → "Dec 14, 2026" (from string parts, no timezone shift). */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${MONTHS[Number(m) - 1]} ${Number(d)}, ${y}`;
}

/** "2024-05" or "2024-05-09" → "May 2024". */
export function formatMonth(iso: string): string {
  const [y, m] = iso.split('-');
  return `${MONTHS[Number(m) - 1]} ${y}`;
}
