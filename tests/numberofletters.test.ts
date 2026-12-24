import { afterEach, describe, expect, it, vi } from "vitest";
import getNumberOfLetters from "../src/lib/random-word/numberofletters";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("getNumberOfLetters", () => {
  it("selects each length across its weighted probability interval", () => {
    const weights = [101, 408, 700, 698, 784, 466, 357, 168, 107, 88, 180, 24, 48];
    const random = vi.spyOn(Math, "random");
    let cumulativeWeight = 0;

    weights.forEach((weight, index) => {
      const sample = (cumulativeWeight + weight / 2) / 4129;
      random.mockReturnValueOnce(sample);

      expect(getNumberOfLetters()).toBe(index + 3);
      cumulativeWeight += weight;
    });
  });

  it("moves to the next length at a probability boundary", () => {
    vi.spyOn(Math, "random").mockReturnValue(101 / 4129);

    expect(getNumberOfLetters()).toBe(4);
  });

  it("throws if the random value falls outside the distribution", () => {
    vi.spyOn(Math, "random").mockReturnValue(1);

    expect(getNumberOfLetters).toThrow("Invalid probability distribution");
  });
});
