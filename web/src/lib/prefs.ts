import { PALETTE_IDS, type PaletteId, type Theme } from './theme';

export interface Prefs {
  palette: PaletteId; appearance: 'auto' | 'light' | 'dark';
  headword: 'kyokasho' | 'mincho' | 'gothic' | 'klee'; japanese: 'gothic' | 'maru' | 'kyokasho' | 'mincho';
  definitions: 'serif' | 'sans'; size: 'small' | 'default' | 'large'; sidebar: boolean;
  /** Whether a song page shows the English under its lines. */
  songEnglish: boolean;
}

export const DEFAULT_PREFS: Prefs = {
  palette: 'ruri', appearance: 'auto', headword: 'kyokasho', japanese: 'gothic', definitions: 'serif', size: 'default', sidebar: true,
  songEnglish: true,
};

export const PREF_KEYS: Record<keyof Prefs, string> = {
  palette: 'palette', appearance: 'appearance', headword: 'font.headword', japanese: 'font.japanese',
  definitions: 'font.definitions', size: 'textSize', sidebar: 'sidebar',
  songEnglish: 'songs.english',
};

const pick = <T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T =>
  (allowed as readonly string[]).includes(raw ?? '') ? (raw as T) : fallback;

const flag = (raw: string | null, fallback: boolean): boolean => (raw === '1' ? true : raw === '0' ? false : fallback);

export function readPrefs(get: (key: string) => string | null): Prefs {
  const safe = (key: string): string | null => {
    try { const v = get(key); return typeof v === 'string' ? v : null; } catch { return null; }
  };
  const d = DEFAULT_PREFS;
  const legacy = pick(safe('theme'), ['light', 'dark'] as const, d.appearance as 'light' | 'dark');
  const hasLegacy = safe('theme') === 'light' || safe('theme') === 'dark';
  return {
    palette: pick(safe(PREF_KEYS.palette), PALETTE_IDS, d.palette),
    appearance: pick(safe(PREF_KEYS.appearance), ['auto', 'light', 'dark'] as const, hasLegacy ? legacy : d.appearance),
    headword: pick(safe(PREF_KEYS.headword), ['kyokasho', 'mincho', 'gothic', 'klee'] as const, d.headword),
    japanese: pick(safe(PREF_KEYS.japanese), ['gothic', 'maru', 'kyokasho', 'mincho'] as const, d.japanese),
    definitions: pick(safe(PREF_KEYS.definitions), ['serif', 'sans'] as const, d.definitions),
    size: pick(safe(PREF_KEYS.size), ['small', 'default', 'large'] as const, d.size),
    sidebar: flag(safe(PREF_KEYS.sidebar), d.sidebar),
    songEnglish: flag(safe(PREF_KEYS.songEnglish), d.songEnglish),
  };
}

export function serializePref<K extends keyof Prefs>(key: K, value: Prefs[K]): string {
  return typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
}

export function resolveTheme(appearance: Prefs['appearance'], systemDark: boolean): Theme {
  return appearance === 'auto' ? (systemDark ? 'dark' : 'light') : appearance;
}
