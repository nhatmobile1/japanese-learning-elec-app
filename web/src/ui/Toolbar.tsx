import type { JSX } from 'react';
import { usePrefs } from './appearance';
import { BackIcon, ExternalIcon, ForwardIcon, JishoIcon, SidebarIcon } from './Icons';
import { sectionLabel } from './Sidebar';
import type { Library } from './useLibrary';

/** The window actions the toolbar's buttons run: the same functions the shortcuts and the menu bar call. */
export interface ToolbarActions {
  toggleSidebar: () => void;
  back: () => void;
  forward: () => void;
  lookUpOnJisho: () => void;
  openInObsidian: () => void;
}

const ICON_SIZE = 17;

/** Toolbar (design §7.1): sidebar toggle, back/forward, title over count line, item actions. */
export default function Toolbar({
  lib,
  actions,
  canJisho,
  canObsidian,
}: {
  lib: Library;
  actions: ToolbarActions;
  canJisho: boolean;
  canObsidian: boolean;
}): JSX.Element {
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

  return (
    <header className="toolbar">
      <button type="button" className="tbtn" aria-label={sidebarLabel} title={`${sidebarLabel} (⌃⌘S)`} onClick={actions.toggleSidebar}>
        <SidebarIcon size={ICON_SIZE} />
      </button>
      <div className="navbtns">
        <button
          type="button"
          className="tbtn"
          aria-label="Back"
          title="Back (⌘[)"
          disabled={!lib.canBack}
          onClick={actions.back}
        >
          <BackIcon size={ICON_SIZE} />
        </button>
        <button
          type="button"
          className="tbtn"
          aria-label="Forward"
          title="Forward (⌘])"
          disabled={!lib.canForward}
          onClick={actions.forward}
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
        title="Look up on Jisho (⇧⌘J)"
        disabled={!canJisho}
        onClick={actions.lookUpOnJisho}
      >
        <JishoIcon size={ICON_SIZE} />
      </button>
      <button
        type="button"
        className="tbtn"
        aria-label="Open in Obsidian"
        title="Open in Obsidian (⇧⌘O)"
        disabled={!canObsidian}
        onClick={actions.openInObsidian}
      >
        <ExternalIcon size={ICON_SIZE} />
      </button>
    </header>
  );
}
