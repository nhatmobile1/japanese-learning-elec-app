/** Marker a superseded promise resolves to. */
export const STALE: unique symbol = Symbol('stale');

/**
 * Returns a wrapper: only the most recently wrapped promise settles with its own
 * outcome; every earlier one resolves to STALE, rejections included.
 */
export function createLatest(): <T>(p: Promise<T>) => Promise<T | typeof STALE> {
  let generation = 0;
  return <T>(p: Promise<T>): Promise<T | typeof STALE> => {
    const mine = ++generation;
    return p.then(
      (value) => (mine === generation ? value : STALE),
      (err: unknown) => {
        if (mine !== generation) return STALE;
        throw err;
      },
    );
  };
}
