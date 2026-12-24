import type { JSX } from 'react';
import { parseFurigana } from '../lib/furigana';
import { jishoUrl, obsidianUrl } from '../lib/request';
import { sourceFile } from '../lib/viewModel';
import { usePrefs } from './appearance';
import { openExternal } from './external';
import { BackIcon, ExternalIcon, ForwardIcon, JishoIcon, SidebarIcon } from './Icons';
import { sectionLabel } from './Sidebar';
import type { Library } from './useLibrary';

const ICON_SIZE = 17;

/** Toolbar (design §7.1): sidebar toggle, back/forward, title over count line, item actions. */
export default function Toolbar({ lib, onToggleSidebar }: { lib: Library; onToggleSidebar: () => void }): JSX.Element {
  const { sidebar } = usePrefs();
  const { section } = lib.loc;
  const { status } = lib;
  const sub =
    section === 'all'
      ? status
        ? `${status.wordCount.toLocaleString('en-US')} words · ${status.entryCount.toLocaleString('en-US')} entries`
        : ''
      : lib.list.count;
  const sidebarLabel = sidebar ? 'Hide sidebar' : 'Show sidebar';

  // Item actions (design §7.1): only for an open word, grammar note or sentence.
  const open = lib.detail.open;
  const lookup =
    open?.type === 'word'
      ? parseFurigana(open.word.term)
          .map((s) => s.base)
          .join('')
      : '';
  const vaultPath = status?.vaultPath ?? null;
  const file = open?.type === 'word' && lib.detail.word ? sourceFile(lib.detail.word.occurrences) : null;
  const noteUrl = vaultPath && file ? obsidianUrl(vaultPath, file) : null;

  return (
    <header className="toolbar">
      <button type="button" className="tbtn" aria-label={sidebarLabel} title={`${sidebarLabel} (⌃⌘S)`} onClick={onToggleSidebar}>
        <SidebarIcon size={ICON_SIZE} />
      </button>
      <div className="navbtns">
        <button
          type="button"
          className="tbtn"
          aria-label="Back"
          title="Back (⌘[)"
          disabled={!lib.canBack}
          onClick={() => lib.dispatch({ type: 'back' })}
        >
          <BackIcon size={ICON_SIZE} />
        </button>
        <button
          type="button"
          className="tbtn"
          aria-label="Forward"
          title="Forward (⌘])"
          disabled={!lib.canForward}
          onClick={() => lib.dispatch({ type: 'forward' })}
        >
          <ForwardIcon size={ICON_SIZE} />
        </button>
      </div>
      <div className="tb-titles">
        <h1 className="tb-title">{sectionLabel(section)}</h1>
        <span className="tb-sub">{sub}</span>
      </div>
      <span className="spacer" />
      <button
        type="button"
        className="tbtn"
        aria-label="Look up on Jisho"
        title="Look up on Jisho"
        disabled={!lookup}
        onClick={() => openExternal(jishoUrl(lookup))}
      >
        <JishoIcon size={ICON_SIZE} />
      </button>
      <button
        type="button"
        className="tbtn"
        aria-label="Open in Obsidian"
        title="Open in Obsidian"
        disabled={noteUrl === null}
        onClick={() => {
          if (noteUrl) openExternal(noteUrl);
        }}
      >
        <ExternalIcon size={ICON_SIZE} />
      </button>
    </header>
  );
}
