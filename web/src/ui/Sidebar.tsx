import type { JSX, RefObject } from 'react';
import type { Section } from '../lib/nav';
import type { Status } from '../types';
import { AllIcon, BookIcon, GearIcon, GrammarIcon, GuideIcon, ReviewIcon, SentenceIcon, SongIcon, VocabIcon } from './Icons';
import type { Library } from './useLibrary';

const ICON_SIZE = 15;

interface Item {
  section: Section;
  label: string;
  Icon: (p: { size?: number }) => JSX.Element;
  count: number | null;
}

const LIBRARY: { section: Section; label: string; Icon: Item['Icon']; count: (s: Status) => number }[] = [
  { section: 'all', label: 'All', Icon: AllIcon, count: (s) => s.wordCount },
  { section: 'vocab', label: 'Vocabulary', Icon: VocabIcon, count: (s) => s.counts.vocab },
  { section: 'grammar', label: 'Grammar notes', Icon: GrammarIcon, count: (s) => s.counts.grammar },
  { section: 'sentence', label: 'Sentences', Icon: SentenceIcon, count: (s) => s.counts.sentence },
];

const GUIDE_LABEL = 'Grammar guide';
const REVIEW_LABEL = 'Dictionary review';
const SONGS_LABEL = 'Songs';

/** The sidebar label for a section (also the toolbar title). */
export function sectionLabel(section: Section): string {
  if (section === 'guide') return GUIDE_LABEL;
  if (section === 'review') return REVIEW_LABEL;
  if (section === 'songs') return SONGS_LABEL;
  if (section.startsWith('tb:')) return section.slice(3);
  return LIBRARY.find((i) => i.section === section)?.label ?? '';
}

function Group({ id, title, items, lib }: { id: string; title: string; items: Item[]; lib: Library }): JSX.Element {
  return (
    <div role="group" aria-labelledby={id}>
      <div className="side-h" id={id}>
        {title}
      </div>
      {items.map(({ section, label, Icon, count }) => (
        <button
          key={section}
          type="button"
          className="side-item"
          aria-current={lib.loc.section === section ? 'page' : undefined}
          onClick={() => lib.dispatch({ type: 'section', section })}
        >
          <Icon size={ICON_SIZE} />
          <span className="side-label">{label}</span>
          {count !== null && <span className="n">{count.toLocaleString('en-US')}</span>}
        </button>
      ))}
    </div>
  );
}

/** Library, Textbooks and Reference groups (design §6), with Settings at the foot. */
export default function Sidebar({
  lib,
  settingsOpen,
  onSettings,
  settingsRef,
}: {
  lib: Library;
  settingsOpen: boolean;
  onSettings: () => void;
  /** The Settings button, for focus return and the panel's outside-click test. */
  settingsRef?: RefObject<HTMLButtonElement | null>;
}): JSX.Element {
  const { status } = lib;
  const library: Item[] = LIBRARY.map(({ count, ...i }) => ({ ...i, count: status ? count(status) : null }));
  // Only while there is a song, or while it is the open section.
  if ((lib.songCount ?? 0) > 0 || lib.loc.section === 'songs') {
    library.push({ section: 'songs', label: SONGS_LABEL, Icon: SongIcon, count: lib.songCount });
  }
  const textbooks: Item[] = (status?.textbooks ?? []).map((t) => ({
    section: `tb:${t.name}`,
    label: t.name,
    Icon: BookIcon,
    count: t.count,
  }));
  const reference: Item[] = [{ section: 'guide', label: GUIDE_LABEL, Icon: GuideIcon, count: lib.guideCount }];
  // Only while words wait, or while it is the open section, so it stays put as the last word is settled.
  if ((lib.reviewCount ?? 0) > 0 || lib.loc.section === 'review') {
    reference.push({ section: 'review', label: REVIEW_LABEL, Icon: ReviewIcon, count: lib.reviewCount });
  }

  return (
    <nav className="sidebar" aria-label="Library">
      {/* Window-drag band under the traffic lights; stays put while the sidebar scrolls. */}
      <div className="side-drag" aria-hidden="true" />
      <Group id="side-h-library" title="Library" items={library} lib={lib} />
      {textbooks.length > 0 && <Group id="side-h-textbooks" title="Textbooks" items={textbooks} lib={lib} />}
      <Group id="side-h-reference" title="Reference" items={reference} lib={lib} />
      <div className="side-foot">
        <button type="button" className="side-item" aria-expanded={settingsOpen} onClick={onSettings} ref={settingsRef}>
          <GearIcon size={ICON_SIZE} />
          <span className="side-label">Settings</span>
        </button>
      </div>
    </nav>
  );
}
