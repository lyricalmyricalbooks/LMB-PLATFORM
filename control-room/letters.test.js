// Emails to shops: who a choice reaches, each shop's own morning and own words, one email a shop, the pace, stopping,
// presses, sending again, and the change they must know.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DAY_MOST, createLetters, letterPublicRoutes, letterRoutes } from "./letters.js";
import { fakeLetterPhotos, fakeLetters } from "./lettersFakes.js";
import { blocksFor, missing, monthOrders, personal, reaches, whoWords } from "./letterWords.js";
import { MESSAGES_DOC, createPressMessages, noticeOnRecord } from "./messages.js";
import { fakePressMessages } from "./messagesFakes.js";
import { controlRoomAdmins } from "./controlRoom.js";
import { fakeActivity, fakePlatformState } from "./fakes.js";
import { fakeAuditLog, fakeRegistry } from "../setup/fakes.js";
import { fakeShopData } from "../accounts/fakes.js";
import { fakeVerifyIdToken } from "../signup/fakes.js";
import { createApi } from "../signup/api.js";
import { platformSettings } from "../services/settings.js";
import { TEMPLATES } from "../services/email/templates.js";

// 13:00 in London, 08:00 in Toronto, 05:00 in Vancouver.
const START = Date.parse("2027-01-05T13:00:00Z");
const DAY = 86_400_000;
const TILE = { id: "top", kind: "tile", title: "Gift cards are here", art: "gift", tint: "sky" };
const WORDS = { id: "words", kind: "words", text: "Hello {name},\n\n{shop} can sell gift cards now." };
const BUTTON = { id: "go", kind: "button", words: "Try it", to: "giftCards" };

async function world({ address = "PO Box 1, Halifax", emailFails = () => false } = {}) {
  let clock = START;
  const now = () => new Date(clock);
  const registry = fakeRegistry();
  const shopData = fakeShopData();
  const shops = [
    ["northline", { country: "CA", timeZone: "America/Vancouver", billing: { status: "active" }, sales: { at: "x", earlier: 0, firstOrderOn: "2026-11-02", days: { "2026-11-02": { orders: 2 }, "2026-12-10": { orders: 7 } } }, sitePictures: { id: "20261201000000" } }],
    ["moth", { country: "CA", billing: { status: "trialing" }, language: "fr" }],
    ["harbor", { country: "US", timeZone: "America/New_York", billing: { status: "active" } }],
    ["tester", { testShop: true }],
    ["making", { status: "creating" }],
  ];
  for (const [shopId, more] of shops) {
    await registry.createShop(shopId, { shopId, projectId: shopId, pressName: shopId[0].toUpperCase() + shopId.slice(1), ownerEmail: `${shopId}@example.com`, plan: "both", status: "live", ...more });
    await registry.saveProfile(shopId, { siteUrl: `https://${shopId}.example` });
  }
  await shopData.set("harbor", "firstWeek/start", { sells: "services" });
  await shopData.set("moth", "settings/website", { design: { showUnderConstruction: false } });
  const auditLog = fakeAuditLog();
  const sent = [];
  const email = { sendPlatform: async (message) => { if (emailFails(message)) throw new Error("no"); sent.push({ ...message, parts: TEMPLATES[message.kind](message.data, { settings: { ...platformSettings({}), mailingAddress: address } }) }); } };
  const pressStore = fakePressMessages();
  const admins = controlRoomAdmins({ PLATFORM_ADMIN_EMAILS: "admin@example.com" });
  const messages = createPressMessages({ store: pressStore, registry, auditLog, shopData, email, admins, now });
  const store = fakeLetters();
  const letters = createLetters({
    store, photos: fakeLetterPhotos(), state: fakePlatformState(), registry, shopData, auditLog, email, messages, activity: fakeActivity(), admins, now, log: () => {},
    signups: { list: async () => [{ shopId: "northline", ownerName: "Maya Chen" }] }, settings: { platformUrl: "https://platform.example", mailingAddress: address },
  });
  const api = createApi({ signup: {}, verifyIdToken: fakeVerifyIdToken, settings: platformSettings({}), routes: letterRoutes(letters), publicRoutes: letterPublicRoutes(letters), log: () => {} });
  const claims = () => ({ uid: "a", email: "admin@example.com", email_verified: true, firebase: { sign_in_provider: "google.com" }, auth_time: Math.floor(clock / 1000) });
  const ask = async (path, body, who = claims()) => (await api({ method: body === undefined ? "GET" : "POST", path: `/api/control/letters${path}`, body, headers: { Authorization: `Bearer ${JSON.stringify(who)}` } }));
  const write = async (more = {}, kind = "new") => {
    const { letter } = (await ask("/start", { kind })).body;
    return (await ask("/save", { ...letter, subject: "Sell gift cards", blocks: [TILE, WORDS, BUTTON], ...more })).body.letter;
  };
  const open = (path, headers = {}, method = "GET") => api({ method, path, headers });
  return { registry, shopData, auditLog, sent, store, pressStore, letters, ask, write, open, pass: (ms) => { clock += ms; }, claims };
}

