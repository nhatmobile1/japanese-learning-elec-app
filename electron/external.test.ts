import { expect, test } from 'vitest';
import { isAllowedExternal, isSameAppPage, safeExternalUrl } from './external.js';

test.each([
  ['https://jisho.org/search/%E6%AF%8D', true], ['obsidian://open?path=%2FUsers%2Fx%2Fa.md', true],
  ['obsidian://open?vault=My%20Vault&file=Lessons%2F2026-12.md', true],
  ['https://jisho.org.evil.com/x', false], ['http://jisho.org/search/x', false], ['https://evil.com/?u=https://jisho.org', false],
  ['obsidian://advanced-uri?x=1', false], ['file:///etc/passwd', false], ['javascript:alert(1)', false], ['not a url', false], ['', false],
  // accepted before the allow-list was tightened (final review M1)
  ['https://jisho.org:8443/x', false], ['https://user:pw@jisho.org/x', false], ['https://jisho.org\\@evil.com/', false],
  ['obsidian://open/../x', false], ['obsidian://open/evil?x', false], ['obsidian://user@open?vault=a', false],
  ['obsidian://open:80?vault=a', false],
  ['https://www.edrdg.org/edrdg/licence.html', true], ['https://tatoeba.org/', true], ['https://www.kanji.org/', true],
  ['http://www.edrdg.org/edrdg/licence.html', false], ['https://edrdg.org.evil.com/', false], ['https://www.edrdg.org.evil.com/', false],
  ['http://tatoeba.org/', false], ['https://tatoeba.org.evil.com/', false], ['https://evil.com/tatoeba.org', false],
  ['http://www.kanji.org/', false], ['https://www.kanji.org.evil.com/', false], ['https://www.kanji.org:8443/', false],
  ['https://user:pw@tatoeba.org/', false], ['https://www.edrdg.org\\@evil.com/', false],
])('%s → %s', (url, ok) => {
  expect(isAllowedExternal(url)).toBe(ok);
  expect(safeExternalUrl(url) !== null).toBe(ok);
});

test('the string handed back is the normalised one that gets opened', () => {
  expect(safeExternalUrl('https://jisho.org/search/母')).toBe('https://jisho.org/search/%E6%AF%8D');
  expect(safeExternalUrl('https://jisho.org/search/%E6%AF%8D')).toBe('https://jisho.org/search/%E6%AF%8D');
  expect(safeExternalUrl('obsidian://open?path=%2FUsers%2Fx%2Fa.md')).toBe('obsidian://open?path=%2FUsers%2Fx%2Fa.md');
});

test.each([
  ['http://127.0.0.1:3456/', 'http://127.0.0.1:3456/', true],
  ['http://127.0.0.1:3456/', 'http://127.0.0.1:3456/?x=1#y', true],
  ['http://127.0.0.1:3456/', 'http://localhost:3456/', false],
  ['http://127.0.0.1:3456/', 'http://127.0.0.1:3457/', false],
  ['http://127.0.0.1:3456/', 'https://127.0.0.1:3456/', false],
  ['http://127.0.0.1:3456/', 'https://jisho.org/search/x', false],
  ['http://127.0.0.1:3456/', 'file:///Users/x/Desktop/note.md', false],
  ['file:///app/dist-electron/diag.html?err=x', 'file:///app/dist-electron/diag.html', false],
  ['file:///app/dist-electron/diag.html?err=x', 'http://127.0.0.1:3456/', false],
  ['not a url', 'http://127.0.0.1:3456/', false],
  ['http://127.0.0.1:3456/', 'not a url', false],
  ['', '', false],
])('navigation from %s to %s allowed: %s', (cur, target, ok) => expect(isSameAppPage(cur, target)).toBe(ok));
