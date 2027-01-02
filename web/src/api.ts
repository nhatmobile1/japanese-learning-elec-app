import type {
  BrowsePage,
  Entry,
  GrammarDetailResponse,
  GrammarPointSummary,
  SearchResultWord,
  SongResponse,
  SongSummary,
  Status,
  WordReference,
  WordResponse,
} from './types';

/** Appends `&textbook=<name>` when a textbook filter is given. */
function textbookParam(textbook: string | null | undefined): string {
  return textbook ? `&textbook=${encodeURIComponent(textbook)}` : '';
}

export async function statusApi(signal?: AbortSignal): Promise<Status> {
  const res = await fetch('/api/status', { signal });
  if (!res.ok) throw new Error(`status failed: ${res.status}`);
  return (await res.json()) as Status;
}

export async function searchApi(
  q: string,
  kind: string,
  signal: AbortSignal,
  textbook?: string | null,
): Promise<SearchResultWord[]> {
  const res = await fetch(
    `/api/search?q=${encodeURIComponent(q)}&kind=${encodeURIComponent(kind)}${textbookParam(textbook)}`,
    { signal },
  );
  if (!res.ok) throw new Error(`search failed: ${res.status}`);
  return ((await res.json()) as { results: SearchResultWord[] }).results;
}

export async function wordApi(normTerm: string, signal?: AbortSignal): Promise<WordResponse> {
  const res = await fetch(`/api/word/${encodeURIComponent(normTerm)}`, { signal });
  if (!res.ok) throw new Error(`word lookup failed: ${res.status}`);
  return (await res.json()) as WordResponse;
}

export async function browseWords(
  kind: string,
  sort: string,
  page: number,
  signal?: AbortSignal,
  textbook?: string | null,
): Promise<BrowsePage<SearchResultWord>> {
  const res = await fetch(
    `/api/browse?kind=${encodeURIComponent(kind)}&sort=${encodeURIComponent(sort)}&page=${page}${textbookParam(textbook)}`,
    { signal },
  );
  if (!res.ok) throw new Error(`browse failed: ${res.status}`);
  return (await res.json()) as BrowsePage<SearchResultWord>;
}

export async function browseSentences(
  page: number,
  signal?: AbortSignal,
): Promise<BrowsePage<Entry>> {
  const res = await fetch(`/api/browse?kind=sentence&page=${page}`, { signal });
  if (!res.ok) throw new Error(`browse failed: ${res.status}`);
  return (await res.json()) as BrowsePage<Entry>;
}

/** The words that fit several dictionary entries and wait for the owner's choice. */
export async function reviewApi(page: number, signal?: AbortSignal): Promise<BrowsePage<SearchResultWord>> {
  const res = await fetch(`/api/dictionary-review?page=${page}`, { signal });
  if (!res.ok) throw new Error(`dictionary review failed: ${res.status}`);
  return (await res.json()) as BrowsePage<SearchResultWord>;
}

/** Saves which dictionary entry a word is, null for none of them; answers with what the word page now shows. */
export async function saveChoiceApi(normTerm: string, entry: number | null): Promise<WordReference> {
  const res = await fetch(`/api/word/${encodeURIComponent(normTerm)}/dictionary-choice`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ entry }),
  });
  if (!res.ok) throw new Error(`saving the choice failed: ${res.status}`);
  return (await res.json()) as WordReference;
}

export async function grammarPointsApi(signal?: AbortSignal): Promise<GrammarPointSummary[]> {
  const res = await fetch('/api/grammar-points', { signal });
  if (!res.ok) throw new Error(`grammar points failed: ${res.status}`);
  return ((await res.json()) as { results: GrammarPointSummary[] }).results;
}

export async function grammarPointApi(slug: string, signal?: AbortSignal): Promise<GrammarDetailResponse> {
  const res = await fetch(`/api/grammar-points/${encodeURIComponent(slug)}`, { signal });
  if (!res.ok) throw new Error(`grammar point failed: ${res.status}`);
  return (await res.json()) as GrammarDetailResponse;
}

export async function songsApi(signal?: AbortSignal): Promise<SongSummary[]> {
  const res = await fetch('/api/songs', { signal });
  if (!res.ok) throw new Error(`songs failed: ${res.status}`);
  return ((await res.json()) as { results: SongSummary[] }).results;
}

export async function songApi(slug: string, signal?: AbortSignal): Promise<SongResponse> {
  const res = await fetch(`/api/songs/${encodeURIComponent(slug)}`, { signal });
  if (!res.ok) throw new Error(`song failed: ${res.status}`);
  return (await res.json()) as SongResponse;
}
