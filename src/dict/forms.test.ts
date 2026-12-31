import { describe, expect, test } from 'vitest';
import { conjugate, wordForms, type FormsClass, type FormsInput } from './forms.js';

type Args = [FormsClass, string, (string | null)?];
/** Each row as "affirmative/negative" in table order; a row with no negative ends in "/". */
const cells = (...[cls, form, reading = null]: Args) =>
  conjugate(cls, form, reading)?.map((r) => `${r.affirmative.text}/${r.negative?.text ?? ''}`).join(' ');
const readings = (...[cls, form, reading = null]: Args) =>
  conjugate(cls, form, reading)?.map((r) => `${r.affirmative.reading ?? ''}/${r.negative?.reading ?? ''}`).join(' ');
const rows = (...[cls, form, reading = null]: Args) => conjugate(cls, form, reading)?.map((r) => r.row);

const VERB = ['plain', 'polite', 'past', 'te', 'potential', 'passive', 'causative', 'causative-passive', 'volitional', 'ba', 'imperative'];
const SEVEN = ['plain', 'polite', 'past', 'te', 'volitional', 'ba', 'imperative'];
const KURU = 'くる/こない きます/きません きた/こなかった きて/こなくて こられる/こられない こられる/こられない こさせる/こさせない こさせられる/こさせられない こよう/ くれば/こなければ こい/くるな';

describe('verbs with all eleven rows', () => {
  test.each<[FormsClass, string, string]>([
    ['v5k', '書く', '書く/書かない 書きます/書きません 書いた/書かなかった 書いて/書かなくて 書ける/書けない 書かれる/書かれない 書かせる/書かせない 書かされる/書かされない 書こう/ 書けば/書かなければ 書け/書くな'],
    ['v5g', '泳ぐ', '泳ぐ/泳がない 泳ぎます/泳ぎません 泳いだ/泳がなかった 泳いで/泳がなくて 泳げる/泳げない 泳がれる/泳がれない 泳がせる/泳がせない 泳がされる/泳がされない 泳ごう/ 泳げば/泳がなければ 泳げ/泳ぐな'],
    ['v5s', '話す', '話す/話さない 話します/話しません 話した/話さなかった 話して/話さなくて 話せる/話せない 話される/話されない 話させる/話させない 話させられる/話させられない 話そう/ 話せば/話さなければ 話せ/話すな'],
    ['v5t', '待つ', '待つ/待たない 待ちます/待ちません 待った/待たなかった 待って/待たなくて 待てる/待てない 待たれる/待たれない 待たせる/待たせない 待たされる/待たされない 待とう/ 待てば/待たなければ 待て/待つな'],
    ['v5n', '死ぬ', '死ぬ/死なない 死にます/死にません 死んだ/死ななかった 死んで/死ななくて 死ねる/死ねない 死なれる/死なれない 死なせる/死なせない 死なされる/死なされない 死のう/ 死ねば/死ななければ 死ね/死ぬな'],
    ['v5b', '遊ぶ', '遊ぶ/遊ばない 遊びます/遊びません 遊んだ/遊ばなかった 遊んで/遊ばなくて 遊べる/遊べない 遊ばれる/遊ばれない 遊ばせる/遊ばせない 遊ばされる/遊ばされない 遊ぼう/ 遊べば/遊ばなければ 遊べ/遊ぶな'],
    ['v5m', '読む', '読む/読まない 読みます/読みません 読んだ/読まなかった 読んで/読まなくて 読める/読めない 読まれる/読まれない 読ませる/読ませない 読まされる/読まされない 読もう/ 読めば/読まなければ 読め/読むな'],
    ['v5r', '帰る', '帰る/帰らない 帰ります/帰りません 帰った/帰らなかった 帰って/帰らなくて 帰れる/帰れない 帰られる/帰られない 帰らせる/帰らせない 帰らされる/帰らされない 帰ろう/ 帰れば/帰らなければ 帰れ/帰るな'],
    ['v5u', '買う', '買う/買わない 買います/買いません 買った/買わなかった 買って/買わなくて 買える/買えない 買われる/買われない 買わせる/買わせない 買わされる/買わされない 買おう/ 買えば/買わなければ 買え/買うな'],
    ['v5k-s', '行く', '行く/行かない 行きます/行きません 行った/行かなかった 行って/行かなくて 行ける/行けない 行かれる/行かれない 行かせる/行かせない 行かされる/行かされない 行こう/ 行けば/行かなければ 行け/行くな'],
    ['v5u-s', '問う', '問う/問わない 問います/問いません 問うた/問わなかった 問うて/問わなくて 問える/問えない 問われる/問われない 問わせる/問わせない 問わされる/問わされない 問おう/ 問えば/問わなければ 問え/問うな'],
    ['v1', '食べる', '食べる/食べない 食べます/食べません 食べた/食べなかった 食べて/食べなくて 食べられる/食べられない 食べられる/食べられない 食べさせる/食べさせない 食べさせられる/食べさせられない 食べよう/ 食べれば/食べなければ 食べろ/食べるな'],
    ['v1', '見る', '見る/見ない 見ます/見ません 見た/見なかった 見て/見なくて 見られる/見られない 見られる/見られない 見させる/見させない 見させられる/見させられない 見よう/ 見れば/見なければ 見ろ/見るな'],
    ['v1-s', 'くれる', 'くれる/くれない くれます/くれません くれた/くれなかった くれて/くれなくて くれられる/くれられない くれられる/くれられない くれさせる/くれさせない くれさせられる/くれさせられない くれよう/ くれれば/くれなければ くれ/くれるな'],
    ['vk', 'くる', KURU],
    ['vs-i', 'する', 'する/しない します/しません した/しなかった して/しなくて できる/できない される/されない させる/させない させられる/させられない しよう/ すれば/しなければ しろ/するな'],
    ['vs-i', '勉強する', '勉強する/勉強しない 勉強します/勉強しません 勉強した/勉強しなかった 勉強して/勉強しなくて 勉強できる/勉強できない 勉強される/勉強されない 勉強させる/勉強させない 勉強させられる/勉強させられない 勉強しよう/ 勉強すれば/勉強しなければ 勉強しろ/勉強するな'],
  ])('%s %s', (cls, form, expected) => {
    expect(cells(cls, form)).toBe(expected);
    expect(rows(cls, form)).toEqual(VERB);
    expect(readings(cls, form)).toBe(VERB.map(() => '/').join(' '));
  });
});

