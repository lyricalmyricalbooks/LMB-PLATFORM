import { describe, it, expect, vi } from "vitest";
const { buildIndexNowPayload, submitIndexNow } = require("./indexNow");

describe("indexNow", () => {
  it("filters to HTTPS URLs on matching host and deduplicates", () => {
    const payload = buildIndexNowPayload({
      host: "press.example",
      key: "abc123key",
      urls: [
        "https://press.example/books/winter",
        "https://press.example/books/winter",
        "http://press.example/insecure",
        "https://other.example/hijack",
      ],
    });
    expect(payload).toEqual({
      host: "press.example",
      key: "abc123key",
      keyLocation: "https://press.example/abc123key.txt",
      urlList: ["https://press.example/books/winter"],
    });
  });

  it("submits payload cleanly and never throws on network errors", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const okRes = await submitIndexNow({
      host: "press.example",
      key: "k1",
      urls: ["https://press.example/books/one"],
      fetchImpl: fetchMock,
    });
    expect(okRes).toEqual({ ok: true, status: 200, submittedCount: 1 });

    const failRes = await submitIndexNow({
      host: "press.example",
      key: "k1",
      urls: ["https://press.example/books/one"],
      fetchImpl: async () => { throw new Error("timeout"); },
    });
    expect(failRes.ok).toBe(false);
    expect(failRes.skippedReason).toBe("timeout");
  });
});
