export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'bold' | 'italic'; children: InlineNode[] }
  | { type: 'code'; text: string }
  | { type: 'br' };

// In order: a code span, <br>, a run of asterisks, any other character.
const TOKEN_RE = /`([^`]+)`|(<br ?\/?>)|(\*+)|[\s\S]/giu;
const NON_SPACE_RE = /^\S/;
const ENDS_NON_SPACE_RE = /\S$/;

/** An asterisk run still waiting to close; `mark` is its place in the output, holding the stars not yet used. */
interface Opener {
  mark: { type: 'text'; text: string };
  stars: number;
}

/** How many stars two runs pair off: 2 is bold, 1 is italic, 0 when `*` meets `**`. */
function paired(open: number, close: number): 0 | 1 | 2 {
  if (open >= 2 && close >= 2) return 2;
  return open % 2 && close % 2 ? 1 : 0;
}

function mergeText(nodes: InlineNode[]): InlineNode[] {
  const out: InlineNode[] = [];
  for (const node of nodes) {
    const prev = out[out.length - 1];
    if (node.type === 'text' && prev?.type === 'text') prev.text += node.text;
    else if (node.type === 'bold' || node.type === 'italic') out.push({ type: node.type, children: mergeText(node.children) });
    else out.push({ ...node });
  }
  return out;
}

/** The note pages' inline Markdown: **bold**, *italic*, `code` and <br>. Everything else is literal text. */
export function parseInline(text: string): InlineNode[] {
  const out: InlineNode[] = [];
  const openers: Opener[] = [];
  for (const m of text.matchAll(TOKEN_RE)) {
    const [token, code, br, run] = m;
    if (code !== undefined) out.push({ type: 'code', text: code });
    else if (br !== undefined) out.push({ type: 'br' });
    else if (run === undefined) out.push({ type: 'text', text: token });
    else {
      let stars = run.length;
      if (ENDS_NON_SPACE_RE.test(text.slice(0, m.index))) {
        for (let i = openers.length - 1; i >= 0 && stars > 0; ) {
          const opener = openers[i];
          const used = paired(opener.stars, stars);
          if (!used) {
            i--;
            continue;
          }
          const at = out.indexOf(opener.mark);
          const children = out.splice(at + 1);
          opener.stars -= used;
          stars -= used;
          opener.mark.text = '*'.repeat(opener.stars);
          if (!opener.stars) out.pop();
          out.push({ type: used === 2 ? 'bold' : 'italic', children });
          // Openers inside the new node can no longer close: they stay literal.
          openers.length = opener.stars ? i + 1 : i;
          i = openers.length - 1;
        }
      }
      if (!stars) continue;
      const mark = { type: 'text' as const, text: '*'.repeat(stars) };
      out.push(mark);
      if (NON_SPACE_RE.test(text.slice(m.index + token.length))) openers.push({ mark, stars });
    }
  }
  return mergeText(out);
}

// Kana and kanji make a run Japanese; the punctuation and full-width characters beside them belong to it.
const JAPANESE_RUN_RE =
  /[\u3000-\u303f゠・ー\uff00-\uff65]*[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}][\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}\u3000-\u303f゠・ー\uff00-\uff65]*/gu;

/** Cuts mixed text into Japanese runs and the text between them, for marking the runs lang="ja". */
export function splitJapanese(text: string): { text: string; ja: boolean }[] {
  const out: { text: string; ja: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(JAPANESE_RUN_RE)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), ja: false });
    out.push({ text: m[0], ja: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), ja: false });
  return out;
}