describe('来る written with its kanji', () => {
  test('writes 来 for the first kana and gives each cell its reading', () => {
    expect(cells('vk', '来る', 'くる')).toBe('来る/来ない 来ます/来ません 来た/来なかった 来て/来なくて 来られる/来られない 来られる/来られない 来させる/来させない 来させられる/来させられない 来よう/ 来れば/来なければ 来い/来るな');
    expect(readings('vk', '来る', 'くる')).toBe(KURU);
  });
  test('keeps what comes before 来る, in the form and in the reading', () => {
    const te = conjugate('vk', '持って来る', 'もってくる')![3];
    expect(te).toEqual({
      row: 'te', affirmative: { text: '持って来て', reading: 'もってきて' }, negative: { text: '持って来なくて', reading: 'もってこなくて' },
    });
  });
  test('gives no table without a reading that ends in くる', () => {
    expect(conjugate('vk', '来る', null)).toBeNull();
    expect(conjugate('vk', '来る', 'きたる')).toBeNull();
  });
});

describe('a reading that does not fit the written form', () => {
  test('gives no table when the kana before 来る are not in the reading', () => {
    expect(conjugate('vk', 'あったま来る', 'あたまにくる')).toBeNull();
  });
  test('keeps the table of a 来る word whose reading fits', () => {
    expect(conjugate('vk', '頭に来る', 'あたまにくる')![0]).toEqual({
      row: 'plain', affirmative: { text: '頭に来る', reading: 'あたまにくる' }, negative: { text: '頭に来ない', reading: 'あたまにこない' },
    });
    expect(conjugate('vk', '持って来る', 'もってくる')).toHaveLength(11);
    // Katakana in the form, hiragana in the reading.
    expect(conjugate('vk', 'ピンと来る', 'ぴんとくる')).toHaveLength(11);
    expect(conjugate('vk', '来る', 'くる')).toHaveLength(11);
  });
  test('checks an いい-adjective written with kanji the same way, for both endings', () => {
    expect(conjugate('adj-ix', '気持ち良い', 'きもちいい')).toHaveLength(5);
    expect(conjugate('adj-ix', '気持ち良い', 'きぶんいい')).toBeNull();
    expect(conjugate('adj-ix', '気持ち良い', 'きもちよい')).toHaveLength(5);
    expect(conjugate('adj-ix', '気持ち良い', 'きぶんよい')).toBeNull();
    expect(conjugate('adj-ix', '格好良い', 'かっこいい')).toHaveLength(5);
  });
});

