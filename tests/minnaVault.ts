import fs from 'node:fs';
import path from 'node:path';

/** Genki, Quartet and two Minna no Nihongo chapters that share words. */
export function makeMinnaVault(dir: string): void {
  const chapter = (rel: string, textbook: string, ch: string, lines: string[]) => {
    const file = path.join(dir, 'vocabulary', rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(
      file,
      `---\ntextbook: ${textbook}\nchapter: ${ch}\n---\n\n> [!example]+ Vocabulary\n` + lines.map((l) => `> -   ${l}\n`).join(''),
    );
  };
  chapter('genki/genki-l08.md', 'Genki 3rd Edition', 'L8', ['雨（あめ） - rain', '食べる（たべる） - to eat']);
  chapter('minna/minna-l06.md', 'Minna no Nihongo', 'L6', ['食べる（たべる） - eat', 'ナイフ - knife']);
  chapter('minna/minna-l31.md', 'Minna no Nihongo', 'L31', ['続ける（つづける） - continue']);
  chapter('quartet-1/quartet-l05.md', 'QUARTET I', 'L5', ['流れる（ながれる） - to flow', '続ける（つづける） - to continue']);
}
