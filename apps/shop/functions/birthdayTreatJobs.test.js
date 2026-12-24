import { expect, test } from "vitest";
import { createRequire } from "node:module";
import { makeDb } from "./memoryDb.fakes.mjs";
const require = createRequire(import.meta.url);
const { runBirthdayTreats } = require("./birthdayTreatJobs");

// A Wednesday at 10 in the shop's morning; the week holds January 4 to 10.
const NOW = Date.parse("2027-01-06T10:00:00Z");
const list = (email, birthday, extra = {}) => ({ email, birthday, ...extra });
const paid = (email) => ({ paymentStatus: "paid", customer: { email } });
function shop(seed = {}, over = {}) {
  const db = makeDb({
    "settings/website": { location: { city: "Halifax" } }, "customerLists/u1": list("ada@example.com", "01-09"), "customers/u1": { name: "Ada Moreau" }, "orders/o1": paid("ada@example.com"), ...seed,
  });
  const mail = [];
  const run = (more = {}) => runBirthdayTreats({
    db, notificationSettings: { birthday_treat: { enabled: true, value: 5, days: 14 } }, compileEmailTemplate: (id, _, v, foot) => ({ subject: id, html: JSON.stringify(v) + foot }),
    sendEmail: async (m) => { mail.push(m); }, siteLink: (p) => `https://shop.example${p}`, sign: () => "$", escapeHtml: (t) => t, language: async () => "en", optOutId: (e) => e, footerAddress: (l) => l?.city || "",
    unsubscribeUrl: (e) => `https://shop.example/stop/${e}`, shopDay: (ms) => new Date(ms).toISOString().slice(0, 10), shopHour: (ms) => new Date(ms).getUTCHours(), now: NOW, ...over, ...more,
  });
  return { db, mail, run, codes: () => [...db.store].filter(([k]) => k.startsWith("discounts/")).map(([, d]) => d) };
}

test("someone who bought before gets one code of their own in their birthday week, once a year", async () => {
  const s = shop();
  expect(await s.run()).toEqual({ sent: 1 });
  expect(s.mail[0]).toMatchObject({ to: "ada@example.com", kind: "birthday-treat", bulk: true });
  expect(s.mail[0].html).toContain("Unsubscribe");
  expect(s.mail[0].html).toContain('"customer_name":"Ada"');
  expect(s.codes()).toMatchObject([{ type: "fixed", value: 5, usageLimit: 1, allowedCustomerEmails: "ada@example.com", madeFor: "birthday", expiryDate: "2027-01-20" }]);
  await s.run(); await s.run({ now: NOW + 86400000 });
  // Moving the date to next month earns nothing more.
  s.db.store.get("customerLists/u1").birthday = "02-10";
  await s.run({ now: Date.parse("2027-02-10T10:00:00Z") });
  expect(s.mail).toHaveLength(1);
});

test.each([
  ["another week", { "customerLists/u1": list("ada@example.com", "01-11") }, {}],
  ["someone who never bought", { "orders/o1": paid("sam@example.com") }, {}],
  ["someone who opted out", { "marketing-optout/ada@example.com": { at: "x" } }, {}],
  ["a new account for someone treated last month", { "discounts/d1": { madeFor: "birthday", allowedCustomerEmails: "ada@example.com", createdAt: "2026-12-01T00:00:00Z", expiryDate: "2027-01-30" } }, {}],
  ["a shop with no postal address", { "settings/website": {} }, {}],
  ["before nine in the morning", {}, { now: Date.parse("2027-01-06T08:00:00Z") }],
  ["the treat switched off", {}, { notificationSettings: {} }],
])("sends nothing: %s", async (_, seed, over) => {
  const s = shop(seed, over);
  await s.run();
  expect(s.mail).toEqual([]);
});

test("an email that didn't go leaves no code behind and is tried again", async () => {
  let down = true;
  const s = shop();
  const sendEmail = async (m) => { if (down) throw new Error("no"); s.mail.push(m); };
  await s.run({ sendEmail });
  expect(s.codes()).toEqual([]);
  down = false;
  await s.run({ sendEmail });
  expect(s.mail).toHaveLength(1);
});
