import { createRequire } from "module";
import { describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { buildMonthlySearch, createMonthlySearch, lastMonth, monthlySearchEnabled, soldFromGoogle } = require("./monthlySearch");

const month = lastMonth("2027-01-04"), at = "https://shop.example";
const google = (clicks = 163, impressions = 4100) => ({
  totals: { current: { clicks, impressions }, previous: { clicks: 120, impressions: 3000 } }, queries: [],
  pages: [{ key: `${at}/books/moss-mug`, clicks: 60, impressions: 900, position: 4 }, { key: `${at}/`, clicks: 40, impressions: 500, position: 2 }],
  pagesBefore: [{ key: `${at}/books/moss-mug`, clicks: 41, impressions: 700, position: 6 }],
});
const shop = { books: [{ id: "mug", slug: "moss-mug", title: "Moss <mug>", status: "published" }], pages: [] };
const order = (extra = {}) => ({ paymentStatus: "paid", total: 48, createdAt: "2026-12-10T15:00:00.000Z", acquisition: JSON.stringify({ source: "google", medium: "organic", landingPage: "/books/moss-mug" }), ...extra });

describe("Last month on Google", () => {
  it("covers a whole month and the one before, over a new year too", () => {
    expect(month).toEqual({ key: "2026-12", startDate: "2026-12-01", endDate: "2026-12-31", prevStartDate: "2026-11-01", prevEndDate: "2026-11-30" });
  });
  it("counts what people from Google bought in the shop's own month, never from ads", () => {
    const sales = soldFromGoogle([order(), order({ createdAt: "2027-01-01T02:00:00.000Z" }), order({ createdAt: "2026-12-01T02:00:00.000Z" }), order({ isTest: true }), order({ paymentStatus: "unpaid" }),
      order({ acquisition: JSON.stringify({ source: "google", medium: "cpc" }) }), order({ acquisition: undefined })], month, "America/Toronto");
    expect(sales).toEqual({ sold: 96, orders: 2 });
  });
  it("says it plainly, and keeps odd names safe", () => {
    const { subject, html } = buildMonthlySearch({ month, report: google(), shop, sales: { sold: 96, orders: 2 }, things: [{ title: "One address leads nowhere" }], link: (p) => at + p });
    expect(subject).toBe("December on Google: 163 visits");
    for (const words of ["43 more than the month before", "Moss &lt;mug&gt;", "19 more than", "$96.00", "One address leads nowhere", `${at}/admin#searchCheck`]) expect(html).toContain(words);
    expect(html).not.toContain("<mug>");
    expect(buildMonthlySearch({ month, report: google(0, 0), shop, sales: { sold: 0, orders: 0 } })).toBeNull();
  });
  it("is on unless switched off", () => {
    expect(monthlySearchEnabled({})).toBe(true);
    expect(monthlySearchEnabled({ shopAlerts: { monthlySearch: false } })).toBe(false);
  });
});

/** Just enough of the shop's folder: single documents by path, and lists that answer every query. */
function fakeDb(docs, lists = {}) {
  const query = (name) => ({ where: () => query(name), orderBy: () => query(name), limit: () => query(name), select: () => query(name), get: async () => ({ docs: (lists[name] || []).map((d) => ({ id: d.id || "x", data: () => d, ref: {} })), empty: !(lists[name] || []).length }) });
  return { docs, collection: (name) => ({ ...query(name), doc: (id) => ({ get: async () => ({ exists: !!docs[`${name}/${id}`], data: () => docs[`${name}/${id}`] }), set: async (d) => { docs[`${name}/${id}`] = d; } }) }) };
}
describe("when it goes out", () => {
  const run = (day, { docs = {}, answer = { connected: true, report: google() } } = {}) => {
    const sent = [], all = { "settings/website": {}, ...docs };
    const desk = createMonthlySearch({ db: fakeDb(all, { books: shop.books, orders: [order()] }), figures: async () => ({ body: typeof answer === "function" ? answer() : answer }), send: async (m) => { sent.push(m); }, zone: () => "America/Toronto", now: () => new Date(`${day}T13:00:00Z`) });
    return { desk, sent, all };
  };
  it("once, on the 4th", async () => {
    const { desk, sent } = run("2027-01-04");
    expect((await desk.due()).sent).toBe(true);
    expect((await desk.due()).reason).toBe("done");
    expect(sent).toHaveLength(1);
    expect((await run("2027-01-03").desk.due()).reason).toBe("day");
    expect((await run("2027-01-09").desk.due()).reason).toBe("day");
  });
  it("tries again the next morning when Google can't answer, and stays quiet when nobody saw the shop", async () => {
    const busy = run("2027-01-04", { answer: { connected: false, code: "quota" } });
    expect((await busy.desk.due()).reason).toBe("google");
    expect(busy.all["helperSearch/month"]).toBeUndefined();
    const slow = run("2027-01-04", { answer: () => { throw new Error("timed out"); } });
    await expect(slow.desk.due()).rejects.toThrow("timed out");
    expect(slow.all["helperSearch/month"]).toBeUndefined();
    const quiet = run("2027-01-04", { answer: { connected: true, report: google(0, 0) } });
    expect((await quiet.desk.due()).reason).toBe("quiet");
    expect((await quiet.desk.due()).reason).toBe("done");
    expect(quiet.sent).toHaveLength(0);
  });
  it("not when the owner or the control room turned it off", async () => {
    expect((await run("2027-01-04", { docs: { "settings/notifications": { shopAlerts: { monthlySearch: false } } } }).desk.due()).reason).toBe("off");
    expect((await run("2027-01-04", { docs: { "settings/website": { featuresOff: ["searchtable"] } } }).desk.due()).reason).toBe("off");
  });
});
