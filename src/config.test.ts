import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadConfig } from './config.js';

describe('loadConfig', () => {
  test('defaults when env and file are empty', () => {
    const c = loadConfig({});
    expect(c.port).toBe(3456);
    expect(c.host).toBe('127.0.0.1');
    expect(c.dbPath).toBe('data/vocab.db');
    expect(c.webDistPath).toBe('./web/dist');
    // The grammar data lives in this repo; no path outside it is ever a default.
    expect(c.grammarDataPath).toBe('./grammar-data');
    expect(c.grammarFallbackPath).toBeNull();
  });

  test('the bundled grammar copy is the default when the shell names it', () => {
    const c = loadConfig({ GRAMMAR_FALLBACK_PATH: '/app/Resources/grammar-data' });
    expect(c.grammarDataPath).toBe('/app/Resources/grammar-data');
    expect(c.grammarFallbackPath).toBe('/app/Resources/grammar-data');
  });

  test('a configured grammar path wins: env beats file, file beats the bundled copy', () => {
    const bundled = { GRAMMAR_FALLBACK_PATH: '/app/Resources/grammar-data' };
    expect(loadConfig(bundled, { grammarDataPath: '/from/file' }).grammarDataPath).toBe('/from/file');
    expect(
      loadConfig({ ...bundled, GRAMMAR_DATA_PATH: '/from/env' }, { grammarDataPath: '/from/file' })
        .grammarDataPath,
    ).toBe('/from/env');
    // The bundled copy stays available as the fallback when the configured path is missing.
    expect(loadConfig(bundled, { grammarDataPath: '/from/file' }).grammarFallbackPath).toBe(
      '/app/Resources/grammar-data',
    );
  });

  test('file config beats defaults, env beats file', () => {
    const c = loadConfig(
      { PORT: '4000' },
      { port: 3999, vaultPath: '/tmp/vault-from-file' },
    );
    expect(c.port).toBe(4000);
    expect(c.vaultPath).toBe('/tmp/vault-from-file');
  });

  test('APP_DATA_DIR moves the default dbPath into the data dir', () => {
    const c = loadConfig({ APP_DATA_DIR: '/tmp/appdata' });
    expect(c.dbPath).toBe(path.join('/tmp/appdata', 'vocab.db'));
  });

  test('readFileConfig-equivalent: config singleton tolerates a missing file', async () => {
    // config.ts must not throw at import time when APP_DATA_DIR has no config.json
    const mod = await import('./config.js');
    expect(mod.config.port).toBeTypeOf('number');
  });

  test('env GRAMMAR_FALLBACK_PATH and WEB_DIST are honored', () => {
    const c = loadConfig({ GRAMMAR_FALLBACK_PATH: '/tmp/gd', WEB_DIST: '/tmp/dist' });
    expect(c.grammarFallbackPath).toBe('/tmp/gd');
    expect(c.webDistPath).toBe('/tmp/dist');
  });

  test('malformed config.json is ignored, not fatal', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cfg-'));
    fs.writeFileSync(path.join(dir, 'config.json'), '{not json');
    const c = loadConfig({ APP_DATA_DIR: dir });
    expect(c.port).toBe(3456);
  });

  test('dictionary defaults', () => {
    expect(loadConfig({})).toMatchObject({
      dictPath: './dict-data/reference.db',
      dictFallbackPath: null,
      dictChoicesPath: 'data/dictionary-choices.json',
    });
  });

  test('a configured dictionary path wins: env beats file, file beats the bundled copy', () => {
    const bundled = { DICT_FALLBACK_PATH: '/app/Resources/dict-data/reference.db' };
    expect(loadConfig(bundled)).toMatchObject({
      dictPath: bundled.DICT_FALLBACK_PATH,
      dictFallbackPath: bundled.DICT_FALLBACK_PATH,
    });
    expect(loadConfig(bundled, { dictPath: '/from/file.db' }).dictPath).toBe('/from/file.db');
    expect(loadConfig({ ...bundled, DICT_PATH: '/from/env.db' }, { dictPath: '/from/file.db' }).dictPath).toBe(
      '/from/env.db',
    );
  });

  test('the choices file sits in the data dir unless a path is configured', () => {
    const appData = { APP_DATA_DIR: '/tmp/appdata' };
    expect(loadConfig(appData).dictChoicesPath).toBe(path.join('/tmp/appdata', 'dictionary-choices.json'));
    expect(loadConfig(appData, { dictChoicesPath: '/f.json' }).dictChoicesPath).toBe('/f.json');
    expect(loadConfig({ DICT_CHOICES_PATH: '/e.json' }, { dictChoicesPath: '/f.json' }).dictChoicesPath).toBe(
      '/e.json',
    );
  });
});
