import { useCallback, useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import type { Section } from '../lib/nav';
import { obsidianUrl } from '../lib/request';
import { itemLinks, openKey } from '../lib/viewModel';
import { getPrefs, setPref, usePrefs } from './appearance';
import { openExternal } from './external';
import GrammarArticle from './GrammarArticle';
import ListPane from './ListPane';
import SettingsPanel from './SettingsPanel';
import Sidebar from './Sidebar';
import SongPage from './SongPage';
import Toolbar from './Toolbar';
import { useLibrary } from './useLibrary';
import WordDetail from './WordDetail';

/** The ids the menu bar sends on `menu-action` (electron/menu.ts); each names one window action. */
const WINDOW_ACTIONS = [
  'section:all',
  'section:vocab',
  'section:grammar',
  'section:sentence',
  'section:guide',
  'toggle-sidebar',
  'focus-search',
  'toggle-settings',
  'nav:back',
  'nav:forward',
  'word:jisho',
  'word:obsidian',
] as const;
type WindowAction = (typeof WINDOW_ACTIONS)[number];

function isWindowAction(id: string): id is WindowAction {
  return (WINDOW_ACTIONS as readonly string[]).includes(id);
}

const SECTION_ACTIONS: Record<string, Section> = {
  'section:all': 'all',
  'section:vocab': 'vocab',
  'section:grammar': 'grammar',
  'section:sentence': 'sentence',
  'section:guide': 'guide',
};

/** ⌘1–⌘5 (design §6). */
const SECTION_KEYS: Record<string, WindowAction> = {
  '1': 'section:all',
  '2': 'section:vocab',
  '3': 'section:grammar',
  '4': 'section:sentence',
  '5': 'section:guide',
};

/**
 * A shortcut that is also a menu accelerator could reach both the page's keydown handler and the
 * menu. Electron's menu normally consumes the key, but should both arrive, the second (same action,
 * other source, within this many ms) is dropped: a toggle never cancels itself, Back never goes two
 * steps. A held key still repeats, since its repeats come from one source.
 */
const DOUBLE_FIRE_MS = 500;

/** True when typing a character into `el` would insert text (so `/` must not be taken over). */
function isTextEntry(el: Element | null): boolean {
  return (
    el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || (el instanceof HTMLElement && el.isContentEditable)
  );
}

/** The three-pane window frame: sidebar | toolbar over list and detail. */
export default function AppWindow(): JSX.Element {
  const { sidebar } = usePrefs();
  const lib = useLibrary();
  const { dispatch } = lib;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const settingsButtonRef = useRef<HTMLButtonElement>(null);
  const query = lib.loc.query;

  /** Close Settings and hand focus back to where it was opened from: the Settings button, or the search field when the sidebar is hidden. */
  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    (getPrefs().sidebar ? settingsButtonRef.current : searchRef.current)?.focus();
  }, []);

  const toggleSettings = useCallback(() => {
    if (settingsOpen) closeSettings();
    else setSettingsOpen(true);
  }, [settingsOpen, closeSettings]);

  // Hiding the sidebar closes Settings (its anchor is gone); focus inside the panel moves to the search field.
  const toggleSidebar = useCallback(() => {
    const hiding = getPrefs().sidebar;
    if (hiding) {
      if (document.activeElement?.closest('.settings')) searchRef.current?.focus();
      setSettingsOpen(false);
    }
    setPref('sidebar', !hiding);
  }, []);

  const focusSearch = useCallback(() => {
    searchRef.current?.focus();
    searchRef.current?.select();
  }, []);
  const back = useCallback(() => dispatch({ type: 'back' }), [dispatch]);
  const forward = useCallback(() => dispatch({ type: 'forward' }), [dispatch]);

  // Look up / Open in Obsidian do nothing when the toolbar shows them disabled (no word open, a
  // grammar point open, or no vault path or source file for the note).
  const { detail } = lib;
  const vaultPath = lib.status?.vaultPath ?? null;
  const links = itemLinks(detail.open, detail.word, vaultPath);
  const lookUpOnJisho = (): void => {
    if (links.jisho) openExternal(links.jisho);
  };
  const openInObsidian = (): void => {
    if (links.note) openExternal(links.note);
  };

  const run = (id: WindowAction): void => {
    const section = SECTION_ACTIONS[id];
    if (section) dispatch({ type: 'section', section });
    else if (id === 'toggle-sidebar') toggleSidebar();
    else if (id === 'toggle-settings') toggleSettings();
    else if (id === 'focus-search') focusSearch();
    else if (id === 'nav:back') back();
    else if (id === 'nav:forward') forward();
    else if (id === 'word:jisho') lookUpOnJisho();
    else if (id === 'word:obsidian') openInObsidian();
  };
  const runRef = useRef(run);
  useLayoutEffect(() => {
    runRef.current = run;
  });

  const lastFired = useRef<{ id: WindowAction; source: 'key' | 'menu'; at: number } | null>(null);
  /** Runs a shortcut's or a menu item's action, once per key press (see DOUBLE_FIRE_MS). */
  const fire = useCallback((id: WindowAction, source: 'key' | 'menu') => {
    const now = performance.now();
    const last = lastFired.current;
    if (last && last.id === id && last.source !== source && now - last.at < DOUBLE_FIRE_MS) {
      lastFired.current = null;
      return;
    }
    lastFired.current = { id, source, at: now };
    runRef.current(id);
  }, []);

  // The menu bar (Electron only): each item runs the same function as its shortcut and button.
  useEffect(
    () =>
      window.desktop?.onMenuAction((id) => {
        if (isWindowAction(id)) fire(id, 'menu');
      }),
    [fire],
  );

  // A mousedown outside the panel and the Settings button closes it. React's handlers (on #root)
  // run before this document listener, and nothing is prevented, so the click still does its job.
  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e: MouseEvent): void => {
      const t = e.target;
      if (!(t instanceof Node)) return;
      if ((t instanceof Element && t.closest('.settings')) || settingsButtonRef.current?.contains(t)) return;
      setSettingsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [settingsOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.isComposing || e.keyCode === 229) return;
      if (!e.metaKey || e.altKey || e.shiftKey) return;
      if (e.key === ',' && !e.ctrlKey) {
        e.preventDefault();
        fire('toggle-settings', 'key');
        return;
      }
      if (e.ctrlKey) {
        if (e.code === 'KeyS') {
          e.preventDefault();
          fire('toggle-sidebar', 'key');
        }
        return;
      }
      const section = SECTION_KEYS[e.key];
      if (section) {
        e.preventDefault();
        fire(section, 'key');
      } else if (e.key === '[') {
        e.preventDefault();
        fire('nav:back', 'key');
      } else if (e.key === ']') {
        e.preventDefault();
        fire('nav:forward', 'key');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fire]);

  // ⌘F and / focus the search field; Esc clears it (design §10). Esc belongs to Settings while it is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.isComposing || e.keyCode === 229) return;
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
      if (e.key === 'Escape') {
        if (!plain || e.shiftKey || settingsOpen || e.defaultPrevented || query === '') return;
        e.preventDefault();
        dispatch({ type: 'query', query: '' });
        focusSearch();
      } else if (e.key === 'f' && e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        e.preventDefault();
        fire('focus-search', 'key');
      } else if (e.key === '/' && plain && !isTextEntry(document.activeElement)) {
        e.preventDefault();
        focusSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, fire, focusSearch, query, settingsOpen]);

  const detailKey = detail.open ? openKey(detail.open) : null;
  const detailRef = useRef<HTMLElement>(null);

  // A newly opened item starts at the top of the detail pane.
  useLayoutEffect(() => {
    if (detailRef.current) detailRef.current.scrollTop = 0;
  }, [detailKey]);

  const openNote = useCallback(
    (file: string) => {
      if (vaultPath && file) openExternal(obsidianUrl(vaultPath, file));
    },
    [vaultPath],
  );

  return (
    <div className={sidebar ? 'win' : 'win side-hidden'}>
      <Sidebar lib={lib} settingsOpen={settingsOpen} onSettings={toggleSettings} settingsRef={settingsButtonRef} />
      {/* Right after the sidebar in the DOM, so Tab runs Settings button → panel → toolbar. */}
      {settingsOpen && <SettingsPanel status={lib.status} onClose={closeSettings} />}
      <div className="main">
        <Toolbar
          lib={lib}
          actions={{ toggleSidebar, back, forward, lookUpOnJisho, openInObsidian }}
          canJisho={links.jisho !== null}
          canObsidian={links.note !== null}
        />
        <div className="body">
          <ListPane lib={lib} searchRef={searchRef} />
          <main className="detail" ref={detailRef}>
            {detail.open?.type === 'grammar-point' ? (
              <GrammarArticle key={detailKey} lib={lib} />
            ) : detail.open?.type === 'song' ? (
              <SongPage key={detailKey} lib={lib} />
            ) : (
              <WordDetail key={detailKey} lib={lib} onOpenNote={openNote} />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
