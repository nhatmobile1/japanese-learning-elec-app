import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  browseSentences,
  browseWords,
  grammarPointApi,
  grammarPointsApi,
  reviewApi,
  saveChoiceApi,
  searchApi,
  songApi,
  songsApi,
  statusApi,
  wordApi,
} from '../api';
import { createLatest, STALE } from '../lib/latest';
import { appendPage } from '../lib/pages';
import { canBack, canForward, current, initialNav, navReducer, type Location, type NavAction } from '../lib/nav';
import { filterPoints, listRequest, type ListRequest } from '../lib/request';
import { filterSongs, songsCount } from '../lib/songs';
import {
  defaultOpen,
  grammarRow,
  groupByChapter,
  groupByMonth,
  groupSearch,
  openKey,
  songRow,
  wordRow,
  type ListGroup,
  type ListRow,
  type OpenItem,
} from '../lib/viewModel';
import type {
  Entry,
  GrammarDetailResponse,
  GrammarPointSummary,
  SearchResultWord,
  SongResponse,
  SongSummary,
  Status,
  WordResponse,
} from '../types';

export interface Library {
  loc: Location;
  dispatch: (a: NavAction) => void;
  canBack: boolean;
  canForward: boolean;
  status: Status | null;
  /** Total number of grammar points (Grammar guide), null until loaded. */
  guideCount: number | null;
  /** Total number of songs, null until loaded. */
  songCount: number | null;
  /** Number of words waiting for a dictionary choice, null until loaded. */
  reviewCount: number | null;
  /** Saves which dictionary entry a word is (null: none of them); rejects when it could not be saved. */
  saveChoice: (normTerm: string, entry: number | null) => Promise<void>;
  list: {
    groups: ListGroup[];
    rows: ListRow[];
    count: string;
    loading: boolean;
    error: string | null;
    hasMore: boolean;
    loadMore: () => void;
  };
  categories: string[];
  detail: {
    open: OpenItem | null;
    word: WordResponse | null;
    point: GrammarDetailResponse | null;
    song: SongResponse | null;
    loading: boolean;
    error: string | null;
  };
}

const LOAD_ERROR = 'Couldn’t load — is the server running?';
const SEARCH_DEBOUNCE_MS = 100;
const PAGE_SIZE = 100;

const num = (n: number): string => n.toLocaleString('en-US');

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

/**
 * Server data for one list request; `key` is the request's JSON, `gen` identifies the
 * first-page fetch it grew from (new on every page-0 load, refetches included).
 */
interface ListData {
  key: string;
  gen: number;
  words: SearchResultWord[];
  sentences: Entry[];
  total: number;
  page: number;
  error: string | null;
}

function emptyData(key: string, gen: number, error: string | null = null): ListData {
  return { key, gen, words: [], sentences: [], total: 0, page: 0, error };
}

function oneGroup(rows: ListRow[]): ListGroup[] {
  return rows.length ? [{ title: null, rows }] : [];
}

function buildGroups(
  req: ListRequest,
  data: ListData | null,
  points: GrammarPointSummary[] | null,
  songs: SongSummary[] | null,
): ListGroup[] {
  switch (req.type) {
    case 'guide':
      return points ? oneGroup(filterPoints(points, req).map(grammarRow)) : [];
    case 'songs':
      return songs ? oneGroup(filterSongs(songs, req.q).map(songRow)) : [];
    case 'search':
      if (!data) return [];
      return req.kind === 'all' && req.textbook === null ? groupSearch(data.words) : oneGroup(data.words.map(wordRow));
    case 'words':
      if (!data) return [];
      return req.sort === 'chapter' ? groupByChapter(data.words, req.textbook) : oneGroup(data.words.map(wordRow));
    case 'review':
      return data ? oneGroup(data.words.map(wordRow)) : [];
    case 'sentences':
      return data ? groupByMonth(data.sentences) : [];
  }
}

/** True when `key` is an earlier search in the same scope as `req`, i.e. only the typed query differs. */
function sameSearchScope(key: string, req: ListRequest): boolean {
  const prev = JSON.parse(key) as ListRequest;
  return prev.type === 'search' && req.type === 'search' && prev.kind === req.kind && prev.textbook === req.textbook;
}

function flatten(groups: ListGroup[]): ListRow[] {
  return groups.flatMap((g) => g.rows);
}

