import { describe, expect, it } from "vitest";
import {
  filterByLetterCount,
  filterWordsByLetterCount,
  filterWordsByStartingLetter,
} from "../src/lib/wordnet/filter";
import type { Group } from "../src/lib/wordnet/lookup";

const groups: Group[] = [
  {
    synset: 0,
    pos: "n",
    category: 0,
    definition: "A sausage",
    synonyms: ["hot dog", "frank", "sausage"],
  },
  {
    synset: 1,
    pos: "v",
    category: 1,
    definition: "Move",
    synonyms: ["go"],
  },
];

describe("filterByLetterCount", () => {
  it("filters synonyms by letter count, ignoring whitespace, and omits empty groups", () => {
    expect(filterByLetterCount(groups, 6)).toEqual([
      { ...groups[0], synonyms: ["hot dog"] },
    ]);
  });

  it("returns all groups when no letter count is specified", () => {
    expect(filterByLetterCount(groups, 0)).toEqual(groups);
  });

  it("filters word candidates using the same letter-count rules", () => {
    const candidates = [{ word: "hot dog" }, { word: "frank" }];
    expect(filterWordsByLetterCount(candidates, 6)).toEqual([{ word: "hot dog" }]);
  });

  it("filters word candidates by starting letter without case sensitivity", () => {
    const candidates = [{ word: "Frank" }, { word: "sausage" }];
    expect(filterWordsByStartingLetter(candidates, "f")).toEqual([{ word: "Frank" }]);
  });

  it("returns all candidates when no starting letter is specified", () => {
    const candidates = [{ word: "frank" }, { word: "sausage" }];
    expect(filterWordsByStartingLetter(candidates, "")).toEqual(candidates);
  });
});
