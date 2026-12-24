import { afterEach, describe, expect, it, vi } from "vitest";
import getRandomWord from "../src/lib/random-word/random-word";

vi.mock("../src/lib/random-word/numberofletters", () => ({
  default: vi.fn(() => 3),
}));

vi.mock("../src/lib/random-word/commonality", () => ({
  default: vi.fn(() => "uncommon"),
}));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("getRandomWord", () => {
  it("loads the selected length bucket and returns a random entry", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(["word", "two words"])),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(Math, "random").mockReturnValue(0.75);

    await expect(getRandomWord()).resolves.toBe("two words");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/data-random-word\/3-uncommon\.json$/),
    );
  });

  it("throws when the bucket cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));

    await expect(getRandomWord()).rejects.toThrow("Could not load word bucket 3-uncommon");
  });

  it.each([[], { word: "invalid" }, ["valid", 42]])(
    "throws when the bucket data is invalid: %j",
    async (data) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(data))));

      await expect(getRandomWord()).rejects.toThrow("Invalid word data for bucket 3-uncommon");
    },
  );
});
