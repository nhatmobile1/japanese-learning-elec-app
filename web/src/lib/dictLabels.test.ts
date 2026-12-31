import { describe, expect, test } from 'vitest';
import { ALL_LABELS, FORM_COLUMN_LABELS, FORM_ROW_LABELS, formLabel, gradeLabel, isStale, kunParts, posLabels, ROMAJI_DENY, senseTags } from './dictLabels';

describe('dictionary labels', () => {
  test('word types', () => {
    expect(posLabels(['n'])).toEqual(['noun']);
    expect(posLabels(['n', 'vs', 'vt'])).toEqual(['noun', 'する-verb', 'transitive 他動詞']);
    expect(posLabels(['v1', 'vt'])).toEqual(['ru-verb', 'transitive 他動詞']);
    expect(posLabels(['v5k', 'vi'])).toEqual(['u-verb', 'intransitive 自動詞']);
    expect(posLabels(['v5k-s'])).toEqual(['u-verb']); expect(posLabels(['vk'])).toEqual(['irregular verb']);
    expect(posLabels(['vs-i'])).toEqual(['irregular verb']); expect(posLabels(['vs-s'])).toEqual(['irregular verb']);
    expect(posLabels(['adj-i'])).toEqual(['い-adjective']); expect(posLabels(['adj-na', 'n'])).toEqual(['な-adjective', 'noun']);
    expect(posLabels(['adj-no'])).toEqual(['の-adjective']); expect(posLabels(['aux'])).toEqual(['auxiliary']); expect(posLabels(['cop'])).toEqual(['copula']);
    expect(posLabels(['n', 'n-suf', 'suf'])).toEqual(['noun', 'suffix']);          // repeats removed
    expect(posLabels(['v2a-s', 'v4k', 'unc', 'brand-new-code'])).toEqual([]);       // archaic and unknown codes show nothing
  });
  test('sense tags: field, then misc, then dialect', () => {
    expect(senseTags({ pos: [], glosses: [], notes: [], field: ['food'], misc: ['uk', 'abbr'], dial: ['ksb'] })).toEqual(['food', 'usually written in kana', 'abbreviation', 'Kansai dialect']);
    expect(senseTags({ pos: [], glosses: [], notes: [], field: ['hanaf', 'zzz'], misc: ['surname'], dial: [] })).toEqual([]);
  });
  test('form labels', () => {
    expect(formLabel(['rK'])).toBe('rare'); expect(formLabel(['ok'])).toBe('old'); expect(formLabel(['io'])).toBe('irregular');
    expect(formLabel([])).toBeNull(); expect(formLabel(['ateji'])).toBeNull();
  });
  test('kun readings', () => {
    expect(kunParts('ひ.く')).toEqual({ stem: 'ひ', okurigana: 'く' }); expect(kunParts('かみ')).toEqual({ stem: 'かみ', okurigana: '' });
    expect(kunParts('-だ.す')).toEqual({ stem: '〜だ', okurigana: 'す' }); expect(kunParts('で-')).toEqual({ stem: 'で〜', okurigana: '' });
    expect(kunParts('ひ.き-')).toEqual({ stem: 'ひ', okurigana: 'き〜' });
    expect(kunParts('-び.き')).toEqual({ stem: '〜び', okurigana: 'き' });
  });
  test('school grades', () => {
    expect([1, 6, 8, 9, 10, 7, null].map(gradeLabel)).toEqual(['taught in grade 1', 'taught in grade 6', 'taught in secondary school', 'used in names', 'used in names', null, null]);
  });
  test('data is stale after more than 31 days', () => {
    expect(isStale('2026-12-01', new Date('2027-01-01T12:00:00'))).toBe(false);     // 31 days
    expect(isStale('2026-12-01', new Date('2027-01-02T12:00:00'))).toBe(true);      // 32 days
  });
  test('no label contains romaji', () => {
    for (const label of ALL_LABELS) for (const bad of ROMAJI_DENY) expect(label.toLowerCase()).not.toContain(bad);
    expect(ROMAJI_DENY).toEqual(['godan', 'ichidan', 'nidan', 'yodan', 'futsuumeishi', 'keiyoushi', 'keiyodoshi', 'fukushi', 'rentaishi', 'kandoushi', 'jisho', 'ateji', 'gikun', 'jukujikun', 'yojijukugo', '-ben']);
  });
  test('names the rows and columns of the forms table', () => {
    expect(FORM_ROW_LABELS).toEqual({
      plain: 'Plain', polite: 'Polite', past: 'Past', te: 'て-form', potential: 'Potential', passive: 'Passive',
      causative: 'Causative', 'causative-passive': 'Causative-passive', volitional: 'Volitional', ba: 'ば-form',
      nara: 'なら', imperative: 'Imperative', adverb: 'Adverb',
    });
    expect(FORM_COLUMN_LABELS).toEqual({ affirmative: 'Affirmative', negative: 'Negative' });
    expect(ALL_LABELS).toEqual(expect.arrayContaining([...Object.values(FORM_ROW_LABELS), ...Object.values(FORM_COLUMN_LABELS)]));
  });
  test('the deny list is held against the labels of every table', () =>
    expect(ALL_LABELS).toEqual(expect.arrayContaining(
      ['noun', 'u-verb', 'usually written in kana', 'Kansai dialect', 'food', 'rare', 'taught in grade 1'])));
});
