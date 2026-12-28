import { describe, expect, test } from 'vitest';
import { parseInline, splitJapanese, type InlineNode } from './inline';

const t = (text: string): InlineNode => ({ type: 'text', text });
const b = (...children: InlineNode[]): InlineNode => ({ type: 'bold', children });
const i = (...children: InlineNode[]): InlineNode => ({ type: 'italic', children });
const br: InlineNode = { type: 'br' };

const joined = (nodes: InlineNode[]): string =>
  nodes.map((n) => (n.type === 'br' ? '' : 'children' in n ? joined(n.children) : n.text)).join('');

describe('parseInline', () => {
  test('plain, bold, italic, code', () => {
    expect(parseInline('plain')).toEqual([t('plain')]);
    expect(parseInline('a **b** c')).toEqual([t('a '), b(t('b')), t(' c')]);
    expect(parseInline('*窓を閉めた。 — I closed it.*')).toEqual([i(t('窓を閉めた。 — I closed it.'))]);
    expect(parseInline('**三本（さんぼん）**')).toEqual([b(t('三本（さんぼん）'))]);
    expect(parseInline('`を + 他動詞`')).toEqual([{ type: 'code', text: 'を + 他動詞' }]);
    expect(parseInline('')).toEqual([]);
  });

  test('br variants', () => {
    for (const tag of ['<br>', '<br/>', '<br />', '<BR>', '<Br >']) expect(parseInline(`a${tag}b`)).toEqual([t('a'), br, t('b')]);
  });

  test('br inside bold and italic', () => {
    expect(parseInline('**a<br>b**')).toEqual([b(t('a'), br, t('b'))]);
    expect(parseInline('*a<br/>b*')).toEqual([i(t('a'), br, t('b'))]);
  });

  test('bold and italic nest both ways', () => {
    expect(parseInline('**a *b* c**')).toEqual([b(t('a '), i(t('b')), t(' c'))]);
    expect(parseInline('*a **b** c*')).toEqual([i(t('a '), b(t('b')), t(' c'))]);
    expect(parseInline('***a***')).toEqual([i(b(t('a')))]);
    expect(parseInline('**a *b***')).toEqual([b(t('a '), i(t('b')))]);
    expect(parseInline('***a** b*')).toEqual([i(b(t('a')), t(' b'))]);
  });

  test('nothing is parsed inside a code span', () => {
    expect(parseInline('`**a** <br> *b*`')).toEqual([{ type: 'code', text: '**a** <br> *b*' }]);
    expect(parseInline('**a `b**` c**')).toEqual([b(t('a '), { type: 'code', text: 'b**' }, t(' c'))]);
  });

  test('other Markdown and HTML stay literal', () => {
    for (const s of ['_a_ __b__', '[a](b)', '~~a~~', '<b>a</b>', '<br x>', '< br>', '</br>']) expect(parseInline(s)).toEqual([t(s)]);
  });

  test('backslash is an ordinary character, not an escape', () => {
    expect(parseInline('\\*a*')).toEqual([t('\\'), i(t('a'))]);
  });

  test('spaced, unclosed and empty markers are literal', () => {
    for (const s of ['2 * 3 * 4', '**open', '*open', 'a `b', 'a* b*', '*a *', '****', '**', '``']) {
      expect(parseInline(s)).toEqual([t(s)]);
    }
  });

  test('markers that would cross stay literal', () => {
    expect(parseInline('**a *b** c*')).toEqual([b(t('a *b')), t(' c*')]);
    expect(parseInline('*a **b* c**')).toEqual([i(t('a **b')), t(' c**')]);
  });

  test('markers and br work inside full-width parentheses', () => {
    expect(parseInline('（**x**）')).toEqual([t('（'), b(t('x')), t('）')]);
    expect(parseInline('（a<br>b）')).toEqual([t('（a'), br, t('b）')]);
  });

  test('furigana without markers is one text node', () => {
    expect(parseInline('漢字（かな）')).toEqual([t('漢字（かな）')]);
  });

  test('a code span keeps full-width parentheses verbatim', () => {
    expect(parseInline('`漢字（*かな*）`')).toEqual([{ type: 'code', text: '漢字（*かな*）' }]);
  });

  test('only markers and punctuation comes back as literal text', () => {
    for (const s of ['*', '**', '***', '`', '<', '<br', '>', '* *', '** **', '<<br', '*`', '（', '）*']) {
      expect(parseInline(s)).toEqual([t(s)]);
    }
  });

  test('never drops characters', () => {
    const atoms = ['*', '`', 'a', ' ', '（', '）', '<br>', '<'];
    let inputs = [''];
    for (let len = 0; len < 6; len++) {
      inputs = inputs.flatMap((s) => atoms.map((a) => s + a));
      for (const s of inputs) {
        // Every marker is either consumed or kept, so the other characters must all survive in order.
        const strip = (x: string) => x.replace(/<br>|[*`]/g, '');
        expect(strip(joined(parseInline(s)))).toBe(strip(s));
      }
    }
  });
});

describe('splitJapanese', () => {
  const ja = (text: string) => splitJapanese(text).filter((r) => r.ja).map((r) => r.text);
  test('separates Japanese runs from the rest and loses nothing', () => {
    expect(splitJapanese('use つ for 三つ, up to 10')).toEqual([
      { text: 'use ', ja: false }, { text: 'つ', ja: true }, { text: ' for ', ja: false },
      { text: '三つ', ja: true }, { text: ', up to 10', ja: false },
    ]);
  });
  test('Japanese punctuation, full-width digits and long vowels stay inside the run', () => {
    expect(ja('A 「３つ、ください。」 B')).toEqual(['「３つ、ください。」']);
    expect(ja('コーヒー・お茶 and 時々')).toEqual(['コーヒー・お茶', '時々']);
    expect(ja('～ている')).toEqual(['～ている']);
  });
  test('punctuation without kana or kanji is not Japanese', () => {
    expect(splitJapanese('one ・ two（three）')).toEqual([{ text: 'one ・ two（three）', ja: false }]);
    expect(splitJapanese('')).toEqual([]);
  });
});
