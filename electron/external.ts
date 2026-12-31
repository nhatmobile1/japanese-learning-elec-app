/** Jisho, and the sites the dictionary acknowledgements in Settings link to. Matched exactly. */
const WEB_HOSTS = new Set(['jisho.org', 'www.edrdg.org', 'tatoeba.org', 'www.kanji.org']);

/**
 * The only links the UI may open outside the app (https pages on the listed hosts, and
 * obsidian://open), normalised: the string handed back is the one to open, so the checked
 * string is the opened string. Null when not allowed. Called from the main process.
 */
export function safeExternalUrl(url: string): string | null {
  // WHATWG reads "\" as "/" in https URLs; refuse it rather than reason about the rewrite.
  if (url.includes('\\')) return null;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.username || u.password || u.port) return null;
  if (u.protocol === 'https:' && WEB_HOSTS.has(u.hostname)) return u.href;
  if (u.protocol === 'obsidian:' && u.hostname === 'open' && u.pathname === '') return u.href;
  return null;
}

export function isAllowedExternal(url: string): boolean {
  return safeExternalUrl(url) !== null;
}

/**
 * Whether the main window may follow a navigation from the page it shows to `targetUrl`: only to
 * the app's own page (http, same origin), so a reload still works. Anything else, a dropped file,
 * another site, any file: page (the diagnostic screen included), is refused.
 */
export function isSameAppPage(currentUrl: string, targetUrl: string): boolean {
  let cur: URL;
  let target: URL;
  try {
    cur = new URL(currentUrl);
    target = new URL(targetUrl);
  } catch {
    return false;
  }
  return cur.protocol === 'http:' && target.protocol === 'http:' && cur.origin === target.origin;
}
