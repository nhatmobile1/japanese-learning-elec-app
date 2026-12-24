import { useCallback, useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import type { Section } from '../lib/nav';
import { obsidianUrl } from '../lib/request';
import { openKey } from '../lib/viewModel';
import { getPrefs, setPref, usePrefs } from './appearance';
import { openExternal } from './external';
import ListPane from './ListPane';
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
  const query = lib.loc.query;

  const toggleSidebar = useCallback(() => setPref('sidebar', !getPrefs().sidebar), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.isComposing || e.keyCode === 229) return;
      if (!e.metaKey || e.altKey || e.shiftKey) return;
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
  }, [dispatch, toggleSidebar]);

  // ⌘F and / focus the search field; Esc clears it (design §10). Esc belongs to Settings while it is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.isComposing || e.keyCode === 229) return;
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey;
      if (e.key === 'Escape') {
        if (!plain || e.shiftKey || settingsOpen || query === '') return;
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
  const detailLoaded = detail.word !== null || detail.point !== null;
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
      <Sidebar lib={lib} settingsOpen={settingsOpen} onSettings={() => setSettingsOpen((o) => !o)} />
      <div className="main">
        <Toolbar lib={lib} onToggleSidebar={toggleSidebar} />
        <div className="body">
          <ListPane lib={lib} searchRef={searchRef} />
          <main className="detail" ref={detailRef}>
            {detail.open?.type === 'word' ? (
              <WordDetail key={detailKey} lib={lib} onOpenNote={openNote} />
            ) : (
              /* Temporary placeholder for grammar-guide articles (Task 13) and for nothing open. */
              <div className="tmp-detail">
                <p lang="ja">{detailKey ?? 'Nothing open'}</p>
                <p>
                  {detail.error ?? (detail.loading ? 'Loading…' : detailLoaded ? 'Detail loaded' : 'No detail data')}
                </p>
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
