/**
 * Makes a small vault and dictionary file for looking at the word page by hand:
 * `npx tsx tests/makeDictSandbox.ts <dir>` writes `<dir>/vault` and `<dir>/reference.db`.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { makeDictVault, makeFixtureReference } from './dictFixture.js';

async function main(dir: string | undefined): Promise<void> {
  if (!dir) {
    console.error('usage: npx tsx tests/makeDictSandbox.ts <dir>');
    process.exit(2);
  }
  const root = path.resolve(dir);
  const vault = path.join(root, 'vault');
  makeDictVault(vault);
  console.log(vault);
  console.log(await makeFixtureReference(root));
}

// Only when run as a script, never when imported.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv[2]);