function buildCount(
  req: ListRequest,
  data: ListData | null,
  points: GrammarPointSummary[] | null,
  songs: SongSummary[] | null,
  shown: number,
): string {
  switch (req.type) {
    case 'guide':
      return points ? `${num(shown)} of ${num(points.length)}` : '';
    case 'songs':
      return songs ? songsCount(songs.length, shown, req.q !== '') : '';
    case 'search':
      return data ? `${num(data.words.length)} found` : '';
    case 'words':
      return data ? `${num(data.total)} words` : '';
    case 'review':
      return data ? (data.total === 1 ? '1 word' : `${num(data.total)} words`) : '';
    case 'sentences':
      return data ? `${num(data.total)} sentences` : '';
  }
}

/** Fetch one page of a paged request (`words`, `review` or `sentences`). */
async function fetchPage(req: ListRequest, page: number, signal: AbortSignal): Promise<Partial<ListData>> {
  if (req.type === 'words') {
    const r = await browseWords(req.kind, req.sort, page, signal, req.textbook);
    return { words: r.results, total: r.total };
  }
  if (req.type === 'review') {
    const r = await reviewApi(page, signal);
    return { words: r.results, total: r.total };
  }
  const r = await browseSentences(page, signal);
  return { sentences: r.results, total: r.total };
}

/** Detail fetch target derived from the open item; null when there is nothing to fetch. */
function detailTarget(open: OpenItem | null): { word: string } | { slug: string } | { song: string } | null {
  if (!open) return null;
  if (open.type === 'grammar-point') return { slug: open.slug };
  if (open.type === 'song') return { song: open.slug };
  return open.word.normTerm === null ? null : { word: open.word.normTerm };
}

interface DetailData {
  key: string;
  word: WordResponse | null;
  point: GrammarDetailResponse | null;
  song: SongResponse | null;
  error: string | null;
}

