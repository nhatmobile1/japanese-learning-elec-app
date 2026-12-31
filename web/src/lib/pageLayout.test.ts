import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { pageGroups } from './pageLayout';

const has = (keys: string) => ({
  dictionary: keys.includes('d'), forms: keys.includes('f'), kanji: keys.includes('k'), notes: keys.includes('n'),
});

describe('pageGroups', () => {
  test('with kanji, the forms sit under the dictionary', () =>
    expect(pageGroups(has('dfkn'))).toEqual([
      { key: 'a', sections: ['dictionary', 'forms'] }, { key: 'b', sections: ['kanji'] }, { key: 'c', sections: ['notes'] },
    ]));
  test('without kanji, the forms take the second group', () =>
    expect(pageGroups(has('dfn'))).toEqual([
      { key: 'a', sections: ['dictionary'] }, { key: 'b', sections: ['forms'] }, { key: 'c', sections: ['notes'] },
    ]));
  test('a group with nothing to show does not exist', () => {
    expect(pageGroups(has('dkn')).map((g) => g.key)).toEqual(['a', 'b', 'c']);
    expect(pageGroups(has('dn'))).toEqual([{ key: 'a', sections: ['dictionary'] }, { key: 'c', sections: ['notes'] }]);
    expect(pageGroups(has('kn'))).toEqual([{ key: 'b', sections: ['kanji'] }, { key: 'c', sections: ['notes'] }]);
    expect(pageGroups(has('n'))).toEqual([{ key: 'c', sections: ['notes'] }]);
    expect(pageGroups(has(''))).toEqual([]);
  });
  test('the sections stay in reading order', () =>
    expect(pageGroups(has('dfkn')).flatMap((g) => g.sections)).toEqual(['dictionary', 'forms', 'kanji', 'notes']));
});

// ui.css cannot import constants, so the design's widths (§4) are held to it here.
describe('the column widths in ui.css', () => {
  const css = readFileSync(new URL('../ui/ui.css', import.meta.url), 'utf8');
  const rule = (min: number, size: string) =>
    new RegExp(`@container detail \\(min-width: ${min}px\\) \\{\\s*:root\\[data-size='${size}'\\] \\.detail-in \\{([^}]*)\\}`).exec(css)?.[1] ?? '';
  const zoom = (size: string) =>
    Number(new RegExp(`data-size='${size}'\\] :is\\(\\.list, \\.detail-in\\) \\{ zoom: ([\\d.]+); \\}`).exec(css)![1]);

  test.each([['default', 1100, 1750], ['small', 1012, 1610], ['large', 1243, 1978]] as const)(
    '%s text: two columns from %i px, three from %i px', (size, two, three) => {
      expect(rule(two, size)).toContain('--cols: 2;');
      expect(rule(two, size)).toContain('--grid-max: 1576px;');
      expect(rule(three, size)).toContain('--cols: 3;');
      expect(rule(three, size)).toContain('--grid-max: 2392px;');
    });
  test('the Small and Large widths are the Regular ones scaled by the text size', () => {
    for (const [size, two, three] of [['small', 1012, 1610], ['large', 1243, 1978]] as const) {
      expect(Math.abs(two - 1100 * zoom(size))).toBeLessThan(1);
      expect(Math.abs(three - 1750 * zoom(size))).toBeLessThan(1);
    }
  });
  test('the pane is the container, and a column stops at 760 px with 56 px between', () => {
    expect(css).toMatch(/\.detail \{[^}]*container: detail \/ inline-size;/);
    expect(css).toContain('grid-template-columns: repeat(var(--cols), minmax(0, 760px));');
    expect(css).toContain('column-gap: 56px;');
  });
});
