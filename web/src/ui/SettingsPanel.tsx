import { useEffect, useRef, useSyncExternalStore, type JSX, type ReactNode } from 'react';
import { formatDate } from '../lib/content';
import { isStale } from '../lib/dictLabels';
import { resolveTheme, type Prefs } from '../lib/prefs';
import { PALETTE_IDS, PALETTES, type Theme } from '../lib/theme';
import type { ReferenceInfo, Status } from '../types';
import { setPref, usePrefs } from './appearance';
import { openExternal } from './external';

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

/** The acknowledgements the dictionary sources' licences require, word for word, each with its link. */
const CREDITS: { text: string; url: string; site: string }[] = [
  {
    text: "Dictionary details come from the JMdict/EDICT and KANJIDIC dictionary files and the KRADFILE and RADKFILE kanji component files. These files are the property of the Electronic Dictionary Research and Development Group, and are used in conformance with the Group's licence.",
    url: 'https://www.edrdg.org/edrdg/licence.html',
    site: 'edrdg.org licence',
  },
  {
    text: 'Example sentences come from the Tanaka Corpus, maintained by the Tatoeba project, and are used under the Creative Commons Attribution 2.0 France licence.',
    url: 'https://tatoeba.org/',
    site: 'tatoeba.org',
  },
  {
    text: 'The SKIP codes stored with the kanji data were developed by Jack Halpern (Kanji Dictionary Publishing Society) and are used with his permission.',
    url: 'https://www.kanji.org/',
    site: 'kanji.org',
  },
];

/** Where the dictionary data comes from and how old it is (design §8.5). */
function Sources({ reference: r }: { reference: ReferenceInfo | null }): JSX.Element {
  if (!r) {
    return (
      <p>
        Dictionary data is not installed. Build it with <code>npm run dict:build</code>.
      </p>
    );
  }
  return (
    <>
      <p>Dictionary data from {formatDate(r.dataDate)}</p>
      {isStale(r.dataDate, new Date()) && (
        <p>
          More than a month old. Refresh it with <code>npm run dict:build</code>, then rebuild the app.
        </p>
      )}
      {CREDITS.map((c) => (
        <div key={c.url}>
          <p>{c.text}</p>
          <button type="button" className="source-link" onClick={() => openExternal(c.url)}>
            {c.site}
          </button>
        </div>
      ))}
    </>
  );
}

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
export default function SettingsPanel(p: { status: Status | null; onClose: () => void }): JSX.Element {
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

      {/* Nothing until the status has loaded: "not installed" would be a guess before then. */}
      {p.status && (
        <Group id="set-h-sources" label="Sources" className="sources">
          <Sources reference={p.status.reference ?? null} />
        </Group>
      )}
    </div>
  );
}
