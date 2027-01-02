import { openKey, type OpenItem } from './viewModel';

export type Section = 'all' | 'vocab' | 'grammar' | 'sentence' | 'guide' | 'songs' | 'review' | `tb:${string}`;
export type Sort = 'recent' | 'reading' | 'frequency' | 'chapter';
export type Level = 'all' | 'N5' | 'N4' | 'N3' | 'N2' | 'lessons';

export interface Location {
  section: Section;
  query: string;
  sort: Sort;
  level: Level;
  category: string | null;
  open: OpenItem | null;
}
export interface NavState { stack: Location[]; index: number }

export type NavAction =
  | { type: 'section'; section: Section } | { type: 'query'; query: string }
  | { type: 'sort'; sort: Sort } | { type: 'level'; level: Level } | { type: 'category'; category: string | null }
  | { type: 'select'; open: OpenItem } | { type: 'move'; open: OpenItem } | { type: 'auto'; open: OpenItem | null }
  | { type: 'link'; open: OpenItem } | { type: 'back' } | { type: 'forward' };

const MAX_HISTORY = 200;

export const initialNav: NavState = {
  stack: [{ section: 'all', query: '', sort: 'recent', level: 'all', category: null, open: null }],
  index: 0,
};

export function current(state: NavState): Location {
  return state.stack[state.index];
}
export const canBack = (state: NavState): boolean => state.index > 0;
export const canForward = (state: NavState): boolean => state.index < state.stack.length - 1;

export function allowedSorts(section: Section): Sort[] {
  if (section.startsWith('tb:')) return ['chapter', 'reading', 'recent', 'frequency'];
  if (section === 'vocab') return ['recent', 'reading', 'frequency', 'chapter'];
  if (section === 'all' || section === 'grammar') return ['recent', 'reading', 'frequency'];
  return [];
}

export function defaultSort(section: Section): Sort {
  return section.startsWith('tb:') ? 'chapter' : 'recent';
}

function push(state: NavState, loc: Location): NavState {
  const stack = [...state.stack.slice(0, state.index + 1), loc].slice(-MAX_HISTORY);
  return { stack, index: stack.length - 1 };
}

function replace(state: NavState, loc: Location): NavState {
  const stack = state.stack.slice();
  stack[state.index] = loc;
  return { stack, index: state.index };
}

function isOpen(loc: Location, open: OpenItem): boolean {
  return loc.open !== null && openKey(loc.open) === openKey(open);
}

export function navReducer(state: NavState, action: NavAction): NavState {
  const cur = current(state);
  switch (action.type) {
    case 'section':
      if (action.section === cur.section) return state;
      return push(state, { ...cur, section: action.section, sort: defaultSort(action.section), open: null });
    // A change that leaves the list request as it was keeps the open item: the list effects re-open
    // the first row only when the request changes, so clearing it here would leave the pane blank.
    case 'query': {
      const same = action.query.trim() === cur.query.trim();
      return replace(state, { ...cur, query: action.query, open: same ? cur.open : null });
    }
    case 'sort':
      if (action.sort === cur.sort) return state;
      return replace(state, { ...cur, sort: action.sort, open: null });
    case 'level':
      if (action.level === cur.level) return state;
      return replace(state, { ...cur, level: action.level, open: null });
    case 'category':
      if (action.category === cur.category) return state;
      return replace(state, { ...cur, category: action.category, open: null });
    case 'select':
    case 'link':
      if (isOpen(cur, action.open)) return state;
      return push(state, { ...cur, open: action.open });
    case 'move': return replace(state, { ...cur, open: action.open });
    case 'auto':
      if (cur.open !== null) return state;
      return replace(state, { ...cur, open: action.open });
    case 'back': return canBack(state) ? { stack: state.stack, index: state.index - 1 } : state;
    case 'forward': return canForward(state) ? { stack: state.stack, index: state.index + 1 } : state;
  }
}
