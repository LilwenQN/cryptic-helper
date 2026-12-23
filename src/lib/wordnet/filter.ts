import type { Group } from "./lookup";

export function matchesLetterCount(word: string, letterCount: number): boolean {
  return letterCount <= 0 || word.replace(/\s/g, "").length === letterCount;
}

export function filterWordsByLetterCount<T extends { word: string }>(
  words: T[],
  letterCount: number,
): T[] {
  return letterCount <= 0
    ? words
    : words.filter(({ word }) => matchesLetterCount(word, letterCount));
}

export function filterWordsByStartingLetter<T extends { word: string }>(
  words: T[],
  startingLetter: string,
): T[] {
  const letter = startingLetter.toLowerCase()
  return letter === ''
    ? words
    : words.filter(({ word }) => word.toLowerCase().startsWith(letter))
}

export function filterByLetterCount(groups: Group[], letterCount: number): Group[] {
  if (letterCount <= 0) return groups;

  return groups.flatMap((group) => {
    const synonyms = group.synonyms.filter((synonym) => matchesLetterCount(synonym, letterCount));
    return synonyms.length > 0 ? [{ ...group, synonyms }] : [];
  });
}
