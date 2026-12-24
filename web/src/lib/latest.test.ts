import { expect, test } from 'vitest';
import { createLatest, STALE } from './latest';

test('only the latest promise delivers its value (Review Focus 5)', async () => {
  const latest = createLatest();
  let slow!: (v: string) => void;
  const a = latest(new Promise<string>((r) => (slow = r)));
  const b = latest(Promise.resolve('second'));
  slow('first');
  expect(await a).toBe(STALE);
  expect(await b).toBe('second');
});

test('a stale rejection does not throw; the latest rejection does', async () => {
  const latest = createLatest();
  const a = latest(Promise.reject(new Error('old')));
  const b = latest(Promise.reject(new Error('new')));
  expect(await a).toBe(STALE);
  await expect(b).rejects.toThrow('new');
});
