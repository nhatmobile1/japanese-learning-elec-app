import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SLUG_RE } from '../grammar/load.js';
import { routeFile, type Route } from '../indexer.js';

/** What the watcher keeps current beside the index. */
export interface VaultPages {
  update(vaultPath: string, relPath: string): void;
  remove(relPath: string): void;
}

/** The vault folder each route reads, in any letter case. */
const FOLDER: Record<Route, string> = {
  lesson: 'lessons',
  textbook: 'vocabulary',
  grammar: 'grammar',
  song: 'songs',
};

/** `${prefix}-` + the lower-cased file name without .md when SLUG_RE fits it, else + the first 8 hex digits of sha1(fileName). */
export function pageSlug(prefix: string, fileName: string): string {
  const name = fileName.replace(/\.md$/i, '').toLowerCase();
  const id = SLUG_RE.test(name) ? name : createHash('sha1').update(fileName).digest('hex').slice(0, 8);
  return `${prefix}-${id}`;
}

/** The pages of one vault folder, held in memory: one for each of its own .md files. */
export abstract class PageStore<P extends { slug: string; file: string }> implements VaultPages {
  protected readonly pages = new Map<string, P>(); // by slug
  private readonly route: Route;
  private readonly prefix: string;
  private readonly tag: string; // starts each warning

  protected constructor(route: Route, prefix: string, tag: string) {
    this.route = route;
    this.prefix = prefix;
    this.tag = tag;
  }

  protected abstract build(text: string, file: string, slug: string): P;

  load(vaultPath: string): void {
    this.pages.clear();
    for (const dir of this.readDir(vaultPath)) {
      if (!dir.isDirectory() || dir.name.toLowerCase() !== FOLDER[this.route]) continue;
      for (const entry of this.readDir(path.join(vaultPath, dir.name))) {
        if (!entry.isDirectory()) this.update(vaultPath, `${dir.name}/${entry.name}`);
      }
    }
  }

  update(vaultPath: string, relPath: string): void {
    const file = relPath.split(path.sep).join('/');
    if (!this.isPage(file)) return;
    let text: string;
    try {
      text = fs.readFileSync(path.join(vaultPath, file), 'utf8');
    } catch (err) {
      console.warn(`${this.tag} failed to read ${file}: ${String(err)}`);
      return;
    }

    const fileName = path.posix.basename(file);
    const slug = pageSlug(this.prefix, fileName);
    const held = this.pages.get(slug);
    // A path differing only in letter case is the same file, renamed.
    if (held && held.file.toLowerCase() !== file.toLowerCase()) {
      // The file that sorts first keeps the slug, whatever order they arrive in.
      const first = path.posix.basename(held.file) < fileName;
      const [winner, loser] = first ? [held.file, file] : [file, held.file];
      console.warn(`${this.tag} skipping ${loser}: ${winner} already has the slug ${slug}`);
      if (first) return;
    }

    this.pages.set(slug, this.build(text, file, slug));
  }

  remove(relPath: string): void {
    // Exact match: after a case-only rename, the old path must not drop the new page.
    const target = relPath.split(path.sep).join('/');
    for (const page of this.pages.values()) {
      if (page.file === target) this.pages.delete(page.slug);
    }
  }

  get(slug: string): P | null {
    return this.pages.get(slug) ?? null;
  }

  /** A `.md` file directly in the folder, not hidden and not a draft. */
  private isPage(file: string): boolean {
    const [, name, ...deeper] = file.split('/');
    return routeFile(file) === this.route && !deeper.length && !/^[._]/.test(name) && name.endsWith('.md');
  }

  /** A folder that is not there just means there are no pages. */
  private readDir(dir: string): fs.Dirent[] {
    try {
      return fs.readdirSync(dir, { withFileTypes: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.warn(`${this.tag} failed to read ${dir}: ${String(err)}`);
      return [];
    }
  }
}
