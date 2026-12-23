import { describe, it, expect, vi } from "vitest";
const { submitSitemapToGoogle, handleSearchConsole } = require("./searchConsole");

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

  const answers = (inAnswers) => vi.fn(async (url, init) => {
    if (!init?.body) return { ok: true, status: 200, json: async () => ({ siteEntry: [{ siteUrl: "https://shop.example/", permissionLevel: "siteFullUser" }] }) };
    const asked = JSON.parse(init.body);
    if (asked.scope === "generativeAi") return inAnswers(asked);
    const day = asked.startDate;
    return { ok: true, status: 200, json: async () => ({ rows: [{ keys: asked.dimensions ? [`https://shop.example/${day}`] : undefined, clicks: 4, impressions: 50, ctr: 0.08, position: 6 }] }) };
  });
  const report = (fetchImpl) => handleSearchConsole({ op: "report", range: { startDate: "2026-12-01", endDate: "2026-12-07", prevStartDate: "2026-11-24", prevEndDate: "2026-11-30" } },
    { readSettings: async () => ({ searchConsoleSite: "https://shop.example/" }), allow: async () => true, credentials: async () => ({ accessToken: "t", email: "e" }), fetchImpl });

  it("reads the same pages in the days before, and what Google's AI answers showed", async () => {
    const { body } = await report(answers((asked) => ({ ok: true, status: 200, json: async () => ({ rows: [{ keys: asked.dimensions ? ["https://shop.example/a"] : undefined, clicks: 2, impressions: 30, ctr: 0.06 }] }) })));
    expect(body.report.pagesBefore[0].key).toBe("https://shop.example/2026-11-24");
    expect(body.report.inAnswers).toEqual({ totals: { clicks: 2, impressions: 30 }, pages: [{ key: "https://shop.example/a", clicks: 2, impressions: 30 }] });
  });

  it("still answers when Google has no figures for its AI answers, or refuses them", async () => {
    for (const none of [{ ok: true, status: 200, json: async () => ({}) }, { ok: false, status: 400, json: async () => ({ error: { message: "Invalid scope" } }) }]) {
      const { body } = await report(answers(() => none));
      expect(body.connected).toBe(true);
      expect(body.report.inAnswers).toBeNull();
    }
  });
});
