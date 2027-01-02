import { extractReading, stripReadings } from '../lib/japanese.js';
import { parseVocabLine, SEP_RE } from '../parser/parseVocabLine.js';
import type { ParsedEntry, UnparsedLine } from '../parser/types.js';

export interface SongLine {
  ja: string;
  en: string | null;
}

export interface ParsedSong {
  /** The heading without its readings; the file name without .md when there is no heading. */
  title: string;
  /** The heading as typed, readings included; equal to title when there is none. */
  titleRuby: string;
  /** The whole title in kana, when the heading gives a reading for every kanji. */
  titleReading: string | null;
  /** As typed; may carry readings. */
  artist: string | null;
  stanzas: SongLine[][];
  entries: ParsedEntry[];
  unparsed: UnparsedLine[];
}

type Callout = 'lyrics' | 'vocab' | 'grammar' | 'unknown';

const CALLOUT: Record<string, Callout> = {
  quote: 'lyrics',
  example: 'vocab',
  tip: 'grammar',
};

const BULLET_RE = /^>([\s　]*)-[\s　]+(.*)$/;
// A bullet with nothing after it, as left when an editor strips trailing spaces.
const EMPTY_BULLET_RE = /^>[\s　]*-[\s　]*$/;
const TITLE_RE = /^#\s+(.+?)\s*$/;

function splitFrontmatter(lines: string[]): { artist: string | null; bodyStart: number } {
  const end = lines[0] === '---' ? lines.indexOf('---', 1) : -1;
  if (end === -1) return { artist: null, bodyStart: 0 };
  const found = lines.slice(1, end).find((l) => l.startsWith('artist:'));
  const value = found?.slice('artist:'.length).trim() ?? '';
  return { artist: value.replace(/^(["'])(.*)\1$/, '$2') || null, bodyStart: end + 1 };
}

/** One line of the sheet, kept as typed; `text` starts at its first sung character. */
function songLine(text: string): SongLine {
  const m = SEP_RE.exec(text);
  if (!m) return { ja: text.trimEnd(), en: null };
  const jaEnd = m.index + (m[0].startsWith('）') ? 1 : 0);
  return {
    ja: text.slice(0, jaEnd).trimEnd(),
    en: text.slice(m.index + m[0].length).trim() || null,
  };
}

export function parseSong(text: string, fileName: string): ParsedSong {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const { artist, bodyStart } = splitFrontmatter(lines);
  const body = lines.slice(bodyStart);

  const heading = body.map((l) => l.match(TITLE_RE)).find((m) => m !== null)?.[1] ?? '';
  const named = stripReadings(heading).trim();
  const title = named || fileName.replace(/\.md$/, '');
  const titleRuby = named ? heading : title;
  const titleReading = named && heading.includes('（') ? extractReading(heading) : null;

  const stanzas: SongLine[][] = [];
  const entries: ParsedEntry[] = [];
  const unparsed: UnparsedLine[] = [];
  let callout: Callout | null = null;
  let stanza: SongLine[] | null = null;
  let lyricIndent: number | null = null; // of the current callout's first lyric bullet
  let lastTop: ParsedEntry | null = null;

  const endCallout = (next: Callout | null) => {
    callout = next;
    stanza = null;
    lyricIndent = null;
    lastTop = null;
  };

  body.forEach((line, i) => {
    const lineNo = bodyStart + i + 1;
    const report = (reason: string) => unparsed.push({ line: lineNo, text: line, reason });

    const cm = line.match(/^>\s*\[!(\w+)\]/);
    if (cm) {
      endCallout(CALLOUT[cm[1].toLowerCase()] ?? 'unknown');
      return;
    }

    if (!line.startsWith('>')) {
      if (line.trim()) endCallout(null);
      else stanza = null;
      return;
    }

    if (!line.slice(1).trim()) {
      stanza = null;
      return;
    }

    if (callout === 'lyrics' && EMPTY_BULLET_RE.test(line)) return;

    const bm = line.match(BULLET_RE);
    if (!bm) {
      if (callout && callout !== 'unknown') report('non-bullet line in callout');
      return;
    }

    if (callout === 'unknown') {
      report('bullet in unknown callout');
      return;
    }
    if (!callout) {
      report('bullet outside any callout');
      return;
    }

    const [, indent, typed] = bm;
    const nested = indent.length > 2;

    if (callout === 'lyrics') {
      // A sheet indented throughout is not nested: only a bullet deeper than its callout's first is.
      if (nested && lyricIndent !== null && indent.length > lyricIndent) {
        report('nested bullet in lyrics');
        return;
      }
      if (!stanza) {
        stanza = [];
        stanzas.push(stanza);
      }
      stanza.push(songLine(typed));
      lyricIndent ??= indent.length;
      return;
    }

    const entry: ParsedEntry = {
      ...parseVocabLine(typed),
      raw: typed.trim(),
      kind: callout,
      sourceType: 'song',
      sourceRef: title,
      section: null,
      line: lineNo,
      children: [],
    };

    if (nested && lastTop) lastTop.children.push(entry);
    else {
      entries.push(entry);
      lastTop = entry;
    }
  });

  return { title, titleRuby, titleReading, artist, stanzas, entries, unparsed };
}
