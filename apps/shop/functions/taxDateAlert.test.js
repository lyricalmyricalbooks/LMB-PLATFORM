import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { taxDateEmailEnabled, dueReminders, reminderEmail, sendTaxDateReminders } = require("./taxDateAlert");

const date = (id, daysLeft, more = {}) => ({ id, daysLeft, due: "2027-04-30", named: "2027-04-30", kind: "pay", title: "Pay your 2026 income tax", detail: "", late: daysLeft < 0, ...more });
const words = { link: (p) => `https://shop.example${p}`, escapeHtml: String };

describe("tax date reminders", () => {
  it("writes a week before and the day before, once each, and makes up a missed morning", () => {
    const first = dueReminders([date("a", 7), date("b", 8), date("late", -1)], {});
    expect(first.fresh.map((d) => d.id)).toEqual(["a"]);
    expect(first.marks).toEqual({ a: "week" });
    expect(dueReminders([date("a", 4)], first.marks)).toEqual({ fresh: [], marks: null });
    expect(dueReminders([date("a", 1)], first.marks).marks).toEqual({ a: "day" });
    expect(dueReminders([date("a", 0)], { a: "day" }).fresh).toEqual([]);
    expect(dueReminders([date("a", 5)], {}).fresh).toHaveLength(1);
    expect(dueReminders([date("a", 0)], { gone: "day" }).marks).toEqual({ a: "day" });
  });

  it("names the day in plain words", () => {
    const one = reminderEmail([date("a", 1)], words);
    expect(one.subject).toBe("[TAX] Pay your 2026 income tax, due tomorrow");
    expect(one.html).toContain("Friday, April 30, tomorrow.");
    expect(one.html).toContain("https://shop.example/admin#stockroom/taxcenter");
    expect(reminderEmail([date("a", 1), date("b", 3)], words).subject).toBe("[TAX] 2 tax dates coming up");
  });

  it("is on unless turned off", () => {
    expect(taxDateEmailEnabled({})).toBe(true);
    expect(taxDateEmailEnabled({ shopAlerts: { taxDates: false } })).toBe(false);
  });

  const run = async ({ taxCenter = null, setup, marks, now, fail = false }) => {
    const saved = [];
    const docs = { "settings/website": setup ? { taxes: { setup } } : null, "systemStatus/taxDates": marks ? { dates: marks } : null };
    const db = { collection: (c) => ({ doc: (d) => ({ get: async () => ({ exists: !!docs[`${c}/${d}`], data: () => docs[`${c}/${d}`] }), set: async (v) => { saved.push(v); } }) }) };
    const send = vi.fn(async () => { if (fail) throw new Error("mail down"); });
    const n = await sendTaxDateReminders({ db, readTaxCenter: async () => taxCenter, country: "CA", now: Date.parse(now), send, ...words, stamp: () => "now" }).catch(() => "failed");
    return { n, sent: send.mock.calls.map((c) => c[0]), saved };
  };
  const ca = { country: "CA", registered: true, method: "regular", frequency: "quarterly", doneAt: "2026-07-01" };

  it("reads the shop's own dates, and a return already sent is left alone", async () => {
    // Oct to Dec is due Jan 31, a Sunday in 2027, so Monday Feb 1.
    const before = await run({ setup: ca, now: "2027-01-25T13:00:00Z", taxCenter: { salesTaxReturns: {} } });
    expect(before.sent[0].subject).toBe("[TAX] Send Oct to Dec 2026 GST/HST, due in 7 days");
    const id = Object.keys(before.saved[0].dates)[0];
    expect((await run({ setup: ca, now: "2027-01-26T13:00:00Z", marks: before.saved[0].dates })).n).toBe(0);
    expect((await run({ setup: ca, now: "2027-01-25T13:00:00Z", taxCenter: { salesTaxReturns: { [id.replace("sales:", "")]: { filedAt: "2027-01-10" } } } })).n).toBe(0);
  });

  it("writes about year-end slips once a maker is paid a royalty or for their work, not for goods", async () => {
    const paid = (kind) => ({ makers: { "ana ruiz": { kind } } });
    expect((await run({ now: "2027-02-22T13:00:00Z", taxCenter: paid("royalty") })).sent[0].subject).toContain("Year-end slips for the people you paid in 2026");
    expect((await run({ now: "2027-02-22T13:00:00Z", taxCenter: paid("goods") })).n).toBe(0);
  });

  it("never writes about income tax before the owner said what they run, and keeps no mark when the email failed", async () => {
    expect((await run({ now: "2027-04-24T13:00:00Z", taxCenter: {} })).n).toBe(0);
    const me = { incomeTax: { runs: "me", since: "2026-12-24" } };
    expect((await run({ now: "2027-04-24T13:00:00Z", taxCenter: me })).sent[0].subject).toContain("Pay your 2026 income tax");
    expect((await run({ now: "2027-04-24T13:00:00Z", taxCenter: me, fail: true }))).toMatchObject({ n: "failed", saved: [] });
  });
});
