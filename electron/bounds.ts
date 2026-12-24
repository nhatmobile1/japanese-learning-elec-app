import fs from 'node:fs';

export interface Bounds { x?: number; y?: number; width: number; height: number }
export interface Area { x: number; y: number; width: number; height: number }
export const DEFAULT_SIZE = { width: 1200, height: 800 };
export const MIN_SIZE = { width: 960, height: 560 };

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Saved bounds made safe: never below the minimum size, never positioned where no display shows the title bar. */
export function sanitizeBounds(saved: unknown, displays: Area[]): Bounds {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
  if (!num(s.width) || !num(s.height)) return { ...DEFAULT_SIZE };
  const size = {
    width: Math.max(MIN_SIZE.width, Math.round(s.width)),
    height: Math.max(MIN_SIZE.height, Math.round(s.height)),
  };
  if (!num(s.x) || !num(s.y)) return size;
  const { x, y } = s;
  // The 100x50 rectangle at the window's top-left must lie wholly inside one display.
  const visible = displays.some(
    (d) => x >= d.x && y >= d.y && x + 100 <= d.x + d.width && y + 50 <= d.y + d.height,
  );
  return visible ? { x, y, ...size } : size;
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
