/** The one place that opens URLs outside the app (Jisho in the browser, notes in Obsidian). */
export function openExternal(url: string): void {
  if (window.desktop) window.desktop.openExternal(url);
  else window.open(url, '_blank', 'noopener');
}
