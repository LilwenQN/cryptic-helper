import type { Group } from "./lookup";

export function filterByLetterCount(groups: Group[], letterCount: number): Group[] {
  if (letterCount <= 0) return groups;

  return groups.flatMap((group) => {
    const synonyms = group.synonyms.filter(
      (synonym) => synonym.replace(/\s/g, "").length === letterCount,
    );
    return synonyms.length > 0 ? [{ ...group, synonyms }] : [];
  });
}
