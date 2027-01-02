import type { GrammarPointSummary } from '../types';
import type { Level, Location, Sort } from './nav';

export type ListRequest =
  | { type: 'search'; q: string; kind: 'all' | 'vocab' | 'grammar' | 'sentence'; textbook: string | null }
  | { type: 'words'; kind: 'all' | 'vocab' | 'grammar'; sort: Sort; textbook: string | null }
  | { type: 'sentences' }
  | { type: 'review' }
  | { type: 'songs'; q: string }
  | { type: 'guide'; q: string; level: Level; category: string | null };

export function listRequest(loc: Location): ListRequest {
  const q = loc.query.trim();
  const { section } = loc;
  if (section === 'guide') return { type: 'guide', q, level: loc.level, category: loc.category };
  if (section === 'sentence') return q ? { type: 'search', q, kind: 'sentence', textbook: null } : { type: 'sentences' };
  if (section === 'review') return q ? { type: 'search', q, kind: 'vocab', textbook: null } : { type: 'review' };
  if (section === 'songs') return { type: 'songs', q };
  const textbook = section.startsWith('tb:') ? section.slice(3) : null;
  const kind: 'all' | 'vocab' | 'grammar' = textbook !== null ? 'vocab' : (section as 'all' | 'vocab' | 'grammar');
  return q ? { type: 'search', q, kind, textbook } : { type: 'words', kind, sort: loc.sort, textbook };
}

export function filterPoints(
  points: GrammarPointSummary[],
  req: Extract<ListRequest, { type: 'guide' }>,
): GrammarPointSummary[] {
  const q = req.q.trim().toLowerCase();
  return points.filter((p) => {
    if (req.level === 'lessons') { if (p.source !== 'lessons') return false; }
    else if (req.level !== 'all' && p.jlptLevel !== req.level) return false;
    if (req.category !== null && !p.categories.includes(req.category)) return false;
    if (q && !`${p.title} ${p.description}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

export function jishoUrl(term: string): string {
  return 'https://jisho.org/search/' + encodeURIComponent(term);
}

export function obsidianUrl(vaultPath: string, file: string): string {
  const full = vaultPath.replace(/\/+$/, '') + '/' + file.replace(/^\/+/, '');
  return 'obsidian://open?path=' + encodeURIComponent(full);
}
