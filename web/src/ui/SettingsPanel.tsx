import { useEffect, useRef, useSyncExternalStore, type JSX, type ReactNode } from 'react';
import { resolveTheme, type Prefs } from '../lib/prefs';
import { PALETTE_IDS, PALETTES, type Theme } from '../lib/theme';
import { setPref, usePrefs } from './appearance';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function subscribeSystemDark(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {};
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

const systemDark = (): boolean => typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches;

/** The resolved theme, re-rendering when the system appearance changes under Auto. */
function useTheme(appearance: Prefs['appearance']): Theme {
  return resolveTheme(appearance, useSyncExternalStore(subscribeSystemDark, systemDark));
}

/** The CSS font stack (from ui.css) each font choice selects. */
const FACE: Record<Prefs['headword'] | Prefs['japanese'], string> = {
  kyokasho: 'var(--f-kyokasho)',
  mincho: 'var(--f-mincho)',
  gothic: 'var(--f-gothic)',
  klee: 'var(--f-klee)',
  maru: 'var(--f-maru)',
};

const HEADWORD: [Prefs['headword'], string][] = [
  ['kyokasho', 'Textbook'],
  ['mincho', 'Mincho'],
  ['gothic', 'Gothic'],
  ['klee', 'Klee'],
];
const JAPANESE: [Prefs['japanese'], string][] = [
  ['gothic', 'Gothic'],
  ['maru', 'Rounded'],
  ['kyokasho', 'Textbook'],
  ['mincho', 'Mincho'],
];
const APPEARANCE: [Prefs['appearance'], string][] = [
  ['auto', 'Auto'],
  ['light', 'Light'],
  ['dark', 'Dark'],
];
const DEFINITIONS: [Prefs['definitions'], string][] = [
  ['serif', 'Serif'],
  ['sans', 'Sans'],
];
const SIZE: [Prefs['size'], string][] = [
  ['small', 'Small'],
  ['default', 'Default'],
  ['large', 'Large'],
];

function Group({ id, label, className, children }: { id: string; label: string; className: string; children: ReactNode }): JSX.Element {
  return (
    <div className="set" role="group" aria-labelledby={id}>
      <div className="set-h" id={id}>
        {label}
      </div>
      <div className={className}>{children}</div>
    </div>
  );
}

function Segmented<K extends 'appearance' | 'definitions' | 'size'>({
  pref,
  value,
  options,
}: {
  pref: K;
  value: Prefs[K];
  options: [Prefs[K], string][];
}): JSX.Element {
  return (
    <>
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={value === v} onClick={() => setPref(pref, v)}>
          {text}
        </button>
      ))}
    </>
  );
}

function FontPick<K extends 'headword' | 'japanese'>({
  pref,
  value,
  options,
  sample,
}: {
  pref: K;
  value: Prefs[K];
  options: [Prefs[K], string][];
  sample: string;
}): JSX.Element {
  return (
    <>
      {options.map(([v, text]) => (
        <button key={v} type="button" className="fp" aria-pressed={value === v} onClick={() => setPref(pref, v)}>
          {/* Drawn in the face this button selects, not the current one. */}
          <span className="fp-sample" lang="ja" style={{ fontFamily: FACE[v] }}>
            {sample}
          </span>
          <span className="fp-name">{text}</span>
        </button>
      ))}
    </>
  );
}

/** The non-modal Settings popover (design §7.5): every choice applies at once through setPref. */
export default function SettingsPanel(p: { onClose: () => void }): JSX.Element {
  const prefs = usePrefs();
  const theme = useTheme(prefs.appearance);
  const ref = useRef<HTMLDivElement>(null);
  const { onClose } = p;

  // Focus starts on the pressed button of the first group.
  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
  }, []);

  // Esc closes the panel wherever focus is, and does nothing else while it is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key !== 'Escape' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="settings" role="dialog" aria-label="Settings" ref={ref}>
      <h2 className="settings-title">Settings</h2>

      <Group id="set-h-theme" label="Theme" className="pals">
        {PALETTE_IDS.map((id) => {
          const c = PALETTES[id][theme];
          return (
            <button key={id} type="button" className="pal" aria-pressed={prefs.palette === id} onClick={() => setPref('palette', id)}>
              {/* The one place colours come from the palette itself: each swatch previews its own theme. */}
              <span className="sw" aria-hidden="true" style={{ background: c.content }}>
                <i style={{ background: c.accent }} />
                <i style={{ background: c.ink }} />
                <i style={{ background: c.accent2 }} />
              </span>
              <span className="nm" lang="ja">
                {PALETTES[id].label}
              </span>
            </button>
          );
        })}
      </Group>

      <Group id="set-h-appearance" label="Appearance" className="seg">
        <Segmented pref="appearance" value={prefs.appearance} options={APPEARANCE} />
      </Group>

      <Group id="set-h-headword" label="Headword font" className="fontpick">
        <FontPick pref="headword" value={prefs.headword} options={HEADWORD} sample="永" />
      </Group>

      <Group id="set-h-japanese" label="Japanese text font" className="fontpick">
        <FontPick pref="japanese" value={prefs.japanese} options={JAPANESE} sample="あ" />
      </Group>

      <Group id="set-h-definitions" label="English definitions" className="seg">
        <Segmented pref="definitions" value={prefs.definitions} options={DEFINITIONS} />
      </Group>

      <Group id="set-h-size" label="Text size" className="seg">
        <Segmented pref="size" value={prefs.size} options={SIZE} />
      </Group>
    </div>
  );
}
