import fs from 'node:fs';
import path from 'node:path';

// A made-up song note. The reading of the first vocabulary word is invented, so that it
// differs from the one the fixture vault's Genki file gives.
export const SONG = `---
tags: [japanese, song]
artist: うたう人（ひと）
---

# 雨（あめ）の日（ひ）

> [!quote]+ Lyrics
> -   雨（あめ）が　ふーうって　いるよ - The rain is falling
> -   まど の　そとを見ている - I am looking out of the window
>
> -   かさ を　わすーれた - I forgot my umbrella

> [!example]+ Vocabulary
> -   雨（あま）- rain (as sung)
> -   忘れる（わすれる）- to forget
>     -   かさを忘（わす）れた - I forgot my umbrella
> -   流れる（ながれる）- to drift

> [!tip]+ Grammar & Patterns
> -   〜ている - is doing
`;

export const SONG_TITLE = '雨の日';
export const SONG_FILE = 'Songs/rainy-day.md';

export function makeSongVault(dir: string): void {
  const file = path.join(dir, SONG_FILE);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, SONG);
}
