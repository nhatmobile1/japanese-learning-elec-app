import fs from 'node:fs';

export interface Bounds { x?: number; y?: number; width: number; height: number }
export interface Area { x: number; y: number; width: number; height: number }
export const DEFAULT_SIZE = { width: 1200, height: 800 };
export const MIN_SIZE = { width: 960, height: 560 };

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Width and height no larger than the display's work area (when there is one), never below the minimum. */
function fit(width: number, height: number, d: Area | undefined): { width: number; height: number } {
  const w = d ? Math.min(Math.round(width), d.width) : Math.round(width);
  const h = d ? Math.min(Math.round(height), d.height) : Math.round(height);
  return { width: Math.max(MIN_SIZE.width, w), height: Math.max(MIN_SIZE.height, h) };
}

const largest = (displays: Area[]): Area | undefined =>
  displays.reduce<Area | undefined>((a, d) => (!a || d.width * d.height > a.width * a.height ? d : a), undefined);

/**
 * Saved bounds made safe: never below the minimum size, never larger than the display it opens on
 * (the largest display when the position is dropped), never positioned where no display shows the title bar.
 */
export function sanitizeBounds(saved: unknown, displays: Area[]): Bounds {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  if (!num(s.width) || !num(s.height)) return { ...DEFAULT_SIZE };
  const { width, height } = s;
  if (!num(s.x) || !num(s.y)) return fit(width, height, largest(displays));
  const { x, y } = s;
  // The 100x50 rectangle at the window's top-left must lie wholly inside one display.
  const on = displays.find(
    (d) => x >= d.x && y >= d.y && x + 100 <= d.x + d.width && y + 50 <= d.y + d.height,
  );
  return on ? { x, y, ...fit(width, height, on) } : fit(width, height, largest(displays));
}

export function loadBounds(file: string): unknown {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

export function saveBounds(file: string, b: Bounds): void {
  try {
    fs.writeFileSync(file, JSON.stringify(b));
  } catch {
    /* losing the window position is not worth surfacing */
  }
}
