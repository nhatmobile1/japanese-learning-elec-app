import {
  Fragment,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type JSX,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { allowedSorts, type Level, type Section, type Sort } from '../lib/nav';
import { listRequest } from '../lib/request';
import { openKey, type ListRow } from '../lib/viewModel';
import { usePrefs } from './appearance';
import { ChevronIcon, ClearIcon, SearchIcon } from './Icons';
import { JapaneseRuns } from './Ruby';
import type { Library } from './useLibrary';

const SORT_LABELS: Record<Sort, string> = {
  recent: 'Recently studied',
  reading: 'あいうえお',
  frequency: 'Most seen',
  chapter: 'Chapter',
};

const LEVELS: [Level, string][] = [
  ['all', 'All'],
  ['N5', 'N5'],
  ['N4', 'N4'],
  ['N3', 'N3'],
  ['N2', 'N2'],
  ['lessons', 'Lessons'],
];

/** Fallback section switcher, shown only while the sidebar is hidden. */
const KINDS: [Section, string][] = [
  ['all', 'All'],
  ['vocab', 'Vocab'],
  ['grammar', 'Grammar'],
  ['sentence', 'Sentences'],
];

const LIST_ID = 'results';
const rowId = (index: number): string => 'row-' + index;

/** IME guard shared by every key handler: never act on keys that belong to a composition. */
function composing(e: KeyboardEvent): boolean {
  return e.nativeEvent.isComposing || e.keyCode === 229;
}

function ScopeBar({ lib }: { lib: Library }): JSX.Element | null {
  const { sidebar } = usePrefs();
  const { loc, dispatch } = lib;
  if (loc.section === 'guide') {
    return (
      <div className="scope">
        <div className="seg" role="group" aria-label="Level">
          {LEVELS.map(([level, label]) => (
            <button
              key={level}
              type="button"
              aria-pressed={loc.level === level}
              onClick={() => dispatch({ type: 'level', level })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    );
  }
  if (sidebar) return null;
  return (
    <div className="scope">
      <div className="seg" role="group" aria-label="Section">
        {KINDS.map(([section, label]) => (
          <button
            key={section}
            type="button"
            aria-pressed={loc.section === section}
            onClick={() => dispatch({ type: 'section', section })}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Left side of the list header: the sort or category pop-up, or a plain label. */
function ListTitle({ lib }: { lib: Library }): JSX.Element {
  const { loc, dispatch } = lib;
  if (loc.section === 'guide') {
    return (
      <span className="list-pop">
        <select
          aria-label="Category"
          value={loc.category ?? ''}
          onChange={(e) => dispatch({ type: 'category', category: e.target.value === '' ? null : e.target.value })}
        >
          <option value="">All categories</option>
          {lib.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <ChevronIcon size={9} />
      </span>
    );
  }
  if (loc.section === 'songs') return <span className="list-title">All songs</span>;
  if (loc.query.trim() !== '') return <span className="list-title">Best match</span>;
  const sorts = allowedSorts(loc.section);
  if (sorts.length === 0) return <span className="list-title">Newest first</span>;
  return (
    <span className="list-pop">
      <select
        aria-label="Sort"
        lang={loc.sort === 'reading' ? 'ja' : undefined}
        value={loc.sort}
        onChange={(e) => dispatch({ type: 'sort', sort: e.target.value as Sort })}
      >
        {sorts.map((s) => (
          <option key={s} value={s} lang={s === 'reading' ? 'ja' : undefined}>
            {SORT_LABELS[s]}
          </option>
        ))}
      </select>
      <ChevronIcon size={9} />
    </span>
  );
}

interface RowProps {
  row: ListRow;
  index: number;
  selected: boolean;
  guide: boolean;
  onPick: (index: number) => void;
}

const Row = memo(function Row({ row, index, selected, guide, onPick }: RowProps): JSX.Element {
  // Note pages' descriptions and songs' artists can mix Japanese into the line.
  const mixedGloss = row.noteTag !== null || row.open.type === 'song';
  return (
    <li id={rowId(index)} role="option" aria-selected={selected} className="row" onClick={() => onPick(index)}>
      <div className="l1">
        <span className="term" lang="ja">
          {row.term}
        </span>
        {row.reading !== null && !row.long && (
          <span className="reading" lang="ja">
            {row.reading}
          </span>
        )}
      </div>
      <div className={guide ? 'gdesc' : 'gloss'}>{mixedGloss ? <JapaneseRuns text={row.gloss} /> : row.gloss}</div>
      <div className="meta">
        {row.tag !== null && <span className="tag">{row.tag}</span>}
        {row.level !== null && <span className={'tag ' + row.level.toLowerCase()}>{row.level}</span>}
        {row.lesson && <span className="tag lesson">Lesson</span>}
        {row.noteTag !== null && <span className="tag lesson">{row.noteTag}</span>}
        {row.meta !== null &&
          (row.noteTag !== null ? (
            <span className="page">
              <JapaneseRuns text={row.meta} />
            </span>
          ) : (
            <span>{row.meta}</span>
          ))}
      </div>
    </li>
  );
});

/** The middle column (design §7.2): search field, scope bar, list header and the grouped rows. */
export default function ListPane({
  lib,
  searchRef,
}: {
  lib: Library;
  searchRef: RefObject<HTMLInputElement | null>;
}): JSX.Element {
  const { loc, list, dispatch } = lib;
  const { rows, hasMore, loadMore } = list;
  const guide = loc.section === 'guide';
  const query = loc.query.trim();
  const listRef = useRef<HTMLUListElement>(null);
  const sentinelRef = useRef<HTMLLIElement>(null);

  // ---- Selection ----
  // Rows that share an open item (a few sentences share a normalised term) are told apart by the
  // index the user last moved to or clicked; otherwise the first row with the open item is selected.
  const [cursor, setCursor] = useState(-1);
  const keys = useMemo(() => rows.map((r) => openKey(r.open)), [rows]);
  const openK = loc.open ? openKey(loc.open) : null;
  const selected = openK === null ? -1 : keys[cursor] === openK ? cursor : keys.indexOf(openK);

  const rowsRef = useRef(rows);
  useLayoutEffect(() => {
    rowsRef.current = rows;
  }, [rows]);

  const onPick = useCallback(
    (index: number) => {
      const row = rowsRef.current[index];
      if (!row) return;
      setCursor(index);
      dispatch({ type: 'select', open: row.open });
      listRef.current?.focus({ preventScroll: true });
    },
    [dispatch],
  );

  const move = (delta: 1 | -1): void => {
    if (rows.length === 0) return;
    // With no row selected (the open item is not among the loaded rows) either arrow starts at the top.
    const next = selected < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, selected + delta));
    if (next === selected) return;
    setCursor(next);
    dispatch({ type: 'move', open: rows[next].open });
    document.getElementById(rowId(next))?.scrollIntoView({ block: 'nearest' });
  };

  const onArrowKey = (e: KeyboardEvent<HTMLElement>): void => {
    if (composing(e)) return;
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    move(e.key === 'ArrowDown' ? 1 : -1);
  };

  // ---- Scroll back to the top when a new list arrives ----
  const reqKey = JSON.stringify(listRequest(loc));
  const pendingTop = useRef(false);
  useLayoutEffect(() => {
    pendingTop.current = true;
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [reqKey]);
  useLayoutEffect(() => {
    if (!pendingTop.current || list.loading) return;
    pendingTop.current = false;
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [rows, list.loading]);

  // ---- Paging: load the next page when the end of the list comes near ----
  const rowCount = rows.length;
  useEffect(() => {
    const root = listRef.current;
    const target = sentinelRef.current;
    if (!hasMore || !root || !target) return;
    // Re-created whenever rows are added, so a sentinel still in view after a page asks again.
    const io = new IntersectionObserver((entries) => {
      if (entries.some((en) => en.isIntersecting)) loadMore();
    }, { root, rootMargin: '0px 0px 600px 0px' });
    io.observe(target);
    return () => io.disconnect();
  }, [hasMore, loadMore, rowCount]);

  // ---- Window activity: the selection turns grey while the window is inactive ----
  useEffect(() => {
    const root = document.documentElement;
    const set = (inactive: boolean) => () => root.classList.toggle('win-inactive', inactive);
    const onBlur = set(true);
    const onFocus = set(false);
    root.classList.toggle('win-inactive', !document.hasFocus());
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
      root.classList.remove('win-inactive');
    };
  }, []);

  const grouped = list.groups.some((g) => g.title !== null);
  let index = 0;

  return (
    <section className="listpane">
      <div className="list-search">
        <div className="search">
          <SearchIcon size={13} />
          <input
            ref={searchRef}
            type="text"
            aria-label="Search"
            aria-controls={LIST_ID}
            spellCheck={false}
            autoComplete="off"
            autoFocus
            placeholder={guide ? 'Search grammar' : loc.section === 'songs' ? 'Search songs' : 'Search 日本語, かな, or English'}
            value={loc.query}
            onChange={(e) => dispatch({ type: 'query', query: e.target.value })}
            onKeyDown={onArrowKey}
          />
          {loc.query !== '' && (
            <button
              type="button"
              className="clear"
              aria-label="Clear search"
              tabIndex={-1}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                dispatch({ type: 'query', query: '' });
                searchRef.current?.focus();
              }}
            >
              <ClearIcon size={8} />
            </button>
          )}
        </div>
      </div>
      <ScopeBar lib={lib} />
      <div className="list-h">
        <ListTitle lib={lib} />
        <span className="list-count">{list.count}</span>
      </div>
      <ul
        ref={listRef}
        id={LIST_ID}
        className={grouped ? 'list grouped' : 'list'}
        role="listbox"
        tabIndex={0}
        aria-label="Results"
        aria-activedescendant={selected >= 0 ? rowId(selected) : undefined}
        onKeyDown={onArrowKey}
      >
        {list.groups.map((g, gi) => (
          <Fragment key={gi + ':' + (g.title ?? '')}>
            {g.title !== null && (
              <li role="presentation" className="grp-h">
                {g.title}
              </li>
            )}
            {g.rows.map((row) => {
              const i = index++;
              return <Row key={row.key} row={row} index={i} selected={i === selected} guide={guide} onPick={onPick} />;
            })}
          </Fragment>
        ))}
        {rows.length === 0 && !list.loading && (
          <li role="presentation" className="empty-list">
            {list.error ??
              (query !== '' ? (
                <>
                  No matches for “<span lang="ja">{query}</span>”
                </>
              ) : (
                'Nothing here yet'
              ))}
          </li>
        )}
        {rows.length > 0 && list.error !== null && (
          <li role="presentation" className="empty-list">
            {list.error}
          </li>
        )}
        {hasMore && <li ref={sentinelRef} role="presentation" aria-hidden="true" className="sentinel" />}
      </ul>
    </section>
  );
}
