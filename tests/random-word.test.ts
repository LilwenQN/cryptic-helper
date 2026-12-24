import { afterEach, describe, expect, it, vi } from "vitest";
import getRandomWord from "../src/lib/random-word/random-word";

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
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0.75);

    await expect(getRandomWord()).resolves.toBe("two words");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/data-random-word\/3\.json$/),
    );
  });

  it("throws when the bucket cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    vi.spyOn(Math, "random").mockReturnValue(0);

    await expect(getRandomWord()).rejects.toThrow("Could not load words with 3 letters");
  });

  it.each([[], { word: "invalid" }, ["valid", 42]])(
    "throws when the bucket data is invalid: %j",
    async (data) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(data))));
      vi.spyOn(Math, "random").mockReturnValue(0);

      await expect(getRandomWord()).rejects.toThrow("Invalid word data for 3 letters");
    },
  );
});
