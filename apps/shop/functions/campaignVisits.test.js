// Campaign links answered at the front door (campaignVisits.js): where each leads, and which visits count.
import { describe, expect, it } from "vitest";
const { campaignLinks, isVisit, PER_HOUR } = require("./campaignVisits");

const LINK = { name: "Winter market poster", place: "poster", opens: "product", path: "/products/mug", opensName: "Mug", discount: "WINTER10", days: { "2026-01-02": 4, "2026-12-01": 2 } };
function setup(docs = { "shops/a/campaignLinks/winter-market": LINK }) {
  const writes = [];
  let reads = 0;
  let clock = Date.parse("2026-12-24T15:00:00Z");
  const at = (path) => ({ collection: (c) => ({ doc: (d) => at(`${path}${path && "/"}${c}/${d}`) }),
    get: async () => { reads += 1; return { exists: path in docs, data: () => docs[path] }; },
    update: async (data) => { if (!(path in docs)) throw new Error("not found"); writes.push([path, data]); } });
  const errors = [];
  const open = campaignLinks({ db: () => at(""), increment: (n) => `+${n}`, remove: () => "gone", now: () => clock, log: { error: (m) => errors.push(m) } });
  return { open, writes, errors, docs, reads: () => reads, later: (ms) => { clock += ms; } };
}

describe("a campaign link", () => {
  it("leads to its page, saying which link it was, with its discount", async () => {
    const { open } = setup();
    expect(await open({ shop: "a", slug: "Winter-Market" })).toBe("/products/mug?utm_source=poster&utm_medium=link&utm_campaign=winter-market&discount=WINTER10");
  });
  it("counts the visit on the shop's own day and lets old days go", async () => {
    const { open, writes } = setup();
    await open({ shop: "a", slug: "winter-market", counts: true, timeZone: "Pacific/Auckland" });
    expect(writes).toEqual([["shops/a/campaignLinks/winter-market", { visits: "+1", "days.2026-12-25": "+1", "days.2026-01-02": "gone" }]]);
  });
  it("opens the home page when it was deleted, never was, or belongs to another shop", async () => {
    const { open, writes } = setup();
    expect(await open({ shop: "a", slug: "old", counts: true })).toBe("/");
    expect(await open({ shop: "b", slug: "winter-market", counts: true })).toBe("/");
    expect(await open({ shop: "a", slug: "../orders", counts: true })).toBe("/");
    expect(writes).toEqual([]);
  });
  it("still opens when the count can't be saved, and reads the link once a minute at most", async () => {
    const { open, docs, errors, reads, later } = setup();
    await open({ shop: "a", slug: "winter-market" });
    delete docs["shops/a/campaignLinks/winter-market"];
    expect(await open({ shop: "a", slug: "winter-market", counts: true })).toContain("/products/mug");
    expect(errors).toHaveLength(1);
    expect(reads()).toBe(1);
    later(61_000);
    expect(await open({ shop: "a", slug: "winter-market" })).toBe("/");
  });
  it("stops counting past the hour's limit, and never stops opening", async () => {
    const { open, writes, later } = setup();
    for (let i = 0; i < PER_HOUR + 5; i += 1) expect(await open({ shop: "a", slug: "winter-market", counts: true })).toContain("/products/mug");
    expect(writes).toHaveLength(PER_HOUR);
    later(3_600_000);
    await open({ shop: "a", slug: "winter-market", counts: true });
    expect(writes).toHaveLength(PER_HOUR + 1);
  });
  it("counts people, not robots, previews or a browser reading ahead", () => {
    const visit = (agent, headers = {}, method = "GET") => isVisit({ method, headers: { "user-agent": agent, ...headers } });
    const phone = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile Safari/604.1";
    expect(visit(phone)).toBe(true);
    expect(visit(phone, { "sec-purpose": "prefetch" })).toBe(false);
    expect(visit(phone, {}, "HEAD")).toBe(false);
    for (const robot of ["", "Googlebot/2.1", "facebookexternalhit/1.1", "WhatsApp/2.23", "curl/8.0"]) expect(visit(robot), robot).toBe(false);
  });
});
