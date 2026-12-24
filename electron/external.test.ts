import { expect, test } from 'vitest';
import { isAllowedExternal } from './external.js';

test.each([
  ['https://jisho.org/search/%E6%AF%8D', true], ['obsidian://open?path=%2FUsers%2Fx%2Fa.md', true],
  ['https://jisho.org.evil.com/x', false], ['http://jisho.org/search/x', false], ['https://evil.com/?u=https://jisho.org', false],
  ['obsidian://advanced-uri?x=1', false], ['file:///etc/passwd', false], ['javascript:alert(1)', false], ['not a url', false], ['', false],
])('%s → %s', (url, ok) => expect(isAllowedExternal(url)).toBe(ok));
