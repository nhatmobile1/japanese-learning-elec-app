/** Remembers which dictionary entry the owner picked for a word that fits several. A file that cannot be read is never overwritten. */
import fs from 'node:fs';
import path from 'node:path';

type Choices = Map<string, number | null>;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Throws when `text` is not a version 1 choices file. */
function parseChoices(text: string): Choices {
  const data: unknown = JSON.parse(text);
  if (!isPlainObject(data) || data.version !== 1 || !isPlainObject(data.choices)) {
    throw new Error('it is not a version 1 choices file');
  }
  const choices = Object.entries(data.choices);
  if (!choices.every(([, entry]) => entry === null || (Number.isSafeInteger(entry) && (entry as number) > 0))) {
    throw new Error('it holds a choice that is not an entry number');
  }
  return new Map(choices as [string, number | null][]);
}

export class ChoiceStore {
  private choices: Choices = new Map();
  private usable = true;
  private changes = 0;

  constructor(
    private readonly file: string,
    warn: (message: string) => void = console.warn,
  ) {
    try {
      this.choices = parseChoices(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return;
      this.usable = false;
      warn(`choices file ${file} cannot be used and is left as it is (${(err as Error).message})`);
    }
  }

  /** False when the file exists but could not be read as version 1. */
  get writable(): boolean {
    return this.usable;
  }

  /** Starts at 0; rises by one with every successful `set`. */
  get version(): number {
    return this.changes;
  }

  /** undefined = nothing saved, null = "none of these", a number = an entry number. */
  get(normTerm: string): number | null | undefined {
    return this.choices.get(normTerm);
  }

  /** Throws when not writable or when the file cannot be written; the store's memory then stays as it was. */
  set(normTerm: string, entry: number | null): void {
    if (!this.usable) throw new Error(`choices file ${this.file} cannot be written over`);
    const next = new Map(this.choices).set(normTerm, entry);
    const folder = path.dirname(this.file);
    const temporary = path.join(folder, `${path.basename(this.file)}.${process.pid}.tmp`);
    fs.mkdirSync(folder, { recursive: true });
    try {
      fs.writeFileSync(temporary, JSON.stringify({ version: 1, choices: Object.fromEntries(next) }, null, 2));
      fs.renameSync(temporary, this.file);
    } catch (err) {
      fs.rmSync(temporary, { force: true });
      throw err;
    }
    this.choices = next;
    this.changes += 1;
  }
}
