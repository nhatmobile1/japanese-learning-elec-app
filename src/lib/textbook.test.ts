import { expect, test } from 'vitest';
import { chapterOf, textbookOf } from './textbook.js';

test.each([['Genki L07', 'Genki', 7], ['Genki L7', 'Genki', 7], ['Quartet I L10', 'Quartet I', 10], ['Genki G', 'Genki', 0], ['Genki Intro', 'Genki', null]])(
  '%s', (ref, name, ch) => { expect(textbookOf(ref)).toBe(name); expect(chapterOf(ref)).toBe(ch); });
