import { expect, test } from 'vitest';
import { sanitizeBounds } from './bounds.js';

const screen = [{ x: 0, y: 0, width: 1728, height: 1117 }];
test('nothing saved → default size, no position', () => expect(sanitizeBounds(null, screen)).toEqual({ width: 1200, height: 800 }));
test('junk → default', () => expect(sanitizeBounds({ width: 'wide', height: NaN }, screen)).toEqual({ width: 1200, height: 800 }));
test('too small is raised to the minimum', () => expect(sanitizeBounds({ x: 10, y: 40, width: 300, height: 200 }, screen)).toEqual({ x: 10, y: 40, width: 960, height: 560 }));
test('a visible saved window is kept as is', () => expect(sanitizeBounds({ x: 200, y: 100, width: 1300, height: 900 }, screen)).toEqual({ x: 200, y: 100, width: 1300, height: 900 }));
test('off-screen position is dropped, size kept (Review Focus 4)', () => expect(sanitizeBounds({ x: 3000, y: 200, width: 1300, height: 900 }, screen)).toEqual({ width: 1300, height: 900 }));
test('no displays reported → position dropped', () => expect(sanitizeBounds({ x: 10, y: 10, width: 1300, height: 900 }, [])).toEqual({ width: 1300, height: 900 }));
test('a saved size larger than the display is capped to its work area (final review M2)', () => {
  const small = [{ x: 0, y: 25, width: 1440, height: 875 }];
  expect(sanitizeBounds({ x: 100, y: 100, width: 5000, height: 3000 }, small)).toEqual({ x: 100, y: 100, width: 1440, height: 875 });
});
test('with the position dropped, the size is capped to the largest display', () => {
  const two = [{ x: 0, y: 25, width: 1440, height: 875 }, { x: 1440, y: 0, width: 2560, height: 1415 }];
  expect(sanitizeBounds({ x: 9000, y: 9000, width: 5000, height: 3000 }, two)).toEqual({ width: 2560, height: 1415 });
});
test('the cap never goes below the minimum size', () => {
  const tiny = [{ x: 0, y: 0, width: 800, height: 500 }];
  expect(sanitizeBounds({ x: 10, y: 10, width: 5000, height: 3000 }, tiny)).toEqual({ x: 10, y: 10, width: 960, height: 560 });
});
test('a size that already fits is returned unchanged', () => {
  const two = [{ x: 0, y: 25, width: 1440, height: 875 }, { x: 1440, y: 0, width: 2560, height: 1415 }];
  expect(sanitizeBounds({ x: 1500, y: 100, width: 1300, height: 900 }, two)).toEqual({ x: 1500, y: 100, width: 1300, height: 900 });
});
