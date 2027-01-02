import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { readDecisions, readSource } from './source.js';

let dir: string;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'minna-source-'));
});
afterAll(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const write = (name: string, text: string) => {
  const file = path.join(dir, name);
  fs.writeFileSync(file, text);
  return file;
};

const body = `---

languages:
  en: "English"
  fr: "Français"

lessons: [
  {key: "lesson-01", id: 1},
  {key: "lesson-02", id: 2},
]

lesson-01:
  - id: [1, 1]
    edition: [1, 2]
    kanji: ~
    kana: "ねこ"
    romaji: "neko"
    meaning: {
      en: " cat ",
      fr: "chat",
    }

  - id: [1, 2]
    edition: [2]
    kanji: "新聞"
    kana: "しんぶん"
    romaji: "shinbun"
    meaning: {
      en: "newspaper",
      fr: "journal",
    }

lesson-02:
  - id: [2, 1]
    edition: [1]
    kanji: ~
    kana: "いぬ"
    romaji: "inu"
    meaning: {
      en: "dog",
      fr: "chien",
    }
`;

test('every entry of every lesson in order, without romaji or French', () => {
  const file = write('ok.yaml', `# MinnaNoDS\n#\n# Version : 1.1.2\n${body}`);
  expect(readSource(file)).toStrictEqual({
    version: '1.1.2',
    entries: [
      { id: [1, 1], edition: [1, 2], kanji: null, kana: 'ねこ', en: 'cat' },
      { id: [1, 2], edition: [2], kanji: '新聞', kana: 'しんぶん', en: 'newspaper' },
      { id: [2, 1], edition: [1], kanji: null, kana: 'いぬ', en: 'dog' },
    ],
  });
});

test('another major version or no version line is refused', () => {
  expect(() => readSource(write('two.yaml', `# Version : 2.0.0\n${body}`))).toThrow(/2\.0\.0/);
  expect(() => readSource(write('none.yaml', body))).toThrow(/version/i);
});

test('the decisions table of the repository', () => {
  const { version, decisions } = readDecisions(path.join(import.meta.dirname, 'decisions.json'));
  expect(version).toBe('1.1.2');
  expect(decisions.filter((row) => !row.id || !row.source)).toEqual([]);
  expect(new Set(decisions.map((row) => row.id.join('-'))).size).toBe(decisions.length);
  expect(decisions.filter((row) => row.leftOut === 'name')).toHaveLength(114);
  expect(decisions.filter((row) => row.leftOut === 'low use')).toHaveLength(11);
});
