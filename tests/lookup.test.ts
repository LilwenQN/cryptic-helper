import { describe, expect, it } from "vitest";
import { lookup, type Data } from "../src/lib/wordnet/lookup";

const data: Data = {
  synsets: [
    ["n", 0, "A feline", ["cat", "feline"]],
    ["n", 0, "A rodent", ["mouse", "rodent"]],
    ["v", 0, "Move quickly", ["run", "sprint"]],
    ["s", 1, "Giving off light", ["bright", "luminous"]],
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

describe("lookup", () => {
  it("normalizes case and whitespace and finds inflected nouns", () => {
    expect(lookup(data, "  CATS  ")).toEqual([
      {
        pos: "n",
        category: 0,
        definition: "A feline",
        synonyms: ["feline"],
      },
    ]);
  });

  it("resolves irregular forms", () => {
    expect(lookup(data, "mice")[0].synonyms).toEqual(["rodent"]);
  });

  it("applies verb suffix rules", () => {
    expect(lookup(data, "runs")[0].definition).toBe("Move quickly");
  });

  it("returns adjective satellites as adjectives", () => {
    expect(lookup(data, "brighter")[0].pos).toBe("a");
  });

  it("returns no groups for an unknown word", () => {
    expect(lookup(data, "notaword")).toEqual([]);
  });
});