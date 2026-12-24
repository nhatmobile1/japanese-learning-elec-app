/** The only two kinds of link the UI may open outside the app. Called from the main process. */
export function isAllowedExternal(url: string): boolean {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol === 'https:') return u.hostname === 'jisho.org';
  if (u.protocol === 'obsidian:') return u.hostname === 'open';
  return false;
}
