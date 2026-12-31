import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ChoiceStore } from './choices.js';

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dict-choices-'));
  file = path.join(dir, 'dictionary-choices.json');
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

const saved = () => JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;

describe('ChoiceStore', () => {
  test('starts empty when there is no file, and reading creates none', () => {
    const warn = vi.fn();
    const store = new ChoiceStore(file, warn);
    expect(store.writable).toBe(true);
    expect(store.version).toBe(0);
    expect(store.get('かみ')).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    expect(fs.existsSync(file)).toBe(false);
  });

  test('keeps an entry number and "none of these" for the next run', () => {
    const store = new ChoiceStore(file);
    store.set('かみ', 1000030);
    store.set('辛い', null);
    expect(store.version).toBe(2);
    expect(saved()).toEqual({ version: 1, choices: { かみ: 1000030, 辛い: null } });
    const again = new ChoiceStore(file);
    expect(again.get('かみ')).toBe(1000030);
    expect(again.get('辛い')).toBeNull();
    expect(fs.readdirSync(dir)).toEqual(['dictionary-choices.json']);
  });

  test('keeps the choice for a word the app does not know', () => {
    fs.writeFileSync(file, JSON.stringify({ version: 1, choices: { 'gone word': 5 } }));
    new ChoiceStore(file).set('かみ', 1000030);
    expect(saved()).toEqual({ version: 1, choices: { 'gone word': 5, かみ: 1000030 } });
  });

  test('creates the folder of the file', () => {
    file = path.join(dir, 'not', 'yet', 'choices.json');
    new ChoiceStore(file).set('かみ', 1000030);
    expect(saved()).toEqual({ version: 1, choices: { かみ: 1000030 } });
  });

  test.each([
    '{not json',
    '[]',
    '{"choices":{}}',
    '{"version":2,"choices":{}}',
    '{"version":1,"choices":[]}',
    '{"version":1,"choices":{"かみ":"1000030"}}',
    '{"version":1,"choices":{"かみ":-1}}',
  ])('leaves a file holding %s alone', (text) => {
    fs.writeFileSync(file, text);
    const before = fs.readFileSync(file);
    const warn = vi.fn();
    const store = new ChoiceStore(file, warn);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain(file);
    expect(store.writable).toBe(false);
    expect(store.get('かみ')).toBeUndefined();
    expect(() => store.set('かみ', 1000030)).toThrow(file);
    expect(store.version).toBe(0);
    expect(fs.readFileSync(file)).toEqual(before);
  });

  test('remembers nothing new when the folder cannot be written', () => {
    const store = new ChoiceStore(file);
    store.set('かみ', 1000030);
    fs.chmodSync(dir, 0o500);
    try {
      expect(() => store.set('かみ', 1000040)).toThrow('EACCES');
    } finally {
      fs.chmodSync(dir, 0o700);
    }
    expect(store.get('かみ')).toBe(1000030);
    expect(store.version).toBe(1);
  });

  test('removes the temporary file when it cannot replace the real one', () => {
    const store = new ChoiceStore(file);
    fs.mkdirSync(file);
    expect(() => store.set('かみ', 1000030)).toThrow();
    expect(store.get('かみ')).toBeUndefined();
    expect(store.version).toBe(0);
    expect(fs.readdirSync(dir)).toEqual(['dictionary-choices.json']);
  });
});
