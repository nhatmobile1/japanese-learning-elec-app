import { expect, test } from 'vitest';
import { chapterOf, TEXTBOOK_SOURCE_TYPES, TEXTBOOK_SOURCES_SQL, textbookOf } from './textbook.js';

test.each([['Genki L07', 'Genki', 7], ['Genki L7', 'Genki', 7], ['Quartet I L10', 'Quartet I', 10], ['Genki G', 'Genki', 0], ['Genki Intro', 'Genki', null]])(
  '%s', (ref, name, ch) => { expect(textbookOf(ref)).toBe(name); expect(chapterOf(ref)).toBe(ch); });

test('the textbook source types, and their SQL list', () => {
  expect([...TEXTBOOK_SOURCE_TYPES]).toEqual(['genki', 'quartet', 'minna']);
  expect(TEXTBOOK_SOURCES_SQL).toBe("'genki','quartet','minna'");
});
test('textbookOf and chapterOf read a Minna no Nihongo source', () => {
  expect(textbookOf('Minna no Nihongo L31')).toBe('Minna no Nihongo');
  expect(chapterOf('Minna no Nihongo L31')).toBe(31);
});
