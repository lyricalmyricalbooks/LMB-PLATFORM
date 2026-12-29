import { describe, expect, it, vi } from "vitest";
import { drawWithLimit } from "./prerenderLimit.mjs";

const never = () => new Promise<string>(() => {});

describe("a page's time limit", () => {
  it("stops a stuck page and draws it once more", async () => {
    const stopped = vi.fn();
    const warn = vi.fn();
    let turn = 0;
    const page = await drawWithLimit("/about", (signal: AbortSignal) => {
      signal.addEventListener("abort", stopped);
      return (turn += 1) === 1 ? never() : Promise.resolve("drawn");
    }, { ms: 10, warn });
    expect(page).toBe("drawn");
    expect(stopped).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain("/about");
  });
  it("fails after the second stuck try, so the build ends instead of waiting", async () => {
    await expect(drawWithLimit("/about", never, { ms: 10, warn: () => {} })).rejects.toThrow("didn't finish drawing");
  });
  it("fails at once when the page itself failed", async () => {
    const job = vi.fn(async () => { throw new Error("Render failed"); });
    await expect(drawWithLimit("/about", job, { ms: 1000 })).rejects.toThrow("Render failed");
    expect(job).toHaveBeenCalledTimes(1);
  });
});
