import { describe, expect, it } from "vitest";
import {
  flatten,
  groupByKind,
  lookupExpanded,
  lookupRanked,
  lookupStrict,
  type BaseData,
  type FullData,
  type GraphData,
  type SenseResult,
} from "../src/lib/wordnet/lookup";

const baseData: BaseData = {
  synsets: [
    ["n", 0, "A feline", ["cat", "feline"]],
    ["n", 0, "A rodent", ["mouse", "rodent"]],
    ["v", 0, "Move quickly", ["run", "sprint"]],
    ["a", 1, "Giving off light", ["bright", "luminous"]],
  ],
  index: {
    cat: [0],
    mouse: [1],
    run: [2],
    bright: [3],
  },
  exc: {
    mice: ["mouse|n"],
  },
};

// One hypernym edge from synset 0 to synset 1.
const graphData: GraphData = {
  ...baseData,
  graph: {
    offsets: new Uint32Array([0, 1, 1, 1, 1]),
    edges: new Uint32Array([1, (255 << 8) | 255]),
  },
};

const fullData: FullData = {
  ...graphData,
  gloss: {
    offsets: new Uint32Array([0, 1, 3, 4, 5]),
    tokens: new Uint16Array([0, 0, 1, 0, 1]),
    vocabSize: 2,
  },
};

describe("lookupStrict", () => {
  it("normalizes case and whitespace and applies noun suffix rules", () => {
    expect(lookupStrict(baseData, "  CATS  ")).toEqual([
      {
        synset: 0,
        pos: "n",
        category: 0,
        definition: "A feline",
        synonyms: ["feline"],
      },
    ]);
  });

  it("resolves irregular forms", () => {
    expect(lookupStrict(baseData, "mice")[0].synonyms).toEqual(["rodent"]);
  });

  it("applies verb suffix rules", () => {
    expect(lookupStrict(baseData, "runs")[0].definition).toBe("Move quickly");
  });

  it("maps adjective satellites to adjective pos", () => {
    expect(lookupStrict(baseData, "brighter")[0].pos).toBe("a");
  });

  it("returns no groups for an unknown word", () => {
    expect(lookupStrict(baseData, "notaword")).toEqual([]);
  });
});

describe("lookupExpanded", () => {
  it("includes strict and graph-expanded candidates in sense results", () => {
    const [result] = lookupExpanded(graphData, "cat");

    expect(result).toMatchObject({
      synset: 0,
      pos: "n",
      category: 0,
      definition: "A feline",
    });
    expect(result.candidates).toContainEqual(
      expect.objectContaining({ word: "feline", score: 1, kind: "synonym", via: "synset", synset: 0 }),
    );
    expect(result.candidates).toContainEqual(
      expect.objectContaining({ word: "rodent", kind: "broader", via: "hypernym", synset: 1 }),
    );
  });

  it("can prune graph candidates below a score threshold", () => {
    const [result] = lookupExpanded(graphData, "cat", { minScore: 0.6 });

    expect(result.candidates.map((candidate) => candidate.word)).not.toContain("rodent");
  });
});

describe("lookupRanked", () => {
  it("adds graph and gloss scores to expanded candidates", () => {
    const [result] = lookupRanked(fullData, "cat");
    const feline = result.candidates.find((candidate) => candidate.word === "feline");
    const rodent = result.candidates.find((candidate) => candidate.word === "rodent");

    expect(feline).toMatchObject({ score: 1, graph: 1, gloss: 1 });
    expect(rodent).toMatchObject({ kind: "broader", graph: 0.5 });
    expect(rodent?.gloss).toBeGreaterThanOrEqual(0);
  });
});

describe("candidate helpers", () => {
  it("groups candidates by kind", () => {
    const candidates = [
      { word: "feline", score: 1, kind: "synonym" as const, via: "synset", synset: 0 },
      { word: "creature", score: 0.5, kind: "broader" as const, via: "hypernym", synset: 1 },
    ];

    const grouped = groupByKind(candidates);

    expect(grouped.synonym.map((candidate) => candidate.word)).toEqual(["feline"]);
    expect(grouped.broader.map((candidate) => candidate.word)).toEqual(["creature"]);
  });

  it("flattens sense candidates and discounts later senses", () => {
    const results: SenseResult[] = [
      {
        synset: 0,
        pos: "n",
        category: 0,
        definition: "First",
        candidates: [{ word: "cat", score: 1, kind: "synonym", via: "synset", synset: 0 }],
      },
      {
        synset: 1,
        pos: "n",
        category: 0,
        definition: "Second",
        candidates: [{ word: "cat", score: 0.8, kind: "broader", via: "hypernym", synset: 1 }],
      },
    ];

    expect(flatten(results)).toEqual([
      {
        word: "cat",
        score: 1,
        kind: "synonym",
        synsets: [0, 1],
      },
    ]);
  });
});