test("an unfinished email is kept from its first word, and only the owner of the platform can write one", async () => {
  const w = await world();
  const { letter } = (await w.ask("/start", { kind: "new" })).body;
  assert.equal(w.store.rows.size, 0);
  await w.ask("/save", { ...letter, subject: "Half" });
  assert.equal((await w.ask("")).body.letters[0].subject, "Half");
  assert.equal((await w.ask("/send", { id: letter.id })).status, 400);
  assert.equal((await w.ask("", undefined, { ...w.claims(), email: "someone@example.com" })).status, 403);
  assert.equal((await w.ask("/remove", { id: letter.id })).status, 200);
  assert.equal(w.store.rows.size, 0);
});

test("groups join: a shop has to be in all of them, and test shops are only in their own", async () => {
  const w = await world();
  const shops = await w.letters.shopsNow();
  const ids = (who, users) => reaches(who, shops, users).map((s) => s.shopId).sort();
  assert.deepEqual(ids({ groups: ["every"] }), ["harbor", "moth", "northline"]);
  assert.deepEqual(ids({ groups: ["canada", "paying"] }), ["northline"]);
  assert.deepEqual(ids({ groups: ["bookings"] }), ["harbor"]);
  assert.deepEqual(ids({ groups: ["nosale"] }), ["moth"]);
  assert.deepEqual(ids({ groups: ["closed"] }), ["harbor"]);
  assert.deepEqual(ids({ groups: ["tests"] }), ["tester"]);
  assert.deepEqual(ids({ groups: ["fresh", "products"] }, ["moth"]), ["northline"]);
  assert.deepEqual(ids({ groups: ["every"], shopIds: ["tester"] }), ["tester"]);
  assert.equal(whoWords({ groups: ["canada", "paying"] }), "In Canada, and paying");
});

test("each shop gets one email, with its own words, and it shows on Home", async () => {
  const w = await world();
  const letter = await w.write();
  const sent = (await w.ask("/send", { id: letter.id, count: 3 })).body.letter;
  assert.equal(sent.state, "sent");
  assert.equal(w.sent.length, 3);
  const maya = w.sent.find((m) => m.shopId === "northline");
  assert.match(maya.parts.text, /Hello Maya,/);
  assert.match(maya.parts.text, /Northline can sell gift cards now/);
  assert.match(w.sent.find((m) => m.shopId === "moth").parts.text, /Hello,/);
  assert.match(maya.parts.listUnsubscribe, /\/n\/stop\?l=/);
  assert.equal((await w.shopData.get("moth", MESSAGES_DOC)).messages[0].card.title, "Gift cards are here");
  assert.equal(await w.shopData.get("tester", MESSAGES_DOC), null);
  await w.letters.run();
  await w.ask("/send", { id: letter.id });
  assert.equal(w.sent.length, 3);
});

test("the page's number has to be the real one", async () => {
  const w = await world();
  const letter = await w.write();
  const answer = await w.ask("/send", { id: letter.id, count: 9 });
  assert.equal(answer.status, 409);
  assert.equal(w.sent.length, 0);
});

