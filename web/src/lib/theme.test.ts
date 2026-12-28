import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { ANCHOR_TINT, CALLOUT_TINT, contrast, cssVars, deriveTokens, mix, PALETTE_IDS, PALETTES, type Tint, type Tokens } from './theme';

// The old stylesheet is gone: this table is the record of the base palette values (a binding constraint).
// Order: bg, content, ink, muted, line, accent, accent2.
const BASE: Record<string, [string, string, string, string, string, string, string]> = {
  'ruri light': ['#f1f4f9', '#fafbfe', '#2b3149', '#666e8f', '#dbe1ee', '#3d5aa5', '#7a7128'],
  'ruri dark': ['#131828', '#191f33', '#dde3f2', '#8b93b4', '#2a3149', '#93acea', '#d9b44a'],
  'wakakusa light': ['#f4f6ec', '#fbfcf6', '#2e3a2e', '#697362', '#dde3d0', '#47795b', '#80702a'],
  'wakakusa dark': ['#161c16', '#1c231c', '#e2e8da', '#93a08c', '#2b342b', '#82b995', '#d9b04a'],
  'kikyo light': ['#f4f2f8', '#fbfafd', '#352f45', '#6d6580', '#e2dded', '#6257a8', '#776a26'],
  'kikyo dark': ['#171426', '#1d1930', '#e5e1f0', '#9c95b4', '#302a49', '#a99aec', '#d9b44a'],
  'ponyo light': ['#faf1ea', '#fefaf6', '#33424d', '#7c6b66', '#f0ddd0', '#ce3626', '#287a7c'],
  'ponyo dark': ['#14232a', '#1a2c34', '#ecdfd4', '#93a4a2', '#2a4048', '#f08a7a', '#6fc0bd'],
  'jisho light': ['#f4f5f6', '#ffffff', '#1a1d21', '#5f656b', '#d9dcdf', '#c73e3a', '#3d5a80'], // bg and content swapped
  'jisho dark': ['#16181b', '#1d2024', '#e8eaec', '#9aa0a6', '#33373c', '#e06d66', '#7e9cc4'],
};
test.each(Object.entries(BASE))('base values of %s are fixed', (name, v) => {
  const [id, th] = name.split(' ') as [keyof typeof PALETTES, 'light' | 'dark'];
  const [bg, content, ink, muted, line, accent, accent2] = v;
  expect(PALETTES[id][th]).toEqual({ bg, content, ink, muted, line, accent, accent2 });
});
test('palette labels and order', () =>
  expect(PALETTE_IDS.map((id) => PALETTES[id].label)).toEqual(['瑠璃と月', '若草', '桔梗', 'ポニョ', '辞書']));
test('every palette set is pinned', () =>
  expect(Object.keys(BASE).sort()).toEqual(PALETTE_IDS.flatMap((id) => [`${id} light`, `${id} dark`]).sort()));
test('mix and contrast', () => {
  expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 1);
});
test('cssVars names every token in kebab-case', () => {
  const vars = cssVars(deriveTokens(PALETTES.ruri.light, 'light'));
  expect(Object.keys(vars)).toHaveLength(25);
  for (const k of ['--chrome-text', '--sel-idle-ink', '--accent2', '--n5', '--focus']) expect(vars).toHaveProperty(k);
  expect(vars['--bg']).toBe('#f1f4f9');
});
const PAIRS: [keyof Tokens, keyof Tokens][] = [
  ['ink', 'content'], ['ink', 'bg'], ['ink', 'side'], ['ink', 'chrome'], ['ink2', 'content'], ['ink2', 'bg'],
  ['muted', 'content'], ['muted', 'bg'], ['chromeText', 'side'], ['chromeText', 'chrome'],
  ['accent', 'content'], ['accent', 'bg'], ['accent2', 'content'], ['accent2', 'bg'],
  // selIdleInk on selIdle also covers a current sidebar item's count (ui.css: `.side-item[aria-current='page'] .n`).
  ['selInk', 'sel'], ['selIdleInk', 'selIdle'], ['placeholder', 'field'], ['ink', 'field'], ['ink', 'mark'], ['ink', 'line'],
  ['n5', 'content'], ['n5', 'bg'], ['n4', 'content'], ['n4', 'bg'], ['n3', 'content'], ['n3', 'bg'], ['n2', 'content'], ['n2', 'bg'], ['n1', 'content'], ['n1', 'bg'],
];
describe.each(PALETTE_IDS.flatMap((id) => (['light', 'dark'] as const).map((th) => [id, th] as const)))('%s %s', (id, th) => {
  const t = deriveTokens(PALETTES[id][th], th);
  test.each(PAIRS)('%s on %s ≥ 4.5', (fg, bg) => expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5));
  // Note pages: bold in a tinted cell stays ink (`.hit strong` in ui.css), since accent misses 4.5:1 there in some
  // sets; ink2 is the furigana and code colour on both tints.
  const over = ({ token, percent }: Tint) => mix(t[token], t.content, percent / 100);
  test.each([['callout', CALLOUT_TINT], ['anchor', ANCHOR_TINT]] as const)('ink and ink2 on the %s tint ≥ 4.5', (_, tint) => {
    expect(contrast(t.ink, over(tint))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(t.ink2, over(tint))).toBeGreaterThanOrEqual(4.5);
  });
  test('sidebar icons (graphics, not text) reach 3:1', () => expect(contrast(t.accent, t.side)).toBeGreaterThanOrEqual(3));
  test.each(['content', 'bg', 'side', 'chrome'] as const)('focus ring on %s reaches 3:1', (bg) =>
    expect(contrast(t.focus, t[bg])).toBeGreaterThanOrEqual(3));
  test('base values pass through untouched', () => expect(t).toMatchObject(PALETTES[id][th]));
});
// ui.css cannot import the constants, so the two are held together here.
test.each([['.ga-callout', CALLOUT_TINT], ['.ga-table .hit', ANCHOR_TINT]] as const)('%s uses its tint constant', (selector, { token, percent }) => {
  const css = readFileSync(new URL('../ui/ui.css', import.meta.url), 'utf8');
  const rule = css.slice(css.indexOf(`\n${selector} {`)).split('}')[0];
  expect(rule).toContain(`background: color-mix(in srgb, var(--${token}) ${percent}%, var(--content));`);
});
