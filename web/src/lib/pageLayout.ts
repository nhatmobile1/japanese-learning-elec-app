/** A part of a word page; `notes` is everything that comes from the owner's own notes. */
export type SectionKey = 'dictionary' | 'forms' | 'kanji' | 'notes';

/** Sections that stay together in one column (design §4). */
export interface PageGroup {
  key: 'a' | 'b' | 'c';
  sections: SectionKey[];
}

/** The groups of a word page, in reading order. `has` says which sections have something to show. */
export function pageGroups(has: Record<SectionKey, boolean>): PageGroup[] {
  // With kanji the forms sit under the dictionary; without, they take the kanji's place.
  const groups: PageGroup[] = [
    { key: 'a', sections: has.kanji ? ['dictionary', 'forms'] : ['dictionary'] },
    { key: 'b', sections: has.kanji ? ['kanji'] : ['forms'] },
    { key: 'c', sections: ['notes'] },
  ];
  return groups
    .map((g) => ({ ...g, sections: g.sections.filter((s) => has[s]) }))
    .filter((g) => g.sections.length > 0);
}
