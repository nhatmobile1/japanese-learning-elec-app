import { describe, expect, test } from 'vitest';
import { contrast, cssVars, deriveTokens, mix, PALETTE_IDS, PALETTES, type Tokens } from './theme';

test('base values are the stylesheet’s, with 辞書 light swapped', () => {
  expect(PALETTES.ruri.light).toEqual({ bg: '#f1f4f9', content: '#fafbfe', ink: '#2b3149', muted: '#666e8f', line: '#dbe1ee', accent: '#3d5aa5', accent2: '#7a7128' });
  expect(PALETTES.ruri.dark).toEqual({ bg: '#131828', content: '#191f33', ink: '#dde3f2', muted: '#8b93b4', line: '#2a3149', accent: '#93acea', accent2: '#d9b44a' });
  expect(PALETTES.jisho.light).toMatchObject({ bg: '#f4f5f6', content: '#ffffff', accent: '#c73e3a' });
  expect(PALETTE_IDS.map((id) => PALETTES[id].label)).toEqual(['瑠璃と月', '若草', '桔梗', 'ポニョ', '辞書']);
  expect(PALETTE_IDS.map((id) => [PALETTES[id].light.accent, PALETTES[id].dark.accent])).toEqual([
    ['#3d5aa5', '#93acea'], ['#47795b', '#82b995'], ['#6257a8', '#a99aec'], ['#ce3626', '#f08a7a'], ['#c73e3a', '#e06d66']]);
});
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
  ['selInk', 'sel'], ['selIdleInk', 'selIdle'], ['placeholder', 'field'], ['ink', 'field'], ['ink', 'mark'],
  ['n5', 'content'], ['n5', 'bg'], ['n4', 'content'], ['n4', 'bg'], ['n3', 'content'], ['n3', 'bg'], ['n2', 'content'], ['n2', 'bg'], ['n1', 'content'], ['n1', 'bg'],
];
describe.each(PALETTE_IDS.flatMap((id) => (['light', 'dark'] as const).map((th) => [id, th] as const)))('%s %s', (id, th) => {
  const t = deriveTokens(PALETTES[id][th], th);
  test.each(PAIRS)('%s on %s ≥ 4.5', (fg, bg) => expect(contrast(t[fg], t[bg])).toBeGreaterThanOrEqual(4.5));
  test('sidebar icons (graphics, not text) reach 3:1', () => expect(contrast(t.accent, t.side)).toBeGreaterThanOrEqual(3));
  test.each(['content', 'bg', 'side', 'chrome'] as const)('focus ring on %s reaches 3:1', (bg) =>
    expect(contrast(t.focus, t[bg])).toBeGreaterThanOrEqual(3));
  test('base values pass through untouched', () => expect(t).toMatchObject(PALETTES[id][th]));
});
