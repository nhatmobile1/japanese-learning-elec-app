/** Lists the vocabulary words that wait for the owner to pick a dictionary entry. */
import type { DatabaseSync } from 'node:sqlite';
import type { ChoiceStore } from './choices.js';
import { matchWord, type OwnWord } from './match.js';
import type { Reference } from './reference.js';

export class ReviewIndex {
  private found: { stamp: string; terms: string[] } | null = null;

  /** `order` is the SQL order of the list, over the columns of `words`. */
  constructor(
    private readonly db: DatabaseSync,
    private readonly ref: Reference,
    private readonly choices: ChoiceStore | null,
    private readonly order: string,
  ) {}

  /** The `norm_term`s of the ambiguous words. Matched again only after the index or a choice has changed. */
  terms(): string[] {
    const stamp = this.stamp();
    if (this.found?.stamp !== stamp) this.found = { stamp, terms: this.findTerms() };
    return this.found.terms;
  }

  /** Every index write goes through this connection, so its change count moves whenever the notes are indexed again. */
  private stamp(): string {
    const { n } = this.db.prepare('SELECT total_changes() AS n').get() as { n: number };
    return `${n}:${this.choices?.version ?? 0}`;
  }

  private findTerms(): string[] {
    const words = this.db
      .prepare(`SELECT norm_term, term, reading, gloss FROM words WHERE kind = 'vocab' ORDER BY ${this.order}`)
      .all() as unknown as (OwnWord & { norm_term: string })[];
    return words
      .filter((w) => matchWord(this.ref, w, this.choices?.get(w.norm_term)).outcome === 'ambiguous')
      .map((w) => w.norm_term);
  }
}
