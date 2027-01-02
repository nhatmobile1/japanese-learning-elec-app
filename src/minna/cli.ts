/** `npm run minna:import`: opens the files, runs the tool, and writes into the --out folder only. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { openReference } from '../dict/reference.js';
import { matchOf, referenceDictionary } from './dictionary.js';
import { loadNoteWords } from './notes.js';
import { run } from './run.js';
import { readDecisions, readSource } from './source.js';

const USAGE = 'usage: npm run minna:import -- --source <minna-no-ds.yaml> --out <folder> [--notes <copy of the index>] [--reference <reference.db>]';

function usage(): never {
  console.error(USAGE);
  process.exit(2);
}

function readArgs() {
  try {
    const { values } = parseArgs({
      options: { source: { type: 'string' }, out: { type: 'string' }, notes: { type: 'string' }, reference: { type: 'string' } },
    });
    const { source, out, notes, reference = 'dict-data/reference.db' } = values;
    return source && out ? { source, out, notes, reference } : usage();
  } catch {
    return usage();
  }
}

/** The app's own index lives under Application Support; the tool reads only a copy of it. */
function refuseLiveIndex(notes: string): void {
  // The native call gives the real path, through links and in the case the disk has.
  const support = path.join(os.homedir(), 'Library/Application Support');
  if (!fs.existsSync(support)) return;
  const inside = path.relative(fs.realpathSync.native(support), fs.realpathSync.native(notes));
  if (!inside.startsWith('..')) throw new Error(`${notes} is under Library/Application Support: give a copy of the index`);
}

const args = readArgs();

try {
  if (fs.existsSync(args.out) && (!fs.statSync(args.out).isDirectory() || fs.readdirSync(args.out).length > 0)) {
    throw new Error(`${args.out} exists and is not an empty folder`);
  }
  if (args.notes) refuseLiveIndex(args.notes);

  const { version, entries } = readSource(args.source);
  const table = readDecisions(fileURLToPath(new URL('./decisions.json', import.meta.url)));
  if (table.version.split('.')[0] !== version.split('.')[0]) {
    throw new Error(`the decisions table is for version ${table.version} of the source, not ${version}`);
  }

  const reference = openReference(args.reference, null, console.error);
  if (!reference) throw new Error('the dictionary file is needed: build it with npm run dict:build');
  const { files, report } = run({
    entries,
    decisions: table.decisions,
    dict: referenceDictionary(reference),
    sourceVersion: version,
    notes: args.notes ? loadNoteWords(args.notes, reference) : null,
    matchOf: (line) => matchOf(reference, line),
  });
  reference.close();
  if (report.readBackProblems.length) {
    throw new Error(`the app would read ${report.readBackProblems.length} differently:\n${report.readBackProblems.join('\n')}`);
  }

  files.set('report.json', `${JSON.stringify(report, null, 2)}\n`);
  for (const [name, content] of files) {
    const file = path.join(args.out, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, { flag: 'wx' });
  }

  console.log(`${report.secondEdition} second-edition entries of MinnaNoDS ${version}`);
  console.log(`${report.notImported} not imported, ${report.leftOut} left out, ${report.vocabularyEntries} vocabulary entries (${report.vocabularyLines} lines)`);
  console.log(`${report.changedSpellings.length} changed spellings`);
  if (!args.notes) console.log('spelling not matched to the notes');
  console.log(`written to ${args.out}`);
  console.log("next: rebuild the app if it predates Minna no Nihongo, copy the minna folder into the vault's vocabulary folder, then restart the app");
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