describe('verbs with rows left out', () => {
  test('する after が or を has no Potential row', () => {
    expect(rows('vs-i', '気がする')).toEqual(VERB.filter((r) => r !== 'potential'));
    expect(rows('vs-i', '買い物をする')).toEqual(VERB.filter((r) => r !== 'potential'));
    expect(cells('vs-i', '気がする')).toBe('気がする/気がしない 気がします/気がしません 気がした/気がしなかった 気がして/気がしなくて 気がされる/気がされない 気がさせる/気がさせない 気がさせられる/気がさせられない 気がしよう/ 気がすれば/気がしなければ 気がしろ/気がするな');
  });
  test('ある', () => {
    expect(rows('v5r-i', 'ある')).toEqual(SEVEN);
    expect(cells('v5r-i', 'ある')).toBe('ある/ない あります/ありません あった/なかった あって/なくて あろう/ あれば/なければ あれ/あるな');
    expect(cells('v5r-i', '気がある')).toBe('気がある/気がない 気があります/気がありません 気があった/気がなかった 気があって/気がなくて 気があろう/ 気があれば/気がなければ 気があれ/気があるな');
  });
  test('いらっしゃる and its like', () => {
    expect(rows('v5aru', 'いらっしゃる')).toEqual(SEVEN);
    expect(cells('v5aru', 'いらっしゃる')).toBe('いらっしゃる/いらっしゃらない いらっしゃいます/いらっしゃいません いらっしゃった/いらっしゃらなかった いらっしゃって/いらっしゃらなくて いらっしゃろう/ いらっしゃれば/いらっしゃらなければ いらっしゃい/いらっしゃるな');
    expect(cells('v5aru', 'くださる')).toBe('くださる/くださらない くださいます/くださいません くださった/くださらなかった くださって/くださらなくて くださろう/ くだされば/くださらなければ ください/くださるな');
  });
});

describe('adjectives', () => {
  const ADJ = ['plain', 'past', 'te', 'ba', 'adverb'];
  test.each<[FormsClass, string, string]>([
    ['adj-i', '高い', '高い/高くない 高かった/高くなかった 高くて/高くなくて 高ければ/高くなければ 高く/'],
    // An い-adjective that ends in いい by chance is regular.
    ['adj-i', 'かわいい', 'かわいい/かわいくない かわいかった/かわいくなかった かわいくて/かわいくなくて かわいければ/かわいくなければ かわいく/'],
    ['adj-ix', 'いい', 'いい/よくない よかった/よくなかった よくて/よくなくて よければ/よくなければ よく/'],
    ['adj-ix', 'かっこいい', 'かっこいい/かっこよくない かっこよかった/かっこよくなかった かっこよくて/かっこよくなくて かっこよければ/かっこよくなければ かっこよく/'],
    ['adj-ix', '心地よい', '心地よい/心地よくない 心地よかった/心地よくなかった 心地よくて/心地よくなくて 心地よければ/心地よくなければ 心地よく/'],
  ])('%s %s', (cls, form, expected) => {
    expect(cells(cls, form)).toBe(expected);
    expect(rows(cls, form)).toEqual(ADJ);
    expect(readings(cls, form)).toBe('/ / / / /');
  });
  test('良い read いい: the writing is regular and the reading changes', () => {
    expect(cells('adj-ix', '良い', 'いい')).toBe('良い/良くない 良かった/良くなかった 良くて/良くなくて 良ければ/良くなければ 良く/');
    expect(readings('adj-ix', '良い', 'いい')).toBe('いい/よくない よかった/よくなかった よくて/よくなくて よければ/よくなければ よく/');
    expect(readings('adj-ix', 'かっこ良い', 'かっこいい')).toBe('かっこいい/かっこよくない かっこよかった/かっこよくなかった かっこよくて/かっこよくなくて かっこよければ/かっこよくなければ かっこよく/');
  });
  test('良い read よい: the plain table, with no readings', () => {
    expect(cells('adj-ix', '良い', 'よい')).toBe('良い/良くない 良かった/良くなかった 良くて/良くなくて 良ければ/良くなければ 良く/');
    expect(readings('adj-ix', '良い', 'よい')).toBe('/ / / / /');
  });
  test('良い with no reading gets no table', () => expect(conjugate('adj-ix', '良い', null)).toBeNull());
  test('な-adjectives', () => {
    expect(rows('adj-na', '静か')).toEqual(['plain', 'past', 'te', 'nara', 'adverb']);
    expect(cells('adj-na', '静か')).toBe('静かだ/静かじゃない 静かだった/静かじゃなかった 静かで/静かじゃなくて 静かなら/静かじゃなければ 静かに/');
  });
});

