import { describe, it, expect, vi } from "vitest";
const { submitSitemapToGoogle, findStrikingDistanceQueries } = require("./searchConsole");

describe("searchConsole extensions (Pillars 2 & 7)", () => {
  it("submits sitemap to Google Search Console API cleanly", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    const res = await submitSitemapToGoogle({
      siteUrl: "https://press.example/",
      sitemapUrl: "https://press.example/sitemap.xml",
      headers: { Authorization: "Bearer tok" },
      fetchImpl: fetchMock,
    });
    expect(res).toEqual({ ok: true, status: 204 });
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
  });

  it("identifies high-impression striking-distance queries ranking #5-#20", () => {
    const ops = findStrikingDistanceQueries([
      { key: "risograph art book", clicks: 4, impressions: 400, ctr: 0.01, position: 8.4 },
      { key: "already top", clicks: 50, impressions: 500, ctr: 0.1, position: 1.5 },
      { key: "too few views", clicks: 0, impressions: 5, ctr: 0, position: 9.0 },
    ]);
    expect(ops).toHaveLength(1);
    expect(ops[0].query).toBe("risograph art book");
    expect(ops[0].potentialClicks).toBeGreaterThan(0);
  });
});
