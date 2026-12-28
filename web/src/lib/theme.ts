export type PaletteId = 'ruri' | 'wakakusa' | 'kikyo' | 'ponyo' | 'jisho';
export type Theme = 'light' | 'dark';
export interface BaseTokens { bg: string; content: string; ink: string; muted: string; line: string; accent: string; accent2: string }

export const PALETTE_IDS: PaletteId[] = ['ruri', 'wakakusa', 'kikyo', 'ponyo', 'jisho'];

const b = (bg: string, content: string, ink: string, muted: string, line: string, accent: string, accent2: string): BaseTokens =>
  ({ bg, content, ink, muted, line, accent, accent2 });

export const PALETTES: Record<PaletteId, { label: string; light: BaseTokens; dark: BaseTokens }> = {
  ruri: {
    label: '瑠璃と月',
    light: b('#f1f4f9', '#fafbfe', '#2b3149', '#666e8f', '#dbe1ee', '#3d5aa5', '#7a7128'),
    dark: b('#131828', '#191f33', '#dde3f2', '#8b93b4', '#2a3149', '#93acea', '#d9b44a'),
  },
  wakakusa: {
    label: '若草',
    light: b('#f4f6ec', '#fbfcf6', '#2e3a2e', '#697362', '#dde3d0', '#47795b', '#80702a'),
    dark: b('#161c16', '#1c231c', '#e2e8da', '#93a08c', '#2b342b', '#82b995', '#d9b04a'),
  },
  kikyo: {
    label: '桔梗',
    light: b('#f4f2f8', '#fbfafd', '#352f45', '#6d6580', '#e2dded', '#6257a8', '#776a26'),
    dark: b('#171426', '#1d1930', '#e5e1f0', '#9c95b4', '#302a49', '#a99aec', '#d9b44a'),
  },
  ponyo: {
    label: 'ポニョ',
    light: b('#faf1ea', '#fefaf6', '#33424d', '#7c6b66', '#f0ddd0', '#ce3626', '#287a7c'),
    dark: b('#14232a', '#1a2c34', '#ecdfd4', '#93a4a2', '#2a4048', '#f08a7a', '#6fc0bd'),
  },
  jisho: {
    label: '辞書',
    // bg and content are deliberately swapped relative to the stylesheet.
    light: b('#f4f5f6', '#ffffff', '#1a1d21', '#5f656b', '#d9dcdf', '#c73e3a', '#3d5a80'),
    dark: b('#16181b', '#1d2024', '#e8eaec', '#9aa0a6', '#33373c', '#e06d66', '#7e9cc4'),
  },
};

export interface Tokens extends BaseTokens {
  side: string; chrome: string; ink2: string; chromeText: string; line2: string;
  sel: string; selInk: string; selIdle: string; selIdleInk: string;
  field: string; placeholder: string; mark: string;
  /** Focus ring: accent at 55% over content, strengthened until it reaches 3:1 on every pane and chrome tint. */
  focus: string;
  n5: string; n4: string; n3: string; n2: string; n1: string;
}

const JLPT: Record<Theme, Pick<Tokens, 'n5' | 'n4' | 'n3' | 'n2' | 'n1'>> = {
  light: { n5: '#2e6b33', n4: '#2a5a94', n3: '#a35418', n2: '#5d3a78', n1: '#8e3a4e' },
  dark: { n5: '#8fbf94', n4: '#8db2dd', n3: '#d99a63', n2: '#b195c9', n1: '#cf8fa0' },
};

const rgb = (hex: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** sRGB mix of two #rrggbb colours; weightA (0..1) is the share of `a`. */
export function mix(a: string, b: string, weightA: number): string {
  const ca = rgb(a);
  const cb = rgb(b);
  return '#' + ca.map((v, i) => Math.round(v * weightA + cb[i] * (1 - weightA)).toString(16).padStart(2, '0')).join('');
}

function luminance(hex: string): number {
  const [r, g, bl] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

/** WCAG 2 contrast ratio (unrounded). */
export function contrast(fg: string, bg: string): number {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const MIN = 4.5;
/** Non-text contrast (WCAG 1.4.11): focus indicators and other graphics. */
const MIN_GRAPHIC = 3;
/** Move `color` toward `toward` in 5% steps until it reaches `min`:1 on every background. */
function nudgeTo(min: number, color: string, toward: string, ...backs: string[]): string {
  for (let w = 1; w >= 0; w -= 0.05) {
    const c = mix(color, toward, w);
    if (backs.every((bg) => contrast(c, bg) >= min)) return c;
  }
  return toward;
}
/** Move `color` toward `toward` in 5% steps until it reaches 4.5:1 on every background. */
function nudge(color: string, toward: string, ...backs: string[]): string {
  return nudgeTo(MIN, color, toward, ...backs);
}

export function deriveTokens(base: BaseTokens, theme: Theme): Tokens {
  const { bg, content, ink, muted, line, accent, accent2 } = base;
  const dark = theme === 'dark';
  const side = dark ? mix(bg, '#000000', 0.84) : mix(bg, ink, 0.93);
  const chrome = dark ? mix(bg, ink, 0.94) : mix(bg, ink, 0.96);
  const ink2 = mix(ink, muted, 0.7);
  const chromeText = nudge(muted, ink2, side, chrome);
  const sel = dark ? mix(accent, bg, 0.5) : accent;
  const selIdle = mix(bg, ink, 0.87);
  const field = dark ? mix(bg, '#000000', 0.78) : '#ffffff';
  const mark = mix(accent2, content, 0.26);
  const j = JLPT[theme];
  const jl = (c: string) => nudge(c, ink, content, bg);
  return {
    ...base,
    side, chrome, ink2, chromeText,
    line2: mix(line, muted, 0.7),
    sel,
    selInk: nudge('#ffffff', dark ? bg : ink, sel),
    selIdle, selIdleInk: ink,
    field,
    placeholder: nudge(muted, ink, field),
    mark,
    focus: nudgeTo(MIN_GRAPHIC, mix(accent, content, 0.55), accent, content, bg, side, chrome),
    n5: jl(j.n5), n4: jl(j.n4), n3: jl(j.n3), n2: jl(j.n2), n1: jl(j.n1),
  };
}

/** A tint laid over the detail background: `percent` of `token` mixed into `content`. */
export interface Tint { token: keyof Tokens; percent: number }
/** Behind a note page's callouts (`.ga-callout` in ui.css). */
export const CALLOUT_TINT: Tint = { token: 'accent', percent: 6 };
/** Behind the cells a chart hit points at (`.ga-table .hit` in ui.css). */
export const ANCHOR_TINT: Tint = { token: 'accent', percent: 14 };

export function cssVars(t: Tokens): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(t)) out['--' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())] = v;
  return out;
}
