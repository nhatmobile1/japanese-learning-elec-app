/**
 * Where a paged list stands: the request it belongs to (`key`), which first-page fetch
 * produced it (`gen`, new on every page-0 load, refetches of the same request included),
 * and the last page it holds.
 */
export interface PageCursor {
  key: string;
  gen: number;
  page: number;
}

/**
 * Append a delivered page only to the list it was requested for, at the position it was
 * requested for: same request, same first-page fetch, and exactly the next page. Otherwise
 * return the list unchanged, so a late page can never leave a gap, a duplicate page, or
 * rows from another request.
 */
export function appendPage<D extends PageCursor>(list: D | null, delivered: PageCursor, merge: (list: D) => D): D | null {
  if (
    list === null ||
    list.key !== delivered.key ||
    list.gen !== delivered.gen ||
    list.page !== delivered.page - 1
  ) {
    return list;
  }
  return { ...merge(list), page: delivered.page };
}