describe('no table', () => {
  test.each<Args>([
    // The form does not end the way its class does (§6.1 rule 3).
    ['v5k', '書き'], ['v1', '食べ'], ['adj-i', '静か'], ['vs-i', '為る'], ['vk', '來る', 'くる'], ['v5u', '買'],
    // Words the rules do not fit (§6.1 rule 4).
    ['v5r', 'ござる'], ['v5r', '御座る', 'ござる'],
    ['v5r-i', '有る', 'ある'], ['v5r-i', '在る', 'ある'], ['v5r-i', 'つつある'],
    ['v5k-s', 'ゆく'], ['v5k-s', 'もってゆく'],
    ['adj-i', '食いつきがいい'], ['adj-i', '仲のいい'], ['adj-i', 'どうでもいい'], ['adj-i', 'それはいい'],
    // 行く words the dictionary files under plain v5k: 行いた would be wrong.
    ['v5k', '置きに行く'], ['v5k', 'おきにいく'], ['v5k', 'はかが行く'], ['v5k', 'はかがゆく'], ['v5k', '征く'], ['v5k', '往く'], ['v5k', '逝く'], ['v5k', 'ゆく'],
    // v5u-s is only the 問う kind, in kanji: たまう, たもう and たゆとう do not follow it.
    ['v5u-s', '与えたまう'], ['v5u-s', '与え給う'], ['v5u-s', '給う'], ['v5u-s', '賜う'], ['v5u-s', 'たもう'], ['v5u-s', '揺蕩う'], ['v5u-s', '猶予う'], ['v5u-s', 'たゆとう'], ['v5u-s', 'とう'], ['v5u-s', 'こう'],
    // のたもう is a sound-changed のたまう.
    ['v5u', 'のたもう'],
  ])('%s %s', (cls, form, reading) => expect(conjugate(cls, form, reading ?? null)).toBeNull());
});

test('the words next to those exclusions keep their tables', () => {
  expect(conjugate('v5u-s', '請う', null)![3]).toEqual({ row: 'te', affirmative: { text: '請うて', reading: null }, negative: { text: '請わなくて', reading: null } });
  expect(conjugate('v5u-s', '罪に問う', null)![2].affirmative.text).toBe('罪に問うた');
  for (const form of ['訪う', '乞う', '恋う']) expect(conjugate('v5u-s', form, null)).toHaveLength(11);
  expect(conjugate('v5k', '聞く', null)![2].affirmative.text).toBe('聞いた');
  expect(conjugate('v5k', 'きく', null)![2].affirmative.text).toBe('きいた');
  expect(conjugate('v5k-s', '置いて行く', null)![2].affirmative.text).toBe('置いて行った');
  expect(conjugate('v5k-s', 'いく', null)![2].affirmative.text).toBe('いった');
  expect(conjugate('v5u', 'おもう', null)![2].affirmative.text).toBe('おもった');
  expect(conjugate('v5u', 'のたまう', null)![2].affirmative.text).toBe('のたまった');
});

