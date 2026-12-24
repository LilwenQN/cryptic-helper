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
    vi.spyOn(Math, "random")
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.9)
      .mockReturnValueOnce(0.75);

    await expect(getRandomWord()).resolves.toBe("two words");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/data-random-word\/3-uncommon\.json$/),
    );
  });

  it("throws when the bucket cannot be loaded", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0);

    await expect(getRandomWord()).rejects.toThrow("Could not load word bucket 3-verycommon");
  });

  it.each([[], { word: "invalid" }, ["valid", 42]])(
    "throws when the bucket data is invalid: %j",
    async (data) => {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(data))));
      vi.spyOn(Math, "random").mockReturnValueOnce(0).mockReturnValueOnce(0);

      await expect(getRandomWord()).rejects.toThrow("Invalid word data for bucket 3-verycommon");
    },
  );
});
