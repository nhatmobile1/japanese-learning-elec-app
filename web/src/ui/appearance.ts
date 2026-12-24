import { useSyncExternalStore } from 'react';
import { cssVars, deriveTokens, PALETTES } from '../lib/theme';
import { PREF_KEYS, readPrefs, resolveTheme, serializePref, type Prefs } from '../lib/prefs';

/** Written on every apply; index.html paints it before any script or stylesheet loads. */
const PAINT_KEY = 'paint.bg';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // private mode etc.
  }
}

function storageSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode etc. — the preference still applies for this session */
  }
}

function systemDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;
}

let prefs: Prefs = readPrefs(storageGet);
let initialised = false;
const listeners = new Set<() => void>();

function apply(p: Prefs): void {
  const theme = resolveTheme(p.appearance, systemDark());
  const tokens = deriveTokens(PALETTES[p.palette][theme], theme);
  const root = document.documentElement;
  for (const [name, value] of Object.entries(cssVars(tokens))) root.style.setProperty(name, value);
  root.dataset.theme = theme;
  root.dataset.headword = p.headword;
  root.dataset.japanese = p.japanese;
  root.dataset.definitions = p.definitions;
  root.dataset.size = p.size;
  root.style.colorScheme = theme;
  // The paint guard's inline colour is only for first paint; ui.css takes over from here.
  root.style.removeProperty('background');
  storageSet(PAINT_KEY, tokens.content);
  window.desktop?.setAppearance(p.appearance === 'auto' ? 'system' : p.appearance);
}

/** Read stored preferences, apply them, and follow system appearance changes. Call once before render. */
export function initAppearance(): void {
  prefs = readPrefs(storageGet);
  apply(prefs);
  if (initialised) return;
  initialised = true;
  if (typeof window.matchMedia === 'function') {
    window.matchMedia(DARK_QUERY).addEventListener('change', () => {
      if (prefs.appearance === 'auto') apply(prefs);
    });
  }
}

export function getPrefs(): Prefs {
  return prefs;
}

/** Persist one preference, apply it to the document, and notify subscribers. */
export function setPref<K extends keyof Prefs>(key: K, value: Prefs[K]): void {
  if (prefs[key] === value) return;
  prefs = { ...prefs, [key]: value };
  storageSet(PREF_KEYS[key], serializePref(key, value));
  apply(prefs);
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, getPrefs);
}
