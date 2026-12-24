import { useCallback, useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import type { Section } from '../lib/nav';
import { obsidianUrl } from '../lib/request';
import { openKey } from '../lib/viewModel';
import { getPrefs, setPref, usePrefs } from './appearance';
import { openExternal } from './external';
import GrammarArticle from './GrammarArticle';
import ListPane from './ListPane';
import SettingsPanel from './SettingsPanel';
import Sidebar from './Sidebar';
import Toolbar from './Toolbar';
import { useLibrary } from './useLibrary';
import WordDetail from './WordDetail';

/** ⌘1–⌘5 (design §6). */
const SECTION_KEYS: Record<string, Section> = { '1': 'all', '2': 'vocab', '3': 'grammar', '4': 'sentence', '5': 'guide' };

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
        toggleSettings();
        return;
      }
      if (e.ctrlKey) {
        if (e.code === 'KeyS') {
          e.preventDefault();
          toggleSidebar();
        }
        return;
      }
      const section = SECTION_KEYS[e.key];
      if (section) {
        e.preventDefault();
        dispatch({ type: 'section', section });
      } else if (e.key === '[') {
        e.preventDefault();
        dispatch({ type: 'back' });
      } else if (e.key === ']') {
        e.preventDefault();
        dispatch({ type: 'forward' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, toggleSidebar, toggleSettings]);

  // ⌘F and / focus the search field; Esc clears it (design §10). Esc belongs to Settings while it is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.isComposing || e.keyCode === 229) return;
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
      if (e.key === 'Escape') {
        if (!plain || e.shiftKey || settingsOpen || e.defaultPrevented || query === '') return;
        e.preventDefault();
        dispatch({ type: 'query', query: '' });
      } else if (
        (e.key === 'f' && e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey) ||
        (e.key === '/' && plain && !isTextEntry(document.activeElement))
      ) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, query, settingsOpen]);

  const { detail } = lib;
  const detailKey = detail.open ? openKey(detail.open) : null;
  const detailRef = useRef<HTMLElement>(null);
  const vaultPath = lib.status?.vaultPath ?? null;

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
      {settingsOpen && <SettingsPanel onClose={closeSettings} />}
      <div className="main">
        <Toolbar lib={lib} onToggleSidebar={toggleSidebar} />
        <div className="body">
          <ListPane lib={lib} searchRef={searchRef} />
          <main className="detail" ref={detailRef}>
            {detail.open?.type === 'grammar-point' ? (
              <GrammarArticle key={detailKey} lib={lib} />
            ) : (
              <WordDetail key={detailKey} lib={lib} onOpenNote={openNote} />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
