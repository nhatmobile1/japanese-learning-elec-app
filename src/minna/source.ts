import fs from 'node:fs';
import yaml from 'js-yaml';
import type { Decision, SourceEntry } from './types.js';

interface RawEntry {
  id: [number, number];
  edition: number[];
  kanji: string | null;
  kana: string;
  meaning: { en: string };
}

/**
 * Every entry of the MinnaNoDS file, lesson by lesson. Only the fields of
 * SourceEntry are taken: the file's romaji and French stay behind.
 */
export function readSource(file: string): { version: string; entries: SourceEntry[] } {
  const text = fs.readFileSync(file, 'utf8');
  // The version is only in a header comment, which the YAML loader drops.
  const version = /^#\s*Version\s*:\s*(\S+)/m.exec(text)?.[1];
  if (!version) throw new Error(`${file}: no version line in the header`);
  if (!version.startsWith('1.')) throw new Error(`${file}: version ${version} is not supported, only 1.x`);

  const data = yaml.load(text, { schema: yaml.CORE_SCHEMA }) as { lessons: { key: string }[] } & Record<string, unknown>;
  const entries = data.lessons.flatMap(({ key }) =>
    (data[key] as RawEntry[]).map(({ id, edition, kanji, kana, meaning }) => ({
      id,
      edition,
      kanji: kanji ?? null,
      kana,
      en: meaning.en.trim(),
    })),
  );
  return { version, entries };
}

/** The table of hand decisions, with the source version it was made from. */
export function readDecisions(file: string): { version: string; decisions: Decision[] } {
  const { source, decisions } = JSON.parse(fs.readFileSync(file, 'utf8')) as { source: { version: string }; decisions: Decision[] };
  return { version: source.version, decisions };
}
