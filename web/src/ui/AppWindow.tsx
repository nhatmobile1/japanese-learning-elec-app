import { useCallback, useEffect, useState, type JSX } from 'react';
import type { Section } from '../lib/nav';
import { openKey } from '../lib/viewModel';
import { getPrefs, setPref, usePrefs } from './appearance';
import Sidebar from './Sidebar';
import Toolbar from './Toolbar';
import { useLibrary } from './useLibrary';

/** ⌘1–⌘5 (design §6). */
const SECTION_KEYS: Record<string, Section> = { '1': 'all', '2': 'vocab', '3': 'grammar', '4': 'sentence', '5': 'guide' };

/** The three-pane window frame: sidebar | toolbar over list and detail. */
export default function AppWindow(): JSX.Element {
  const { sidebar } = usePrefs();
  const lib = useLibrary();
  const { dispatch } = lib;
  const [settingsOpen, setSettingsOpen] = useState(false);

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

  const { detail } = lib;
  const detailLoaded = detail.word !== null || detail.point !== null;

  return (
    <div className={sidebar ? 'win' : 'win side-hidden'}>
      <Sidebar lib={lib} settingsOpen={settingsOpen} onSettings={() => setSettingsOpen((o) => !o)} />
      <div className="main">
        <Toolbar lib={lib} onToggleSidebar={toggleSidebar} />
        <div className="body">
          {/* Temporary list pane; replaced by the real list in the next task. */}
          <section className="listpane" aria-label="Results">
            <ul className="tmp-list">
              {lib.list.rows.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    aria-current={detail.open && openKey(detail.open) === openKey(r.open) ? 'true' : undefined}
                    onClick={() => dispatch({ type: 'select', open: r.open })}
                  >
                    <span lang="ja">{r.term}</span>
                  </button>
                </li>
              ))}
              {lib.list.hasMore && (
                <li>
                  <button type="button" onClick={lib.list.loadMore}>
                    Load more
                  </button>
                </li>
              )}
            </ul>
            {lib.list.error && <p className="tmp-note">{lib.list.error}</p>}
          </section>
          {/* Temporary detail pane; replaced by the real detail views in later tasks. */}
          <main className="detail">
            <div className="tmp-detail">
              <p lang="ja">{detail.open ? openKey(detail.open) : 'Nothing open'}</p>
              <p>
                {detail.error ?? (detail.loading ? 'Loading…' : detailLoaded ? 'Detail loaded' : 'No detail data')}
              </p>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
