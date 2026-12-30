import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSearchFinding, dueNow, pagesIn } from "./searchFinding.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const SITE = "https://shop.example";
const map = (...paths) => `<urlset>${paths.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join("")}</urlset>`;
let db, clock, xml, listed, connected;
const now = () => clock;
const night = (day, time = "07:00") => { clock = new Date(`${day}T${time}:00Z`); }; // 2 am in Toronto
const figures = vi.fn(async ({ urls }) => ({ status: 200, body: connected ? { connected, results: urls.map((url) => (listed(url) ? { url, verdict: "PASS", coverageState: "Submitted and indexed" } : { url, verdict: "NEUTRAL", coverageState: "Discovered - currently not indexed" })) } : { connected: false } }));
const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, text: async () => xml }));
const finding = () => createSearchFinding({ db, figures, site: SITE, fetchImpl, timeZone: () => "America/Toronto", now });
const kept = async () => (await db.collection("helperSearch").doc("index").get()).data();

beforeEach(() => {
  resetClock(); figures.mockClear(); fetchImpl.mockClear(); night("2026-12-29"); connected = true; listed = () => true;
  xml = map("/", "/products/mug", "/page/about");
  db = fakeDb({ "settings/website": {} });
});

describe("which pages Google lists", () => {
  it("reads the shop's own pages from its site map, another language's copy left out", () => {
    expect(pagesIn(`${map("/", "/fr", "/fr/products/mug", "/events?event=a&amp;b=1", "/products/mug", "/products/mug")}<loc>https://other.example/x</loc>`, SITE))
      .toEqual([`${SITE}/`, `${SITE}/events?event=a&b=1`, `${SITE}/products/mug`]);
  });

  it("asks about new pages first, a page left out each night, and a listed one once a week", () => {
    const at = Date.parse("2026-12-29T07:00:00Z"), ago = (days) => new Date(at - days * 86400000).toISOString();
    const known = new Map([["listed", { verdict: "PASS", at: ago(3) }], ["old", { verdict: "PASS", at: ago(8) }], ["out", { verdict: "NEUTRAL", at: ago(0.99) }], ["just", { verdict: "NEUTRAL", at: ago(0.2) }]]);
    expect(dueNow(["listed", "old", "out", "just", "new"], known, at, 9)).toEqual(["new", "old", "out"]);
  });

  it("goes through the shop at night, ten at a time, then rests until the next one", async () => {
    xml = map(...Array.from({ length: 14 }, (_, i) => `/products/p${i}`)); listed = (url) => !url.endsWith("p3");
    await finding().sweep(); await finding().sweep(); await finding().sweep(); await finding().sweep();
    expect(figures.mock.calls.map(([body]) => body.urls.length)).toEqual([10, 4]);
    expect(await kept()).toMatchObject({ day: "2026-12-29", asked: 14, done: true });
    night("2026-12-30"); await finding().sweep();
    expect(figures.mock.calls[2][0].urls).toEqual([`${SITE}/products/p3`]);
  });

  it("does nothing by day, or while the control room has it off", async () => {
    night("2026-12-29", "17:00"); await finding().sweep();
    night("2026-12-29"); db = fakeDb({ "settings/website": { featuresOff: ["searchfind"] } }); await finding().sweep();
    expect(figures).not.toHaveBeenCalled();
    expect(await finding().answer()).toEqual({ off: true });
  });

  it("tries once a night when Google isn't connected, or the site map can't be read", async () => {
    connected = false;
    await finding().sweep(); await finding().sweep();
    expect(figures).toHaveBeenCalledTimes(1);
    night("2026-12-30"); fetchImpl.mockRejectedValueOnce(new Error("down"));
    await expect(finding().sweep()).rejects.toThrow("down");
    await finding().sweep();
    expect(figures).toHaveBeenCalledTimes(1);
  });

  it("asks then and there on the first visit, and hands on the addresses that lead nowhere", async () => {
    db = fakeDb({ "settings/website": {}, "helperSearch/missed": { pages: { a: { path: "/products/blue-vase", times: 4, last: "2026-12-28T10:00:00.000Z", from: "own" } } } });
    listed = (url) => !url.endsWith("about");
    const first = await finding().answer();
    expect(first.pages.map((p) => p.verdict)).toEqual(["PASS", "PASS", "NEUTRAL"]);
    expect(first.missed).toEqual([{ path: "/products/blue-vase", times: 4, last: "2026-12-28T10:00:00.000Z", from: "own" }]);
    await finding().answer();
    expect(figures).toHaveBeenCalledTimes(1);
  });

  it("still tells about lost addresses when Google can't be asked, and forgets pages that are gone", async () => {
    fetchImpl.mockRejectedValueOnce(new Error("down"));
    expect(await finding().answer()).toEqual({ checkedAt: "", pages: [], missed: [] });
    await finding().answer(); xml = map("/"); night("2026-12-30"); await finding().sweep();
    expect((await kept()).pages.map((p) => p.url)).toEqual([`${SITE}/`]);
  });
});

it("is given the shop's own address when the page asks for the first time", async () => {
  // adminReports.js reads it off shopConfig; read one level too high it was undefined, and the first visit found nothing.
  const { readFileSync } = await import("node:fs");
  expect(readFileSync(new URL("./adminReports.js", import.meta.url), "utf8")).toContain('site: require("./shopConfig").shopConfig.siteUrl');
});
