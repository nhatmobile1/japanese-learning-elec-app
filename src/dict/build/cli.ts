import path from 'node:path';
import { buildReference, download } from './build.js';

const SWITCHES = ['--names', '--all-sentences', '--offline'];

const args = process.argv.slice(2);
if (args.some((arg) => !SWITCHES.includes(arg))) {
  console.error('usage: npm run dict:build -- [--names] [--all-sentences] [--offline]');
  process.exit(2);
}
const names = args.includes('--names');
const downloadsDir = path.resolve('dict-data/downloads');

try {
  if (!args.includes('--offline')) await download(downloadsDir, names);
  const { sources, bytes } = await buildReference({
    downloadsDir,
    outFile: path.resolve('dict-data/reference.db'),
    names,
    allSentences: args.includes('--all-sentences'),
  });
  for (const { name, date, records } of sources) {
    console.log(`${name}  ${date ?? 'no date'}  ${records.toLocaleString('en-US')} records`);
  }
  console.log(`reference.db  ${(bytes / 1_000_000).toFixed(1)} MB`);
} catch (err) {
  console.error((err as Error).message);
  process.exit(1);
}
