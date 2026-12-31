import type { ExampleLink, ExamplePair } from '../types.js';

/** How many examples a word keeps unless every sentence is asked for. */
const PER_WORD = 3;

/** `headword|n(reading or #entry)[sense]{form}~`, every part after the headword optional. */
const TOKEN = /^([^|([{~\s]+)(?:\|\d+)?(?:\(([^)]*)\))?(?:\[(\d+)\])?(?:\{([^}]*)\})?(~)?$/;
const A_LINE = /^A: (.*)\t(.*)#ID=(\d+)_(\d+)$/;

export interface Example { pair: ExamplePair; links: ExampleLink[] }

/** One word of a `B:` line, or null when it is not one. */
export function parseBToken(token: string): ExampleLink | null {
  const match = TOKEN.exec(token);
  if (!match) return null;
  const [, headword, paren, sense, form, checked] = match;
  const isSeq = /^#\d+$/.test(paren ?? '');
  return {
    headword,
    reading: isSeq ? null : (paren ?? null),
    seq: isSeq ? Number(paren.slice(1)) : null,
    sense: sense === undefined ? null : Number(sense),
    form: form ?? null,
    checked: checked !== undefined,
  };
}

/** The sentence pairs of `examples.utf`: an `A:` line with its ids, then the `B:` line of its words. */
export function parseExamples(text: string): Example[] {
  const examples: Example[] = [];
  let pair: ExamplePair | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith('B: ') && pair) {
      const links = line.slice(3).split(' ').map(parseBToken).filter((link) => link !== null);
      examples.push({ pair, links });
    }
    const a = A_LINE.exec(line);
    pair = a ? { ja: a[1], en: a[2], jaId: Number(a[3]), enId: Number(a[4]) } : null;
  }
  return examples;
}

interface Candidate { link: ExampleLink; index: number; length: number }

/** Checked first, then the shorter sentence, then the earlier one. */
function bestFirst(a: Candidate, b: Candidate): number {
  return Number(b.link.checked) - Number(a.link.checked) || a.length - b.length || a.index - b.index;
}

/**
 * The links to store, best first within each word (headword, reading and entry number), and the
 * sentences they point to. Among the best three, a sentence counts once for a word, however often
 * it uses it; `keepAll` keeps every link.
 */
export function selectLinks(all: Example[], keepAll: boolean): { pairs: ExamplePair[]; links: (ExampleLink & { pair: number })[] } {
  const words = new Map<string, Candidate[]>();
  all.forEach(({ pair, links }, index) => {
    const length = [...pair.ja].length;
    for (const link of links) {
      const key = `${link.headword}\t${link.reading}\t${link.seq}`;
      const candidates = words.get(key);
      if (!candidates) {
        words.set(key, [{ link, index, length }]);
        continue;
      }
      // Sentences arrive in file order, so an earlier use of the word in this one is the last added.
      const last = candidates[candidates.length - 1];
      if (keepAll || last.index !== index) candidates.push({ link, index, length });
      else if (link.checked) last.link = link;
    }
  });

  const kept: Candidate[] = [];
  for (const candidates of words.values()) {
    candidates.sort(bestFirst);
    for (const candidate of keepAll ? candidates : candidates.slice(0, PER_WORD)) kept.push(candidate);
  }

  const used = [...new Set(kept.map((c) => c.index))].sort((a, b) => a - b);
  const position = new Map(used.map((index, i) => [index, i]));
  return {
    pairs: used.map((index) => all[index].pair),
    links: kept.map(({ link, index }) => ({ ...link, pair: position.get(index)! })),
  };
}