test("on its day it goes in each shop's own morning, and can be held before", async () => {
  const w = await world();
  const letter = await w.write({ when: { day: "2027-01-05", time: "09:00" } });
  await w.ask("/send", { id: letter.id, count: 3 });
  assert.equal(w.sent.length, 0);
  assert.equal((await w.ask("/hold", { id: letter.id })).body.letter.state, "draft");
  await w.ask("/send", { id: letter.id, count: 3 });
  w.pass(3_600_000);
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.shopId).sort(), ["harbor", "moth"]);
  assert.equal((await w.ask("/hold", { id: letter.id })).body.letter.state, "held");
  w.pass(4 * 3_600_000);
  await w.letters.run();
  assert.equal(w.sent.length, 2);
  await w.ask("/send", { id: letter.id });
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.shopId).sort(), ["harbor", "moth", "northline"]);
});

test("the day's allowance leaves room for sign-in codes and order emails", async () => {
  const w = await world();
  await w.store.create("aaaaaaaaaaaa", { id: "aaaaaaaaaaaa", state: "sent", blocks: [], list: [], pressed: {}, usedBefore: [], to: Object.fromEntries(Array.from({ length: DAY_MOST - 1 }, (_, i) => [`s${i}`, { at: new Date(START - 1000).toISOString() }])) });
  const letter = await w.write();
  await w.ask("/send", { id: letter.id, count: 3 });
  assert.equal(w.sent.length, 1);
  w.pass(DAY);
  await w.letters.run();
  assert.equal(w.sent.length, 3);
});

test("a failed email is tried again, then given up on, and never holds up the rest", async () => {
  const w = await world({ emailFails: (m) => m.shopId === "moth" });
  const letter = await w.write();
  await w.ask("/send", { id: letter.id, count: 3 });
  assert.equal(w.sent.length, 2);
  for (let i = 0; i < 5; i += 1) await w.letters.run();
  const { body } = await w.ask("/result", { id: letter.id });
  assert.equal(body.letter.state, "sent");
  assert.equal(body.rows.find((r) => r.shopId === "moth").failed, true);
});

test("a person's press counts once, a mail filter's doesn't, and the link only goes where the letter says", async () => {
  const w = await world();
  const letter = await w.write();
  await w.ask("/send", { id: letter.id, count: 3 });
  const link = new URL(w.sent.find((m) => m.shopId === "northline").data.blocks.find((b) => b.kind === "button").link);
  const path = `${link.pathname}${link.search}`;
  assert.equal((await w.open(path, { "user-agent": "Mozilla" })).headers.Location, "https://northline.example/admin#gift-cards");
  assert.equal((await w.ask("/result", { id: letter.id })).body.letter.pressedCount, 0);
  w.pass(60_000);
  await w.open(path, { "user-agent": "SomeBot/1" });
  assert.equal((await w.ask("/result", { id: letter.id })).body.letter.pressedCount, 0);
  await w.open(path, { "user-agent": "Mozilla" });
  await w.open(path, { "user-agent": "Mozilla" });
  await w.shopData.set("northline", "giftCards/one", { amount: 1 });
  const { body } = await w.ask("/result", { id: letter.id });
  assert.equal(body.letter.pressedCount, 1);
  assert.equal(body.rows.find((r) => r.shopId === "northline").uses, true);
  assert.deepEqual(body.quiet.sort(), ["harbor", "moth"]);
  assert.equal((await w.open("/n/go?l=nope&k=1&b=https://evil.example")).headers.Location, "https://platform.example/");
});

test("sending again reaches only those who haven't pressed, with a new subject", async () => {
  const w = await world();
  const letter = await w.write();
  await w.ask("/send", { id: letter.id, count: 3 });
  w.pass(60_000);
  const press = async (shopId, n) => { const link = new URL(w.sent.filter((m) => m.shopId === shopId)[n].data.blocks.find((b) => b.kind === "button").link); await w.open(`${link.pathname}${link.search}`, { "user-agent": "Mozilla" }); };
  await press("northline", 0);
  const next = (await w.ask("/again", { id: letter.id })).body.letter;
  assert.deepEqual(next.who.shopIds.sort(), ["harbor", "moth"]);
  assert.equal((await w.ask("/send", { id: next.id })).status, 400);
  await w.ask("/save", { ...next, subject: "Still yours to try" });
  await w.ask("/send", { id: next.id, count: 2 });
  assert.equal(w.sent.length, 5);
  w.pass(60_000);
  await press("moth", 1);
  assert.equal((await w.ask("/result", { id: letter.id })).body.letter.pressedCount, 2);
});

