import { decodeEucJp } from './io.js';

/**
 * KRADFILE and RADKFILE write these parts as a different character that contains the part, because
 * their character set lacks it. Maps the character written to the part to display.
 */
export const STAND_INS: Record<string, string> = {
  化: '亻', 个: '𠆢', 并: '丷', 刈: '刂', 乞: '𠂉', 込: '辶', 尚: '⺌', 忙: '忄',
  扎: '扌', 汁: '氵', 犯: '犭', 艾: '艹', 邦: '阝', 阡: '阝', 老: '耂', 杰: '灬',
  礼: '礻', 疔: '疒', 禹: '禸', 初: '衤', 買: '罒', 滴: '啇',
};

/** The JIS X 0212 character with this code (four hex digits), or null when it is not a code. */
export function jis212(code: string): string | null {
  if (!/^[0-9A-F]{4}$/i.test(code)) return null;
  const value = parseInt(code, 16);
  return decodeEucJp(new Uint8Array([0x8f, (value >> 8) | 0x80, (value & 0xff) | 0x80]));
}

/** KRADFILE's `kanji : part part …` lines. */
export function parseKrad(text: string): Map<string, string[]> {
  const kanji = new Map<string, string[]>();
  for (const line of text.split('\n')) {
    if (line.startsWith('#')) continue;
    const [literal, parts] = line.split(' : ');
    if (parts) kanji.set(literal, parts.trim().split(/\s+/));
  }
  return kanji;
}

/** RADKFILE's `$ part strokes [mark]` lines. The lines of kanji under each are not needed. */
export function parseRadk(text: string): Map<string, { strokes: number; mark: string | null }> {
  const parts = new Map<string, { strokes: number; mark: string | null }>();
  for (const line of text.split('\n')) {
    if (!line.startsWith('$')) continue;
    const [, part, strokes, mark] = line.trim().split(/\s+/);
    parts.set(part, { strokes: Number(strokes), mark: mark ?? null });
  }
  return parts;
}

/** Puts the part to display beside each part as written. A marked part is a stand-in. */
export function combineParts(
  krad: Map<string, string[]>,
  radk: Map<string, { strokes: number; mark: string | null }>,
): {
  kanjiParts: Map<string, { written: string; display: string }[]>;
  parts: Map<string, { display: string; strokes: number }>;
} {
  const parts = new Map<string, { display: string; strokes: number }>();
  for (const [written, { strokes, mark }] of radk) {
    const display = mark === null ? written : STAND_INS[written];
    if (!display) throw new Error(`unknown stand-in ${written}`);
    parts.set(written, { display, strokes });
  }
  const kanjiParts = new Map<string, { written: string; display: string }[]>();
  for (const [literal, list] of krad) {
    kanjiParts.set(literal, list.map((written) => ({ written, display: parts.get(written)?.display ?? written })));
  }
  return { kanjiParts, parts };
}