describe('wordForms', () => {
  const input = (over: Partial<FormsInput>): FormsInput =>
    ({ noted: over.form ?? '', shortened: false, form: '', reading: null, senses: [], suruEntries: [], mayBePolite: false, ...over });
  const plain = (over: Partial<FormsInput>) => wordForms(input(over))?.[0].affirmative.text;

  test('a noun noted with する or します is a する-verb', () => {
    const suru = wordForms(input({ noted: '勉強する', shortened: true, form: '勉強', reading: 'べんきょう', senses: [['n', 'vs', 'vt']] }));
    expect(suru).toEqual(conjugate('vs-i', '勉強する', null));
    expect(wordForms(input({ noted: '勉強します', shortened: true, form: '勉強', senses: [['n', 'vs', 'vt']] }))).toEqual(suru);
  });
  test('a します note gets no table when the する verb has its own entry that is not a plain する-verb', () => {
    const noted = (suruEntries: string[][]) =>
      plain({ noted: '供します', shortened: true, form: '供', senses: [['n', 'vs']], suruEntries });
    expect(noted([['vs-s', 'vt']])).toBeUndefined();
    expect(noted([['vs-c']])).toBeUndefined();
    expect(noted([['exp']])).toBeUndefined();
    expect(noted([['vs-i'], ['vs-s']])).toBeUndefined();
    expect(noted([['vi', 'vs-i', 'vt']])).toBe('供する');
    expect(noted([])).toBe('供する');
    expect(wordForms(input({ noted: '供します', shortened: true, form: '供', suruEntries: [['vs-s']], senses: [['n', 'vs']] }))).toBeNull();
  });
  test('a します note that may be a polite す-verb gets no table', () => {
    const sugo = (over: Partial<FormsInput>) =>
      plain({ noted: 'すごします', shortened: true, form: 'すご', senses: [['n', 'vs']], ...over });
    expect(wordForms(input({ noted: 'すごします', shortened: true, form: 'すご', senses: [['n', 'vs']], mayBePolite: true }))).toBeNull();
    expect(sugo({ mayBePolite: false })).toBe('すごする');
    // Noted with する it cannot be a polite form.
    expect(sugo({ noted: 'すごする', mayBePolite: true })).toBe('すごする');
  });
  test('the same noun noted without する gets no table', () =>
    expect(wordForms(input({ form: '勉強', senses: [['n', 'vs', 'vt']] }))).toBeNull());
  test('a な-adjective noted with な is conjugated without it', () =>
    expect(plain({ noted: '静かな', shortened: true, form: '静か', senses: [['adj-na']] })).toBe('静かだ'));
  test('the class is the supported code of the first sense shown', () => {
    expect(plain({ form: '上手', senses: [['adj-na', 'n']] })).toBe('上手だ');
    expect(plain({ form: '元気', senses: [['n', 'adj-na'], ['n']] })).toBe('元気だ');
    expect(wordForms(input({ form: '気付く', senses: [['v5k', 'vi']] }))).toEqual(conjugate('v5k', '気付く', null));
  });
  test('a first sense with two supported classes gets no table', () => {
    expect(wordForms(input({ form: '勝つる', senses: [['v1', 'v5r']] }))).toBeNull();
    expect(wordForms(input({ form: '厭う', senses: [['v5u', 'v5u-s', 'vt']] }))).toBeNull();
    expect(plain({ form: '食べる', senses: [['v1', 'vt']] })).toBe('食べる');
  });
  test('a class met only in a later sense does not count', () =>
    expect(wordForms(input({ form: 'まだ', senses: [['adv'], ['adv'], ['adv'], ['adv'], ['adj-na']] }))).toBeNull());
  test('a word with vs-c among its senses gets no table, whatever its class', () => {
    expect(wordForms(input({ form: '愛す', senses: [['v5s', 'vs-c', 'vt']] }))).toBeNull();
    expect(wordForms(input({ form: '達す', senses: [['v5s'], ['vs-c']] }))).toBeNull();
  });
  test.each([['vs-s', '愛する'], ['vz', '信ずる'], ['v5uru', '得る'], ['v4r', '有る'], ['n', '紙'], ['adv', 'ゆっくり']])(
    'no table for %s', (code, form) => expect(wordForms(input({ form, senses: [[code]] }))).toBeNull());
  test('no table when there is no sense or the form does not fit the class', () => {
    expect(wordForms(input({ form: '書く', senses: [] }))).toBeNull();
    expect(wordForms(input({ form: '書き', senses: [['v5k']] }))).toBeNull();
  });
  test('the reading is passed on where a table needs one', () => {
    expect(wordForms(input({ form: '来る', reading: 'くる', senses: [['vk', 'vi']] }))![1].affirmative).toEqual({ text: '来ます', reading: 'きます' });
    expect(wordForms(input({ form: '来る', reading: null, senses: [['vk', 'vi']] }))).toBeNull();
  });
});
