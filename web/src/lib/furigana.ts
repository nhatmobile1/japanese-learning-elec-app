const KANA_ONLY_RE = /^[ぁ-ゖァ-ヺー-ヾゝゞー・、。～]+$/;
const READING_RE = /（([^（）]+)）/g;
// Characters that may belong to the word a reading is attached to.
const KANJI_CH = '\\u3400-\\u4dbf\\u4e00-\\u9fff々〆ヶ0-9０-９';
const KANA_CH = 'ぁ-ゖァ-ヺー-ヾゝゞ';
const KANJI_CHAR_RE = new RegExp(`[${KANJI_CH}]`);
const RUN_TAIL_RE = new RegExp(`[${KANJI_CH}${KANA_CH}]+$`);
const PIECE_RE = new RegExp(`[${KANJI_CH}]+|[^${KANJI_CH}]+`, 'g');

export interface RubySegment {
  base: string;
  ruby?: string;
}

/** Fold katakana to hiragana so 'ネコ' and 'ねこ' compare equal. */
function fold(s: string): string {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Align suffix `s` (kanji + kana mix) with `reading`; null when it does not fit. */
function align(s: string, reading: string): RubySegment[] | null {
  const pieces = s.match(PIECE_RE) ?? [];
  const pattern = pieces
    .map((p) => (KANJI_CHAR_RE.test(p[0]) ? '(.+?)' : escapeRe(fold(p))))
    .join('');
  const m = new RegExp(`^${pattern}$`).exec(fold(reading));
  if (!m) return null;
  let g = 1;
  let pos = 0;
  return pieces.map((p) => {
    if (!KANJI_CHAR_RE.test(p[0])) {
      pos += p.length;
      return { base: p };
    }
    const len = m[g++].length;
    const ruby = reading.slice(pos, pos + len);
    pos += len;
    return { base: p, ruby };
  });
}

function push(out: RubySegment[], seg: RubySegment): void {
  const prev = out[out.length - 1];
  if (!seg.ruby && prev && !prev.ruby) prev.base += seg.base;
  else out.push(seg);
}

/** Split 漢字（かな） furigana notation into ruby segments; leaves other text alone. */
export function parseFurigana(text: string): RubySegment[] {
  const out: RubySegment[] = [];
  let last = 0;
  for (const m of text.matchAll(READING_RE)) {
    if (!KANA_ONLY_RE.test(m[1])) continue; // （English） etc. — not furigana
    const run = RUN_TAIL_RE.exec(text.slice(last, m.index))?.[0];
    if (!run) continue;
    for (let i = 0; i < run.length; i++) {
      const suffix = run.slice(i);
      if (!KANJI_CHAR_RE.test(suffix)) break; // no kanji left in any shorter suffix
      const segs = align(suffix, m[1]);
      if (!segs) continue;
      const start = m.index - suffix.length;
      if (start > last) push(out, { base: text.slice(last, start) });
      for (const s of segs) push(out, s);
      last = m.index + m[0].length;
      break;
    }
  }
  if (last < text.length) push(out, { base: text.slice(last) });
  return out;
}