test("an owner can stop the news, a must-know still comes, and it can be turned back on", async () => {
  const w = await world();
  const first = await w.write();
  await w.ask("/send", { id: first.id, count: 3 });
  const stop = new URL(w.sent.find((m) => m.shopId === "moth").data.stop);
  const path = `${stop.pathname}${stop.search}`;
  assert.match((await w.open(path)).html, /Stop the news\?/);
  assert.equal((await w.registry.getShop("moth")).newsStoppedAt ?? null, null);
  assert.match((await w.open(path, {}, "POST")).html, /No more news/);
  assert.ok((await w.registry.getShop("moth")).newsStoppedAt);
  const second = await w.write();
  await w.ask("/send", { id: second.id, count: 3 });
  assert.equal(w.sent.filter((m) => m.shopId === "moth").length, 1);
  const must = await w.write({ notice: "price-rise", takesEffect: "2027-02-10" }, "must");
  await w.ask("/send", { id: must.id });
  assert.equal(w.sent.filter((m) => m.shopId === "moth").at(-1).kind, "shop-notice");
  await w.open(`${path}&back=1`, {}, "POST");
  assert.equal((await w.registry.getShop("moth")).newsStoppedAt, null);
});

test("a promised notice needs its 30 days and stays on record", async () => {
  const w = await world();
  const soon = await w.write({ notice: "price-rise", takesEffect: "2027-01-20" }, "must");
  assert.equal((await w.ask("/send", { id: soon.id })).status, 400);
  await w.ask("/save", { id: soon.id, takesEffect: "2027-02-10" });
  assert.equal((await w.ask("/send", { id: soon.id })).status, 200);
  assert.equal(noticeOnRecord(await w.pressStore.list(), "price-rise", "2027-02-10T12:00:00Z"), true);
  assert.equal(w.sent.length, 3);
});

test("news waits for a mailing address, a test comes to the writer and counts nothing", async () => {
  const w = await world({ address: "" });
  const letter = await w.write();
  assert.match((await w.ask("/test", { id: letter.id })).body.message, /mailing address/);
  assert.equal((await w.ask("/send", { id: letter.id })).status, 400);
  await w.ask("/address", { text: "PO Box 12\nHalifax NS" });
  assert.equal(await w.letters.mailingAddress(), "PO Box 12, Halifax NS");
  await w.ask("/test", { id: letter.id, shopId: "northline" });
  assert.equal(w.sent[0].to, "admin@example.com");
  assert.equal(w.sent[0].data.blocks.find((b) => b.kind === "button").link, "https://northline.example/admin#gift-cards");
  assert.match(w.sent[0].parts.text, /Maya/);
});

test("the month is written for him on the 1st, once, and a thrown away one stays away", async () => {
  const w = await world();
  assert.equal(await w.letters.monthDraft(), null);
  w.pass(27 * DAY);
  assert.equal(await w.letters.monthDraft(), "month-2027-01");
  assert.equal(await w.letters.monthDraft(), null);
  const { letters } = (await w.ask("")).body;
  assert.equal(letters[0].subject, "Your January");
  await w.ask("/remove", { id: "month-2027-01" });
  assert.equal(await w.letters.monthDraft(), null);
  assert.equal((await w.ask("")).body.letters.length, 0);
});

test("a shop's own number and website, or nothing", async () => {
  const w = await world();
  const shops = await w.letters.shopsNow();
  const letter = { month: "2026-12", blocks: [{ id: "n", kind: "numbers", month: "last" }, { id: "w", kind: "website", text: "{shop} today" }] };
  const northline = blocksFor(letter, shops.find((s) => s.shopId === "northline"));
  assert.equal(northline[0].figure, "7");
  assert.equal(northline[0].text, "orders at Northline in December, your best month yet.");
  assert.equal(northline[1].text, "Northline today");
  assert.deepEqual(blocksFor(letter, shops.find((s) => s.shopId === "harbor")), []);
  assert.equal(monthOrders({ at: "x", earlier: 40, days: { "2026-11-02": { orders: 1 }, "2026-12-02": { orders: 9 } } }, "2026-12").best, false);
  assert.equal(personal("Hello {name}, hi", { name: null }), "Hello, hi");
  assert.match(missing({ subject: "x", blocks: [{ ...BUTTON, to: "" }] }), /button/);
});
