import { describe, expect, test } from 'vitest';
import { OWN_POS_CODES } from '../../../src/dict/match';
import { cleanGloss, formatDate, formatMonth, isIsoDate, isTextbookSource, POS_LABELS, sourceLabel, splitLine, textbookTags } from './content';

describe('cleanGloss', () => {
  test.each([
    ['(my) mother n. ◎', '(my) mother', 'noun'],
    ['to eat *ru-v.* ◎', 'to eat', 'ru-verb'],
    ['to go u-v.', 'to go', 'u-verb'],
    ['to do irr-v.', 'to do', 'irregular verb'],
    ['to open vt.', 'to open', 'transitive verb'],
    ['big い-adj.', 'big', 'い-adjective'],
    ['quiet な-adj.', 'quiet', 'な-adjective'],
    ['quiet na-adj.', 'quiet', 'な-adjective'],
    ['Thank you. exp. ◎', 'Thank you.', 'expression'],
    ['interval; moment', 'interval; moment', null],
    ['approx. 10 min.', 'approx. 10 min.', null],
  ])('%s', (input, text, pos) => expect(cleanGloss(input)).toEqual({ text, pos }));
  test('null and empty', () => {
    expect(cleanGloss(null)).toEqual({ text: '', pos: null });
    expect(cleanGloss('  ')).toEqual({ text: '', pos: null });
  });
  test('first code wins as the label, all codes are stripped', () =>
    expect(cleanGloss('study n. irr-v.')).toEqual({ text: 'study', pos: 'noun' }));
  test('the dictionary matching knows the same codes', () =>
    expect([...OWN_POS_CODES].sort()).toEqual(Object.keys(POS_LABELS).sort()));
});

describe('source labels', () => {
  test.each([
    ['Genki L07', 'Genki 7'], ['Genki L7', 'Genki 7'], ['Quartet I L10', 'Quartet I 10'],
    ['Genki G', 'Genki Greetings'], ['2024-05-06', '2024-05-06'],
    ['Minna no Nihongo L6', 'Minna 6'], ['Minna no Nihongo L06', 'Minna 6'], ['Minna no Nihongo L31', 'Minna 31'],
  ])('%s → %s', (ref, label) => expect(sourceLabel(ref)).toBe(label));
  test('textbookTags drops lessons and de-duplicates by label, keeping order', () =>
    expect(textbookTags([
      { sourceType: 'genki', sourceRef: 'Genki L07' }, { sourceType: 'lesson', sourceRef: '2024-05-06' },
      { sourceType: 'genki', sourceRef: 'Genki L7' }, { sourceType: 'quartet', sourceRef: 'Quartet I L4' },
    ])).toEqual(['Genki 7', 'Quartet I 4']));
  test('textbookTags keeps only textbook sources (a grammar-note is not a textbook)', () =>
    expect(textbookTags([
      { sourceType: 'grammar-note', sourceRef: 'transitive-intransitive-verbs' },
      { sourceType: 'quartet', sourceRef: 'Quartet I L4' },
    ])).toEqual(['Quartet I 4']));
  test('minna is a textbook source', () => {
    expect(isTextbookSource('minna')).toBe(true);
    expect(isTextbookSource('lesson')).toBe(false);
    expect(textbookTags([{ sourceType: 'genki', sourceRef: 'Genki L8' }, { sourceType: 'minna', sourceRef: 'Minna no Nihongo L6' }, { sourceType: 'lesson', sourceRef: '2026-06-01' }]))
      .toEqual(['Genki 8', 'Minna 6']);
  });
});

describe('splitLine', () => {
  test.each([
    ['上司（じょうし）- boss', '上司（じょうし）', 'boss'],
    ['お母さん（おかあさん） - mother *n.*', 'お母さん（おかあさん）', 'mother'],
    ['バイト - part-time job', 'バイト', 'part-time job'],
    ['還付（かんぷ）をもらいました', '還付（かんぷ）をもらいました', ''],
    ['スーパー（すーぱー）— supermarket', 'スーパー（すーぱー）', 'supermarket'],
    ['The **を → が** swap', 'The を → が swap', ''],
    ['**大事**（だいじ） - *important*', '大事（だいじ）', 'important'],
  ])('%s', (raw, ja, en) => expect(splitLine(raw)).toEqual({ ja, en }));
});

describe('dates', () => {
  test('formatDate', () => expect(formatDate('2026-12-14')).toBe('Dec 14, 2026'));
  test('formatMonth', () => {
    expect(formatMonth('2024-05-09')).toBe('May 2024');
    expect(formatMonth('2024-05')).toBe('May 2024');
    expect(formatMonth('2026-12-01')).toBe('Dec 2026');
  });
  test('isIsoDate', () => { expect(isIsoDate('2026-12-14')).toBe(true); expect(isIsoDate('Quartet I L4')).toBe(false); });
});