/** Navigation state, the list for the current location, and detail data for the open item. */
export function useLibrary(): Library {
  const [nav, dispatch] = useReducer(navReducer, initialNav);
  const loc = current(nav);

  // ---- Status: fetched once on mount ----
  const [status, setStatus] = useState<Status | null>(null);
  const [points, setPoints] = useState<GrammarPointSummary[] | null>(null);
  const [pointsError, setPointsError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    statusApi(ctrl.signal).then(
      (s) => {
        if (!ctrl.signal.aborted) setStatus(s);
      },
      () => {
        /* the sidebar simply shows no counts */
      },
    );
    return () => ctrl.abort();
  }, []);

  // ---- Grammar points: on mount (the sidebar shows their number) and each time the guide is entered, ----
  // so a note added or renamed in the vault appears. The previous list stays until the new one arrives.
  const inGuide = loc.section === 'guide';
  const [latestPoints] = useState(createLatest);
  const loadPoints = useCallback(() => {
    latestPoints(grammarPointsApi()).then(
      (p) => {
        if (p === STALE) return;
        setPoints(p);
        setPointsError(null);
      },
      () => setPointsError(LOAD_ERROR),
    );
  }, [latestPoints]);
  useEffect(loadPoints, [loadPoints]);
  useEffect(() => {
    if (inGuide) loadPoints();
  }, [inGuide, loadPoints]);

  // ---- Words waiting for a dictionary choice: their number is fetched on mount, each time the review ----
  // section is entered, after each saved choice, and when the window gains focus (closing it only hides it).
  const inReview = loc.section === 'review';
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  const [latestReview] = useState(createLatest);
  const loadReviewCount = useCallback(() => {
    latestReview(reviewApi(0)).then(
      (r) => {
        if (r !== STALE) setReviewCount(r.total);
      },
      () => {
        /* the sidebar keeps the number it has */
      },
    );
  }, [latestReview]);
  useEffect(() => {
    loadReviewCount();
    window.addEventListener('focus', loadReviewCount);
    return () => window.removeEventListener('focus', loadReviewCount);
  }, [loadReviewCount]);
  useEffect(() => {
    if (inReview) loadReviewCount();
  }, [inReview, loadReviewCount]);

  // ---- Songs: loaded like the grammar points, on mount and each time the section is entered, and when
  // the window gains focus: with no songs the sidebar has no Songs item to enter the section by. ----
  const inSongs = loc.section === 'songs';
  const [songs, setSongs] = useState<SongSummary[] | null>(null);
  const [songsError, setSongsError] = useState<string | null>(null);
  const [latestSongs] = useState(createLatest);
  const loadSongs = useCallback(() => {
    latestSongs(songsApi()).then(
      (s) => {
        if (s === STALE) return;
        setSongs(s);
        setSongsError(null);
      },
      () => setSongsError(LOAD_ERROR),
    );
  }, [latestSongs]);
  useEffect(() => {
    loadSongs();
    window.addEventListener('focus', loadSongs);
    return () => window.removeEventListener('focus', loadSongs);
  }, [loadSongs]);
  useEffect(() => {
    if (inSongs) loadSongs();
  }, [inSongs, loadSongs]);

  const categories = useMemo(
    () => (points ? [...new Set(points.flatMap((p) => p.categories))].sort((a, b) => a.localeCompare(b)) : []),
    [points],
  );

  // ---- List ----
  const reqKey = JSON.stringify(listRequest(loc));
  const req = useMemo(() => JSON.parse(reqKey) as ListRequest, [reqKey]);
  const [data, setData] = useState<ListData | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const moreCtrl = useRef<AbortController | null>(null);
  const listGen = useRef(0);
  const [choicesSaved, setChoicesSaved] = useState(0);
  /** Changes when the list must be fetched again for the same request: a saved choice shortens the review list. */
  const refetch = req.type === 'review' ? choicesSaved : 0;

  /** Abort a next-page load in flight; its page can no longer be appended anywhere. */
  const cancelMore = useCallback(() => {
    moreCtrl.current?.abort();
    moreCtrl.current = null;
    setLoadingMore(false);
  }, []);

  // Server-backed requests: search (debounced), words, review and sentences (first page).
  useEffect(() => {
    if (req.type === 'guide' || req.type === 'songs') return;
    const ctrl = new AbortController();
    const run = async (): Promise<void> => {
      try {
        let next: ListData;
        if (req.type === 'search') {
          const words = await searchApi(req.q, req.kind, ctrl.signal, req.textbook);
          next = { ...emptyData(reqKey, ++listGen.current), words, total: words.length };
        } else {
          const first = await fetchPage(req, 0, ctrl.signal);
          next = { ...emptyData(reqKey, ++listGen.current), ...first };
        }
        if (ctrl.signal.aborted) return;
        // A fresh page 0 replaces the list: a next-page load begun on the old list is void.
        cancelMore();
        setData(next);
        // Only the request still current when its first page arrives may auto-open; the
        // reducer ignores it when an item is already open (e.g. after Back).
        dispatch({ type: 'auto', open: defaultOpen(buildGroups(req, next, null, null)) });
      } catch (err) {
        if (ctrl.signal.aborted || isAbort(err)) return;
        cancelMore();
        setData(emptyData(reqKey, ++listGen.current, LOAD_ERROR));
      }
    };
    const timer = req.type === 'search' ? setTimeout(run, SEARCH_DEBOUNCE_MS) : null;
    if (timer === null) void run();
    return () => {
      ctrl.abort();
      if (timer !== null) clearTimeout(timer);
      cancelMore();
    };
  }, [req, reqKey, refetch, cancelMore]);

  // Grammar guide: filtered locally; a new filter result auto-opens its default row.
  useEffect(() => {
    if (req.type !== 'guide' || !points) return;
    dispatch({ type: 'auto', open: defaultOpen(buildGroups(req, null, points, null)) });
  }, [req, points]);

  // Songs: filtered locally in the same way.
  useEffect(() => {
    if (req.type !== 'songs' || !songs) return;
    dispatch({ type: 'auto', open: defaultOpen(buildGroups(req, null, null, songs)) });
  }, [req, songs]);

  /** The guide and the songs are filtered here from a loaded list; they have no server data of their own. */
  const local = req.type === 'guide' || req.type === 'songs';
  const current_ = local ? null : data && data.key === reqKey ? data : null;
  // While the user types, keep showing the previous search's results until the new ones arrive
  // rather than flashing an empty list. Any other change (section, sort) never shows old rows.
  const shownData = local ? null : (current_ ?? (data && sameSearchScope(data.key, req) ? data : null));
  const groups = useMemo(() => buildGroups(req, shownData, points, songs), [req, shownData, points, songs]);
  const rows = useMemo(() => flatten(groups), [groups]);
  const count = buildCount(req, shownData, points, songs, rows.length);

  const paged = req.type === 'words' || req.type === 'review' || req.type === 'sentences';
  const loaded = current_ ? (req.type === 'sentences' ? current_.sentences.length : current_.words.length) : 0;
  const hasMore = paged && current_ !== null && current_.error === null && loaded < current_.total;

  const listError =
    req.type === 'guide'
      ? points
        ? null
        : pointsError
      : req.type === 'songs'
        ? songs
          ? null
          : songsError
        : (current_?.error ?? null);
  const listLoading =
    req.type === 'guide'
      ? points === null && pointsError === null
      : req.type === 'songs'
        ? songs === null && songsError === null
        : current_ === null || loadingMore;

  const loadMore = useCallback(() => {
    if (!hasMore || loadingMore || !current_ || moreCtrl.current) return;
    const ctrl = new AbortController();
    moreCtrl.current = ctrl;
    setLoadingMore(true);
    const cursor = { key: current_.key, gen: current_.gen, page: current_.page + 1 };
    const settle = (): void => {
      if (moreCtrl.current === ctrl) moreCtrl.current = null;
      setLoadingMore(false);
    };
    fetchPage(req, cursor.page, ctrl.signal).then(
      (more) => {
        if (ctrl.signal.aborted) return;
        setData((d) =>
          appendPage(d, cursor, (l) => ({
            ...l,
            total: more.total ?? l.total,
            words: l.words.concat(more.words ?? []),
            sentences: l.sentences.concat(more.sentences ?? []),
          })),
        );
        settle();
      },
      (err: unknown) => {
        if (ctrl.signal.aborted || isAbort(err)) return;
        setData((d) => (d && d.key === cursor.key && d.gen === cursor.gen ? { ...d, error: LOAD_ERROR } : d));
        settle();
      },
    );
  }, [hasMore, loadingMore, current_, req]);

  // Abort an in-flight page on unmount.
  useEffect(() => () => moreCtrl.current?.abort(), []);

  // ---- Detail ----
  const open = loc.open;
  const target = detailTarget(open);
  const targetWord = target && 'word' in target ? target.word : null;
  const targetSlug = target && 'slug' in target ? target.slug : null;
  const targetSong = target && 'song' in target ? target.song : null;
  // A grammar point is keyed by its slug alone: another chart hit on the same page only moves the anchor.
  const detailKey = targetSlug !== null ? 'g:' + targetSlug : open ? openKey(open) : null;
  const [latest] = useState(createLatest);
  const [detailData, setDetailData] = useState<DetailData | null>(null);

  useEffect(() => {
    if (detailKey === null || (targetWord === null && targetSlug === null && targetSong === null)) return;
    const ctrl = new AbortController();
    const key = detailKey;
    const load: Promise<Omit<DetailData, 'key' | 'error'>> =
      targetWord !== null
        ? wordApi(targetWord, ctrl.signal).then((word) => ({ word, point: null, song: null }))
        : targetSong !== null
          ? songApi(targetSong, ctrl.signal).then((song) => ({ word: null, point: null, song }))
          : grammarPointApi(targetSlug as string, ctrl.signal).then((point) => ({ word: null, point, song: null }));
    latest(load).then(
      (res) => {
        if (res === STALE || ctrl.signal.aborted) return;
        setDetailData({ key, ...res, error: null });
      },
      (err: unknown) => {
        if (ctrl.signal.aborted || isAbort(err)) return;
        setDetailData({ key, word: null, point: null, song: null, error: LOAD_ERROR });
      },
    );
    return () => ctrl.abort();
  }, [detailKey, targetWord, targetSlug, targetSong, latest]);

  const saveChoice = useCallback(
    async (normTerm: string, entry: number | null): Promise<void> => {
      const reference = await saveChoiceApi(normTerm, entry);
      // The answer may come after another word was opened: only this word's own data takes it.
      setDetailData((d) =>
        d?.word && d.word.word?.norm_term === normTerm ? { ...d, word: { ...d.word, reference } } : d,
      );
      loadReviewCount();
      setChoicesSaved((n) => n + 1);
    },
    [loadReviewCount],
  );

  // Data for any other key is never shown, so a key change clears word/point/song immediately.
  const detailCurrent = detailData && detailData.key === detailKey ? detailData : null;
  const fetchable = target !== null;

  return {
    loc,
    dispatch,
    canBack: canBack(nav),
    canForward: canForward(nav),
    status,
    guideCount: points ? points.length : null,
    songCount: songs ? songs.length : null,
    reviewCount,
    saveChoice,
    list: {
      groups,
      rows,
      count,
      loading: listLoading,
      error: listError,
      hasMore,
      loadMore,
    },
    categories,
    detail: {
      open,
      word: detailCurrent?.word ?? null,
      point: detailCurrent?.point ?? null,
      song: detailCurrent?.song ?? null,
      loading: fetchable && detailCurrent === null,
      error: detailCurrent?.error ?? null,
    },
  };
}
