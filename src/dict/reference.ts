/** Opens the reference file read-only and reads it (spec §5). A file that cannot be used never stops the app. */
import fs from 'node:fs';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import { unpackEntry, unpackKanji } from './pack.js';
import { REFERENCE_FORMAT, type DictEntry, type KanjiRecord, type ReferenceInfo } from './types.js';

export interface StoredLink { headword: string; reading: string | null; seq: number | null; checked: boolean; ja: string; en: string }

class WrongFormat extends Error {}

export class Reference {
  readonly file: string;
  readonly info: ReferenceInfo;
  private readonly db: DatabaseSync;
  private readonly byText: StatementSync;
  private readonly byFold: StatementSync;
  private readonly entryData: StatementSync;
  private readonly kanjiData: StatementSync;
  private readonly kanjiParts: StatementSync;
  private readonly headwordLinks: StatementSync;

  /** Throws when the file is not a reference database of this app's format. */
  constructor(file: string) {
    this.file = file;
    this.db = new DatabaseSync(file, { readOnly: true });
    try {
      const meta = new Map(
        this.db.prepare('SELECT key, value FROM meta').all().map((row) => [row.key as string, row.value as string]),
      );
      const format = meta.get('format');
      if (format !== String(REFERENCE_FORMAT)) {
        throw new WrongFormat(`has format number ${format}, and this app reads ${REFERENCE_FORMAT}`);
      }
      const builtAt = meta.get('built_at')!;
      const sources = JSON.parse(meta.get('sources')!) as ReferenceInfo['sources'];
      this.info = {
        builtAt,
        dataDate: sources.find((s) => s.name === 'JMdict')?.date ?? builtAt.slice(0, 10),
        sources,
        names: meta.get('names') === '1',
        allSentences: meta.get('all_sentences') === '1',
      };
      this.byText = this.db.prepare('SELECT seq FROM form WHERE text = ? AND kind = ? ORDER BY seq');
      this.byFold = this.db.prepare(
        "SELECT seq FROM form WHERE text = ? AND kind = 'r' UNION SELECT seq FROM form_fold WHERE fold = ? AND kind = 'r' ORDER BY seq",
      );
      this.entryData = this.db.prepare('SELECT data FROM entry WHERE seq = ?');
      this.kanjiData = this.db.prepare('SELECT data FROM kanji WHERE literal = ?');
      this.kanjiParts = this.db.prepare('SELECT display FROM kanji_part WHERE kanji = ? ORDER BY pos');
      this.headwordLinks = this.db.prepare(
        `SELECT l.headword, l.reading, l.seq, l.checked, s.ja, s.en
         FROM sentence_link l JOIN sentence s ON s.id = l.sentence
         WHERE l.headword = ? ORDER BY l.checked DESC, length(s.ja), s.id`,
      );
    } catch (err) {
      this.db.close();
      throw err;
    }
  }

  /** Exact text, ascending seq. */
  seqsByText(text: string, kind: 'k' | 'r'): number[] {
    return this.byText.all(text, kind).map((row) => row.seq as number);
  }

  /** Readings whose fold equals `fold`, ascending seq. */
  seqsByFoldedReading(fold: string): number[] {
    return this.byFold.all(fold, fold).map((row) => row.seq as number);
  }

  entry(seq: number): DictEntry | null {
    const row = this.entryData.get(seq);
    return row ? unpackEntry(seq, row.data as string) : null;
  }

  kanji(literal: string): KanjiRecord | null {
    const row = this.kanjiData.get(literal);
    return row ? unpackKanji(literal, row.data as string) : null;
  }

  /** The parts to display, in file order, repeats removed. */
  parts(literal: string): string[] {
    return [...new Set(this.kanjiParts.all(literal).map((row) => row.display as string))];
  }

  /** Best first, as the build orders them: checked, then the shorter sentence, then the earlier one. */
  links(headword: string): StoredLink[] {
    return this.headwordLinks.all(headword).map((row) => ({
      headword: row.headword as string,
      reading: row.reading as string | null,
      seq: row.seq as number | null,
      checked: row.checked === 1,
      ja: row.ja as string,
      en: row.en as string,
    }));
  }

  close(): void {
    this.db.close();
  }
}

/** The first usable file of `primary` and `fallback`, or null. Each file passed over is warned about. */
export function openReference(
  primary: string,
  fallback: string | null,
  warn: (message: string) => void = console.warn,
): Reference | null {
  for (const file of new Set([primary, fallback])) {
    if (file === null) continue;
    if (!fs.existsSync(file)) {
      warn(`dictionary file ${file} is missing`);
      continue;
    }
    try {
      return new Reference(file);
    } catch (err) {
      const why = err instanceof WrongFormat ? err.message : `is not a reference database (${(err as Error).message})`;
      warn(`dictionary file ${file} ${why}`);
    }
  }
  return null;
}
