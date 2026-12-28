// Messages from the control room: news only to those who asked, the waiting list, five minutes to stop, a few first, the
// week's most, one switch that stops everything, a question's answers, and the ones that send themselves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BUTTON, DAY, TILE, WORDS, world } from "./letterWorldFakes.js";
import { MOMENTS, READY, leftOut, missing, momentDue, readyLetter, unfilled } from "./letterWords.js";
import { MESSAGES_DOC } from "./messages.js";
import { UNDO_MS, WEEK_MOST, createLetters } from "./letters.js";
import { newsChoice, setNews } from "../accounts/news.js";
import { inviteId } from "../waitlist/invites.js";

const MIN = 60_000;
const waiting = [
  { email: "ana@example.com", name: "Ana Reyes", press: "Tide Press", firstSignedUpAt: "2026-12-20T12:00:00.000Z", lastSignedUpAt: "2026-12-20T12:00:00.000Z" },
  { email: "bo@example.com", name: "", press: "", firstSignedUpAt: "2027-01-04T12:00:00.000Z", lastSignedUpAt: "2027-01-04T12:00:00.000Z" },
  { email: "in@example.com", name: "", press: "", firstSignedUpAt: "2026-12-01T12:00:00.000Z", lastSignedUpAt: "2026-12-01T12:00:00.000Z" },
  { email: "MOTH@example.com", name: "", press: "", firstSignedUpAt: "2026-12-01T12:00:00.000Z", lastSignedUpAt: "2026-12-01T12:00:00.000Z" },
];
const hrefOf = (message, kind = "stop") => { const url = new URL(kind === "stop" ? message.data.stop : message.data.blocks.find((b) => b.kind === "ask").answers[kind].link); return `${url.pathname}${url.search}`; };
const manyShops = async (w, n) => {
  for (let i = 0; i < n; i += 1) await w.registry.createShop(`more${i}`, { shopId: `more${i}`, pressName: `More ${i}`, ownerEmail: `more${i}@example.com`, plan: "both", status: "live", createdAt: "2026-10-01T12:00:00.000Z", newsAskedAt: "2026-12-01T12:00:00.000Z", newsAskedBy: `more${i}@example.com` });
};

test("news by email goes only to owners who asked, and everybody still sees it on Home", async () => {
  const w = await world({ asked: false });
  await setNews({ registry: w.registry, auditLog: w.auditLog, shopId: "harbor", on: true, how: "account", at: "2026-12-10T12:00:00.000Z" });
  const letter = await w.write({ onHome: true });
  await w.ask("/send", { id: letter.id, count: 3 });
  assert.deepEqual(w.sent.map((m) => m.shopId), ["harbor"]);
  assert.equal((await w.shopData.get("moth", MESSAGES_DOC)).messages[0].card.title, "Gift cards are here");
  const { rows } = (await w.ask("/result", { id: letter.id })).body;
  assert.equal(rows.find((r) => r.shopId === "moth").why, "notasked");
  const page = (await w.ask("")).body;
  assert.equal(page.shops.find((s) => s.shopId === "moth").asked, false);
  assert.ok(!JSON.stringify(page.shops).includes("@example.com"), "an owner's address never leaves the server");
});

test("news nobody asked for isn't sent to nobody: it says so", async () => {
  const w = await world({ asked: false });
  const letter = await w.write({ onHome: false });
  const answer = await w.ask("/send", { id: letter.id });
  assert.equal(answer.status, 400);
  assert.match(answer.body.message, /Home/);
});

test("something about their shop reaches the shops chosen whatever they said about news, with no stop link", async () => {
  const w = await world({ asked: false });
  await setNews({ registry: w.registry, shopId: "moth", on: false, how: "email", at: "2026-12-10T12:00:00.000Z" });
  const letter = await w.write({ who: { groups: [], shopIds: ["moth"] }, onHome: false }, "service");
  await w.ask("/send", { id: letter.id, count: 1 });
  assert.deepEqual(w.sent.map((m) => [m.shopId, m.kind, m.data.stop]), [["moth", "shop-notice", undefined]]);
  assert.equal(w.sent[0].parts.listUnsubscribe, undefined);
});

test("a yes belongs to the owner who gave it, is kept with its day, and a new owner is asked again", async () => {
  const w = await world({ asked: false });
  const at = "2026-12-10T12:00:00.000Z";
  assert.deepEqual(await setNews({ registry: w.registry, auditLog: w.auditLog, shopId: "moth", on: true, how: "account", at }), { on: true, changed: true });
  assert.equal((await setNews({ registry: w.registry, shopId: "moth", on: true, how: "account", at })).changed, false);
  const row = await w.registry.getShop("moth");
  assert.deepEqual([row.newsAskedAt, row.newsAskedBy, row.newsAskedHow, newsChoice(row)], [at, "moth@example.com", "account", "yes"]);
  await w.registry.updateShop("moth", { ownerEmail: "new@example.com" });
  assert.equal(newsChoice(await w.registry.getShop("moth")), "no");
});

test("the waiting list: only people still waiting, one email each, and they can stop it and come back", async () => {
  const w = await world({ waiting });
  await w.invites.set(inviteId("in@example.com"), { email: "in@example.com", sentAt: "2026-12-30T12:00:00.000Z", at: "2026-12-30T12:00:00.000Z" });
  const page = (await w.ask("")).body;
  assert.deepEqual(page.people.map((p) => p.name).sort(), ["Tide Press", "bo@example.com"]);
  const { letter } = (await w.ask("/start", { kind: "waiting" })).body;
  assert.deepEqual([letter.who.groups, letter.onHome], [["waiting"], false]);
  const kept = (await w.ask("/save", { ...letter, subject: "Your place", blocks: [TILE, WORDS], onHome: true, onBar: true, who: { groups: ["waiting", "canada"] } })).body.letter;
  assert.deepEqual([kept.who.groups, kept.onHome, kept.onBar], [["waiting"], false, false]);
  assert.match((await w.ask("/send", { id: letter.id, count: 9 })).body.message, /2 people/);
  await w.ask("/send", { id: letter.id, count: 2 });
  assert.deepEqual(w.sent.map((m) => [m.to, m.kind, m.shopId]), [["ana@example.com", "waitlist-news", undefined], ["bo@example.com", "waitlist-news", undefined]]);
  assert.match(w.sent[0].parts.text, /Hello Ana,/);
  assert.match(w.sent[0].parts.text, /PO Box 1|Stop emails like this/);
  const stop = hrefOf(w.sent[0]);
  assert.match((await w.open(stop)).html, /Stop the news\?/);
  assert.match((await w.open(stop, {}, "POST")).html, /No more news/);
  assert.equal((await w.ask("")).body.people.find((p) => p.name === "Tide Press").stopped !== null, true);
  const again = (await w.ask("/again", { id: letter.id, everyone: true })).body.letter;
  await w.ask("/send", { id: again.id });
  assert.deepEqual(w.sent.slice(2).map((m) => m.to), ["bo@example.com"]);
  assert.match((await w.open(`${stop}&back=1`, {}, "POST")).html, /back on the list/);
  assert.equal((await w.ask("")).body.people.find((p) => p.name === "Tide Press").stopped, null);
});

test("an email to the waiting list can't point into a shop they don't have", async () => {
  const w = await world({ waiting });
  const { letter } = (await w.ask("/start", { kind: "waiting" })).body;
  await w.ask("/save", { ...letter, subject: "Your place", blocks: [TILE, BUTTON] });
  assert.match((await w.ask("/send", { id: letter.id })).body.message, /web address/);
});

test("nothing leaves for five minutes, and stopping it in time puts it back as it was", async () => {
  const w = await world({ undoMs: UNDO_MS });
  const letter = await w.write();
  const sent = (await w.ask("/send", { id: letter.id, count: 3 })).body.letter;
  assert.equal(sent.state, "waiting");
  assert.ok(sent.undoUntil);
  w.pass(4 * MIN);
  await w.letters.tick();
  await w.letters.run();
  assert.equal(w.sent.length, 0);
  assert.equal((await w.ask("/hold", { id: letter.id })).body.letter.state, "draft");
  w.pass(5 * MIN);
  await w.letters.tick();
  assert.equal(w.sent.length, 0);
  await w.ask("/send", { id: letter.id, count: 3 });
  w.pass(UNDO_MS + 1000);
  await w.letters.tick();
  assert.equal(w.sent.length, 3);
  assert.deepEqual(await w.letters.tick(), { idle: true });
  await w.letters.tick();
  assert.equal(w.sent.length, 3);
});

test("one sent while the last look was closing up still goes", async () => {
  const w = await world({ undoMs: UNDO_MS });
  await w.state.set("letterQueue", { open: true, stamp: "old" });
  const letter = await w.write();
  const list = w.store.list;
  // The press on Send lands between the look at what waits and the end of that look.
  w.store.list = async () => { const rows = await list(); w.store.list = list; return rows; };
  const look = w.letters.tick();
  await w.ask("/send", { id: letter.id, count: 3 });
  await look;
  w.pass(UNDO_MS + 1000);
  await w.letters.tick();
  assert.equal(w.sent.length, 3);
});

test("a few first: the rest wait for a second yes, and nobody gets it twice", async () => {
  const w = await world();
  await manyShops(w, 20);
  const letter = await w.write({ first: true });
  await w.ask("/send", { id: letter.id, count: 23 });
  assert.equal(w.sent.length, 3);
  assert.equal(w.store.rows.get(letter.id).state, "held");
  await w.letters.run();
  assert.equal(w.sent.length, 3);
  await w.ask("/send", { id: letter.id });
  assert.equal(w.sent.length, 23);
  assert.equal(new Set(w.sent.map((m) => m.shopId)).size, 23);
  assert.equal(w.store.rows.get(letter.id).state, "sent");
});

test("one owner gets only so much news a week: the rest waits, a notice doesn't", async () => {
  const w = await world();
  for (let i = 0; i < WEEK_MOST + 1; i += 1) { const letter = await w.write({ who: { groups: [], shopIds: ["moth"] } }); await w.ask("/send", { id: letter.id, count: 1 }); }
  assert.equal(w.sent.length, WEEK_MOST);
  const notice = await w.write({ who: { groups: [], shopIds: ["moth"] } }, "service");
  await w.ask("/send", { id: notice.id, count: 1 });
  assert.equal(w.sent.length, WEEK_MOST + 1);
  w.pass(8 * DAY);
  await w.letters.run();
  assert.equal(w.sent.length, WEEK_MOST + 2);
  assert.equal((await w.ask("/pace", { most: 9 })).status, 400);
  assert.equal((await w.ask("/pace", { most: 1 })).body.weekMost, 1);
});

test("one switch stops every message, whatever starts it, and they go when it is off again", async () => {
  const w = await world();
  await w.ask("/pause", { on: true });
  const letter = await w.write();
  assert.equal((await w.ask("/send", { id: letter.id, count: 3 })).body.letter.state, "waiting");
  await w.letters.run();
  assert.equal(w.sent.length, 0);
  assert.ok((await w.ask("")).body.paused.at);
  await w.ask("/pause", { on: false });
  await w.letters.tick();
  assert.equal(w.sent.length, 3);
  assert.equal((await w.ask("/pause", { on: true }, { ...w.claims(), email: "someone@example.com" })).status, 403);
});

test("a question: a mail filter opening the link counts nothing, a person's answer counts once and can change", async () => {
  const w = await world();
  const ASK = { id: "q", kind: "ask", text: "What next?", answers: ["Selling in person", "Better <emails>"] };
  const letter = await w.write({ blocks: [WORDS, ASK] });
  await w.ask("/send", { id: letter.id, count: 3 });
  const maya = w.sent.find((m) => m.shopId === "northline");
  assert.match(maya.parts.text, /Selling in person: https:/);
  const [one, two] = [hrefOf(maya, 0), hrefOf(maya, 1)];
  assert.match((await w.open(two)).html, /Better &lt;emails&gt;/);
  assert.equal((await w.ask("/result", { id: letter.id })).body.questions[0].answers[1].count, 0);
  const post = (path, words) => w.letters.answer(Object.fromEntries(new URLSearchParams(path.split("?")[1])), words);
  assert.match((await post(one, "At the market\u0007")).html, /Thank you/);
  await post(two, "");
  const { questions, letter: after } = (await w.ask("/result", { id: letter.id })).body;
  assert.deepEqual(questions[0].answers.map((a) => a.count), [0, 1]);
  assert.equal(after.answerCount, 1);
  await post(one, "At the market\u0007");
  assert.deepEqual((await w.ask("/result", { id: letter.id })).body.questions[0].said.map((s) => [s.name, s.words]), [["Northline", "At the market"]]);
  assert.match((await w.open(one.replace("a=0", "a=3"))).html, /run out/);
  assert.match((await w.open(one.replace(/k=[^&]+/, "k=0123456789abcdef"))).html, /run out/);
  assert.match((await w.open(one.replace(/k=[^&]+/, "k=test"))).html, /test/);
  const home = await w.write({ blocks: [ASK], byEmail: false, onHome: true });
  assert.match((await w.ask("/send", { id: home.id })).body.message, /question/);
});

test("a bar and a tile show in the shop's admin for as long as chosen, and can be taken down", async () => {
  const w = await world();
  const letter = await w.write({ byEmail: false, onHome: true, onBar: true, homeDays: 3 });
  await w.ask("/send", { id: letter.id, count: 3 });
  assert.equal(w.sent.length, 0);
  const [shown] = (await w.shopData.get("moth", MESSAGES_DOC)).messages;
  assert.equal(shown.banner, true);
  assert.equal(Date.parse(shown.endsAt) - Date.parse(shown.startsAt), 3 * DAY);
  assert.equal((await w.ask("/result", { id: letter.id })).body.inAdmin, true);
  await w.ask("/take-down", { id: letter.id });
  assert.equal((await w.shopData.get("moth", MESSAGES_DOC)).messages.length, 0);
  assert.equal((await w.ask("/result", { id: letter.id })).body.inAdmin, false);
});

test("one that sends itself: off until switched on, never about the past, once each, in the shop's daytime", async () => {
  const w = await world();
  const { letter } = (await w.ask("/start", { auto: "joined" })).body;
  assert.deepEqual(letter.auto, { when: "joined", days: 1 });
  await w.ask("/save", { ...letter, subject: "Welcome", blocks: [WORDS] });
  assert.match((await w.ask("/send", { id: letter.id })).body.message, /Turn it on/);
  await w.registry.createShop("before", { shopId: "before", pressName: "Before", ownerEmail: "before@example.com", plan: "both", status: "live", createdAt: new Date(w.now() - 30 * 3_600_000).toISOString(), newsAskedAt: "x", newsAskedBy: "before@example.com" });
  assert.equal((await w.ask("/auto", { id: letter.id, on: true })).body.letter.state, "auto");
  assert.equal((await w.ask("/save", { id: letter.id, subject: "No" })).status, 409);
  assert.equal((await w.ask("/remove", { id: letter.id })).status, 409);
  await w.letters.run();
  assert.equal(w.sent.length, 0);
  // Joins at 3 in the morning, Toronto time: the email waits for nine.
  w.pass(DAY - 5 * 3_600_000);
  await w.registry.createShop("after", { shopId: "after", pressName: "After", ownerEmail: "after@example.com", plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "after@example.com" });
  w.pass(DAY);
  await w.letters.run();
  assert.equal(w.sent.length, 0);
  w.pass(7 * 3_600_000);
  await w.letters.run();
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.shopId), ["after"]);
  assert.equal((await w.ask("/auto", { id: letter.id, on: false })).body.letter.state, "draft");
  w.pass(DAY);
  await w.ask("/auto", { id: letter.id, on: true });
  await w.letters.run();
  assert.equal(w.sent.length, 1);
  await w.ask("/auto", { id: letter.id, on: false });
  await w.ask("/remove", { id: letter.id });
  assert.equal(w.store.rows.get(letter.id).state, "gone", "links in what it sent keep working");
});

test("one that sends itself checks again before it goes: a shop that has opened isn't told it hasn't", async () => {
  const w = await world();
  const { letter } = (await w.ask("/start", { auto: "notopen" })).body;
  await w.ask("/save", { ...letter, subject: "Need a hand?", blocks: [WORDS], auto: { when: "notopen", days: 2 } });
  await w.ask("/auto", { id: letter.id, on: true });
  w.pass(-9 * 3_600_000 + DAY);
  await w.registry.createShop("slow", { shopId: "slow", pressName: "Slow", ownerEmail: "slow@example.com", plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "slow@example.com" });
  w.pass(2 * DAY + 1000);
  await w.letters.run();
  assert.deepEqual(w.store.rows.get(letter.id).list, ["slow"]);
  assert.equal(w.sent.length, 0);
  await w.shopData.set("slow", "settings/website", { design: { showUnderConstruction: false } });
  w.pass(12 * 3_600_000);
  await w.letters.run();
  assert.equal(w.sent.length, 0);
  assert.equal(w.store.rows.get(letter.id).to.slow.why, "passed");
});

test("one that sends itself: a shop that can't be read for a while waits, and gets it once it can", async () => {
  const w = await world();
  const { letter } = (await w.ask("/start", { auto: "notopen" })).body;
  await w.ask("/save", { ...letter, subject: "Need a hand?", blocks: [WORDS], auto: { when: "notopen", days: 2 } });
  await w.ask("/auto", { id: letter.id, on: true });
  w.pass(-9 * 3_600_000 + DAY);
  await w.registry.createShop("slow", { shopId: "slow", pressName: "Slow", ownerEmail: "slow@example.com", plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "slow@example.com" });
  w.pass(2 * DAY + 1000);
  await w.letters.run();
  assert.deepEqual(w.store.rows.get(letter.id).list, ["slow"]);
  w.pass(12 * 3_600_000);
  const get = w.shopData.get;
  w.shopData.get = async (shopId, path) => { if (path === "settings/website") throw new Error("pretend error"); return get.call(w.shopData, shopId, path); };
  await w.letters.run();
  assert.equal(w.store.rows.get(letter.id).to.slow, undefined, "nothing is decided about a shop that wasn't read");
  w.shopData.get = get;
  w.pass(3_600_000);
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.shopId), ["slow"]);
});

test("one that sends itself: emails lost in an outage can be tried again, and it stays on", async () => {
  let down = true;
  const w = await world({ waiting: [], undoMs: UNDO_MS, emailFails: () => down });
  const { letter } = (await w.ask("/start", { auto: "joined" })).body;
  await w.ask("/save", { ...letter, subject: "Hello", blocks: [WORDS] });
  await w.ask("/auto", { id: letter.id, on: true });
  w.pass(MIN);
  await w.registry.createShop("after", { shopId: "after", pressName: "After", ownerEmail: "after@example.com", plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "after@example.com" });
  w.pass(DAY + 2 * 3_600_000);
  for (let i = 0; i < 8; i += 1) { await w.letters.run(); w.pass(DAY); }
  assert.equal((await w.ask("/result", { id: letter.id })).body.letter.failed, 1);
  down = false;
  assert.equal((await w.ask("/retry", { id: letter.id })).body.letter.state, "auto");
  w.pass(UNDO_MS + 1);
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.shopId), ["after"]);
  assert.equal((await w.ask("/retry", { id: letter.id })).status, 409);
});

test("someone whose place comes up while others are being written to isn't told about waiting", async () => {
  let w;
  w = await world({ emailFails: (m) => { if (m.to === "one@example.com") w.invites.placed = true; return false; }, waiting: ["one", "two"].map((n) => ({ email: `${n}@example.com`, name: n, firstSignedUpAt: "2027-01-01T12:00:00.000Z" })) });
  const get = w.invites.get;
  w.invites.get = async (id) => (w.invites.placed ? { id } : get.call(w.invites, id));
  const { letter } = (await w.ask("/start", { start: "waiting" })).body;
  await w.ask("/save", { ...letter, subject: "Soon", blocks: [{ ...WORDS, text: "Hello {name}" }], who: { groups: ["waiting"], shopIds: [] } });
  await w.ask("/send", { id: letter.id });
  assert.deepEqual(w.sent.map((m) => m.to), ["one@example.com"]);
  assert.deepEqual(Object.values(w.store.rows.get(letter.id).to).map((t) => t.why ?? null), [null, "passed"]);
});

test("the moments", () => {
  const now = Date.parse("2027-01-10T12:00:00Z");
  const since = "2027-01-01T00:00:00.000Z";
  const shop = { joinedAt: "2027-01-02T12:00:00.000Z", open: true, sold: false, firstOrderAt: null, lastOrderOn: "2026-11-20" };
  const due = (when, days, more = {}, opened = null) => Boolean(momentDue(when, days, { ...shop, ...more }, { since, now, opened }));
  assert.equal(due("joined", 7), true);
  assert.equal(due("joined", 9), false);
  assert.equal(due("joined", 0), false, "more than a week late is too late");
  assert.equal(due("notopen", 7), false);
  assert.equal(due("notopen", 7, { open: false }), true);
  assert.equal(due("opened", 3, {}, "2027-01-06T12:00:00.000Z"), true);
  assert.equal(due("opened", 3), false, "open before anybody looked");
  assert.equal(due("nosale", 3, { sold: true }, "2027-01-06T12:00:00.000Z"), false);
  assert.equal(due("sale", 1, { firstOrderAt: "2027-01-08T12:00:00Z" }), true);
  assert.equal(due("quiet", 45), true);
  assert.equal(due("waiting", 7), false);
  assert.equal(due("waiting", 7, { person: true }), true);
  assert.equal(MOMENTS.every((m) => m.days <= m.most), true);
});

test("the ready ones start whole, and a gap left in brackets can't be sent", () => {
  for (const { id } of READY) {
    const letter = readyLetter(id, { site: "https://platform.example" });
    assert.ok(letter.subject && letter.blocks.length, id);
    const problem = missing(letter);
    if (problem) assert.ok(unfilled(letter), `${id}: ${problem}`);
  }
  assert.match(missing(readyLetter("slow")), /\[time\]/);
  assert.equal(readyLetter("asknews", { site: "https://platform.example" }).byEmail, false, "asking for a yes by email would itself be news");
  assert.equal(leftOut({ start: "new", who: { groups: ["every"] } }, { email: "a@b.example", asked: false, stopped: null }), "notasked");
});

test("Today says when the first few have it, when many were lost, and when a stop holds some back", async () => {
  const w = await world({ emailFails: (m) => /^more[0-4]$/.test(m.shopId) });
  await manyShops(w, 12);
  const letter = await w.write({ first: true });
  await w.ask("/send", { id: letter.id, count: 15 });
  assert.deepEqual((await w.letters.needs()).map((n) => [n.what, n.count, n.go]), [["look", 13, `#messages/${letter.id}`]]);
  await w.ask("/pause", { on: true });
  await w.ask("/send", { id: letter.id });
  assert.deepEqual((await w.letters.needs()).map((n) => n.what), ["stopped"]);
  await w.ask("/pause", { on: false });
  for (let i = 0; i < 6; i += 1) { w.pass(DAY); await w.letters.run(); }
  assert.deepEqual((await w.letters.needs()).map((n) => [n.what, n.count]), [["lost", 5]]);
  assert.equal((await w.ask("/retry", { id: letter.id })).body.letter.state, "waiting");
  assert.equal((await w.letters.needs()).length, 0);
});

// What a second reader found before this went live (28 December 2026).
test("someone waiting who stops, joins again and stops again is stopped", async () => {
  const people = structuredClone(waiting.slice(0, 1));
  const w = await world({ waiting: people });
  const send = async () => { const { letter } = (await w.ask("/start", { kind: "waiting" })).body; await w.ask("/save", { ...letter, subject: "News", blocks: [WORDS] }); return w.ask("/send", { id: letter.id }); };
  await send();
  const stop = hrefOf(w.sent[0]);
  await w.open(stop, {}, "POST");
  w.pass(DAY);
  people[0].lastSignedUpAt = w.now().toISOString();
  assert.match((await w.open(stop)).html, /Stop the news\?/);
  await send();
  assert.equal(w.sent.length, 2);
  w.pass(DAY);
  await w.open(stop, {}, "POST");
  await send();
  assert.equal(w.sent.length, 2);
});

test("a list of stops that can't be read sends nothing to the waiting list, and holds up nobody else", async () => {
  const w = await world({ waiting });
  const { letter } = (await w.ask("/start", { kind: "waiting" })).body;
  await w.ask("/save", { ...letter, subject: "News", blocks: [WORDS], when: { day: "2027-01-05", time: "20:00" } });
  await w.ask("/send", { id: letter.id });
  w.pass(DAY);
  const get = w.state.get;
  w.state.get = async (name) => { if (name === "letterStops") throw new Error("down"); return get(name); };
  const shops = await w.write();
  await w.ask("/send", { id: shops.id });
  assert.deepEqual([...new Set(w.sent.map((m) => m.kind))], ["shop-news"]);
  w.state.get = get;
  await w.letters.run();
  assert.ok(w.sent.some((m) => m.kind === "waitlist-news"));
});

test("two servers sending at the same moment send each one once", async () => {
  const slow = [];
  const w = await world({ undoMs: UNDO_MS });
  await manyShops(w, 20);
  const make = () => createLetters({ ...w.parts, email: { sendPlatform: async (m) => { await new Promise((r) => setTimeout(r, 2)); slow.push(m.shopId); } } });
  const letter = await w.write();
  await w.ask("/send", { id: letter.id });
  w.pass(UNDO_MS + 1);
  await Promise.all([make().run(), make().run()]);
  await make().run();
  assert.equal(slow.length, 23);
  assert.equal(new Set(slow).size, 23);
});

test("a stop counts from that moment, halfway too: everybody's, and one owner's own", async () => {
  let w;
  let n = 0;
  w = await world({ emailFails: () => { n += 1; if (n === 3) w.state.docs.set("letterPause", { on: true, at: "x", by: "y" }); return false; } });
  await manyShops(w, 20);
  const letter = await w.write();
  await w.ask("/send", { id: letter.id });
  assert.equal(w.sent.length, 3);
  const other = await world({ emailFails: (m) => { if (m.shopId === "northline") other.registry.updateShop("moth", { newsStoppedAt: "2027-01-05T13:00:00.000Z" }); return false; } });
  const second = await other.write();
  await other.ask("/send", { id: second.id });
  assert.deepEqual(other.sent.map((m) => m.shopId).sort(), ["harbor", "northline"]);
});

test("stopped, changed and sent again during a run: the old words never go", async () => {
  let w;
  let b;
  const hook = async () => { await w.ask("/hold", { id: b.id }); await w.ask("/save", { id: b.id, subject: "New words" }); await w.ask("/send", { id: b.id }); };
  let done = false;
  w = await world({ undoMs: UNDO_MS });
  const send = w.parts.email.sendPlatform;
  w.parts.email.sendPlatform = async (m) => { if (!done) { done = true; await hook(); } return send(m); };
  const a = await w.write({ subject: "First", who: { groups: [], shopIds: ["moth"] } });
  await w.ask("/send", { id: a.id });
  w.pass(1);
  b = await w.write({ subject: "Old words", who: { groups: [], shopIds: ["harbor"] } });
  await w.ask("/send", { id: b.id });
  w.pass(UNDO_MS + 1);
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.data.subject), ["First"]);
  w.pass(UNDO_MS + 1);
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.data.subject), ["First", "New words"]);
});

test("a few first on a chosen day: the second yes works the next day, with its own five minutes", async () => {
  const w = await world({ undoMs: UNDO_MS });
  await manyShops(w, 20);
  const letter = await w.write({ first: true, onHome: true, homeDays: 1, when: { day: "2027-01-05", time: "06:00" } });
  await w.ask("/send", { id: letter.id });
  await w.letters.run();
  assert.equal(w.sent.length, 0, "an hour already past still waits its five minutes");
  w.pass(4 * 3_600_000);
  await w.letters.run();
  assert.equal(w.sent.length, 3);
  w.pass(2 * DAY);
  assert.equal((await w.ask("/send", { id: letter.id })).status, 200);
  await w.letters.run();
  assert.equal(w.sent.length, 3);
  w.pass(UNDO_MS + 1);
  await w.letters.tick();
  assert.equal(w.sent.length, 23);
  assert.equal((await w.shopData.get("more19", MESSAGES_DOC)).messages.length, 1, "a card for one day shows for the shops that got it later");
});

test("a message with a mistake can be taken down after stopping the rest", async () => {
  const w = await world();
  await manyShops(w, 20);
  const letter = await w.write({ first: true, onHome: true, onBar: true });
  await w.ask("/send", { id: letter.id });
  assert.equal((await w.ask("/take-down", { id: letter.id })).status, 200);
  assert.equal((await w.shopData.get(w.sent[0].shopId, MESSAGES_DOC)).messages.length, 0);
  await w.ask("/send", { id: letter.id });
  assert.equal(w.sent.length, 23);
  assert.equal((await w.shopData.get("more19", MESSAGES_DOC))?.messages?.length ?? 0, 0);
});

test("an hour of trouble loses nobody's email", async () => {
  let down = true;
  const w = await world({ emailFails: () => down });
  const letter = await w.write();
  await w.ask("/send", { id: letter.id });
  for (let i = 0; i < 12; i += 1) { w.pass(5 * MIN); await w.letters.tick(); }
  down = false;
  for (let i = 0; i < 8; i += 1) { w.pass(60 * MIN); await w.letters.run(); }
  assert.equal(w.sent.length, 3);
});

test("a shop that can't be read is never told it isn't open", async () => {
  const w = await world();
  const get = w.shopData.get;
  w.shopData.get = async (id, path) => { if (id === "moth") throw new Error("down"); return get(id, path); };
  const moth = (await w.letters.shopsNow()).find((s) => s.shopId === "moth");
  assert.equal(moth.open, null);
  assert.ok(!moth.groups.includes("closed") && !moth.groups.includes("nosale"));
  await w.letters.noteOpened();
  w.shopData.get = get;
  await w.letters.noteOpened();
  assert.equal((await w.state.get("shopsOpened")).shops.moth, null);
});

test("someone who handed their shop on can't choose for the new owner", async () => {
  const w = await world();
  const letter = await w.write();
  await w.ask("/send", { id: letter.id });
  const stop = hrefOf(w.sent.find((m) => m.shopId === "moth"));
  await w.open(stop, {}, "POST");
  await w.registry.updateShop("moth", { ownerEmail: "new@example.com" });
  assert.match((await w.open(`${stop}&back=1`, {}, "POST")).html, /run out/);
  assert.equal(newsChoice(await w.registry.getShop("moth")), "stopped");
});

test("the question reads as it did in the email", async () => {
  const w = await world();
  const ASK = { id: "q", kind: "ask", text: "What would help {shop}?", answers: ["One", "Two"] };
  const letter = await w.write({ blocks: [WORDS, ASK], fr: { subject: "Bonjour", line: "", blocks: { q: { text: "Qu’est-ce qui aiderait {shop} ?", answers: ["Un", "Deux"] } } } });
  await w.ask("/send", { id: letter.id });
  assert.match((await w.open(hrefOf(w.sent.find((m) => m.shopId === "northline"), 0))).html, /What would help Northline\?/);
  const french = (await w.open(hrefOf(w.sent.find((m) => m.shopId === "moth"), 1))).html;
  assert.match(french, /aiderait Moth/);
  assert.match(french, /Deux/);
});

test("the week's most is for a person, not a shop: three shops of one owner count as one reader", async () => {
  const w = await world();
  for (const shopId of ["moth", "harbor", "northline"]) await w.registry.updateShop(shopId, { ownerEmail: "all@example.com", newsAskedBy: "all@example.com" });
  const send = async (who) => { const letter = await w.write({ who }); await w.ask("/send", { id: letter.id }); };
  await send({ groups: ["every"] });
  assert.equal(w.sent.length, 3);
  await send({ groups: [], shopIds: ["moth"] });
  assert.equal(w.sent.length, 4);
  await send({ groups: [], shopIds: ["harbor"] });
  assert.equal(w.sent.length, 4, "the third message this week waits, whichever shop it is for");
});

test("a shop that sold at the till today isn't quiet", async () => {
  const w = await world();
  await w.registry.updateShop("harbor", { sales: { at: "x", earlier: 0, firstOrderOn: "2026-10-02", days: { "2026-10-02": { orders: 1 } }, fair: { "2027-01-04": { orders: 3 } } } });
  const harbor = (await w.letters.shopsNow()).find((s) => s.shopId === "harbor");
  assert.equal(harbor.lastOrderOn, "2027-01-04");
  assert.ok(!harbor.groups.includes("gonequiet"));
});

test("two servers with two messages for one owner still keep to the week's most", async () => {
  const w = await world({ undoMs: UNDO_MS });
  const only = { groups: [], shopIds: ["moth"] };
  for (const subject of ["One", "Two", "Three"]) { const letter = await w.write({ subject, who: only }); await w.ask("/send", { id: letter.id }); }
  w.pass(UNDO_MS + 1);
  const slow = [];
  const make = () => createLetters({ ...w.parts, email: { sendPlatform: async (m) => { await new Promise((r) => setTimeout(r, 3)); slow.push(m.data.subject); } } });
  const answers = await Promise.all([make().run(), make().run(), make().run()]);
  assert.equal(slow.length, WEEK_MOST);
  assert.equal(answers.filter((a) => a.busy).length, 2);
  // A server that died while sending holds the others up for three minutes, not for good.
  await w.state.set("letterRun", { by: "gone", until: new Date(w.now().getTime() + 3 * MIN).toISOString() });
  assert.equal((await make().run()).busy, true);
  w.pass(8 * DAY);
  assert.equal((await make().run()).sent, 1);
});

test("a shop that first sells months after joining is written to about it too", async () => {
  const w = await world({ waiting: [] });
  await w.registry.updateShop("harbor", { sales: { at: "x", earlier: null, firstOrderOn: null, days: { "2027-01-03": { orders: 1 } }, fair: {} } });
  await w.shopData.set("harbor", "firstWeek/start", { done: { firstSale: "2027-01-03T21:14:00.000Z" } });
  assert.equal((await w.letters.shopsNow()).find((s) => s.shopId === "harbor").firstOrderAt, "2027-01-03T21:14:00.000Z");
  await w.registry.updateShop("harbor", { sales: { at: "x", earlier: 0, firstOrderOn: "2027-01-02", days: {}, fair: {} } });
  assert.equal((await w.letters.shopsNow()).find((s) => s.shopId === "harbor").firstOrderAt, "2027-01-02T12:00:00Z");
});

test("a shop is still quiet when its last order is months behind", async () => {
  const w = await world({ waiting: [] });
  await w.registry.updateShop("harbor", { sales: { at: "x", earlier: 4, firstOrderOn: "2026-05-02", lastOrderOn: "2026-08-02", days: {}, fair: {} } });
  assert.ok((await w.letters.shopsNow()).find((s) => s.shopId === "harbor").groups.includes("gonequiet"));
});

test("a button changed after it went out: an old email still opens what it opened", async () => {
  const w = await world({ waiting: [] });
  const { letter } = (await w.ask("/start", { auto: "joined" })).body;
  const button = (to) => ({ id: "b", kind: "button", words: "Read it", to });
  await w.ask("/save", { ...letter, subject: "Hello", blocks: [WORDS, button("https://old.example/a")] });
  await w.ask("/auto", { id: letter.id, on: true });
  w.pass(MIN);
  await w.registry.createShop("after", { shopId: "after", pressName: "After", ownerEmail: "after@example.com", plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "after@example.com" });
  w.pass(DAY + 2 * 3_600_000);
  await w.letters.run();
  const old = Object.fromEntries(new URLSearchParams(w.sent[0].data.blocks.find((b) => b.kind === "button").link.split("?")[1]));
  const off = (await w.ask("/auto", { id: letter.id, on: false })).body.letter;
  const mine = off.blocks.find((b) => b.kind === "button");
  await w.ask("/save", { id: letter.id, blocks: [WORDS, { ...mine, to: "https://new.example/b" }] });
  assert.equal(await w.letters.go(old), "https://old.example/a");
  await w.ask("/save", { id: letter.id, blocks: [WORDS] });
  assert.equal(await w.letters.go(old), "https://old.example/a");
});

test("a question changed after it went out: an old email still answers its own", async () => {
  const w = await world({ waiting: [] });
  const { letter } = (await w.ask("/start", { auto: "joined" })).body;
  const ASK = { id: "q", kind: "ask", text: "What helps?", answers: ["Stock", "Emails"] };
  await w.ask("/save", { ...letter, subject: "Hello", blocks: [WORDS, ASK], fr: { subject: "Bonjour", line: "", blocks: { q: { text: "Quoi ?", answers: ["Stock", "Courriels"] } } } });
  await w.ask("/auto", { id: letter.id, on: true });
  w.pass(MIN);
  await w.registry.createShop("after", { shopId: "after", pressName: "After", ownerEmail: "after@example.com", plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "after@example.com" });
  w.pass(DAY + 2 * 3_600_000);
  await w.letters.run();
  assert.equal(w.sent.length, 1);
  const old = hrefOf(w.sent[0], 0);
  const off = (await w.ask("/auto", { id: letter.id, on: false })).body.letter;
  const ask = off.blocks.find((b) => b.kind === "ask");
  assert.notEqual(ask.id, "q");
  assert.equal(off.fr.blocks[ask.id].text, "Quoi ?");
  await w.ask("/save", { id: letter.id, blocks: [WORDS, { ...ask, answers: ["Bookings", "Reviews"] }] });
  assert.match((await w.open(old)).html, /Stock/);
  await w.letters.answer(Object.fromEntries(new URLSearchParams(old.split("?")[1])), "");
  const { questions } = (await w.ask("/result", { id: letter.id })).body;
  assert.deepEqual(questions.map((q) => q.answers.map((a) => [a.words, a.count])), [[["Bookings", 0], ["Reviews", 0]], [["Stock", 1], ["Emails", 0]]]);
});

test("a first sale while others are being written to: that shop isn't told it has none", async () => {
  let w;
  w = await world({ emailFails: (m) => { if (m.shopId === "one") w.registry.updateShop("two", { sales: { at: "x", earlier: 0, firstOrderOn: "2027-01-05", days: { "2027-01-05": { orders: 1 } } } }); return false; } });
  const { letter } = (await w.ask("/start", { auto: "nosale" })).body;
  await w.ask("/save", { ...letter, subject: "Ideas", blocks: [WORDS], auto: { when: "nosale", days: 2 } });
  await w.ask("/auto", { id: letter.id, on: true });
  for (const shopId of ["one", "two"]) {
    await w.registry.createShop(shopId, { shopId, pressName: shopId, ownerEmail: `${shopId}@example.com`, plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: `${shopId}@example.com` });
    await w.shopData.set(shopId, "settings/website", { design: { showUnderConstruction: false } });
  }
  await w.letters.noteOpened();
  w.pass(2 * DAY + 2 * 3_600_000);
  await w.letters.run();
  assert.deepEqual(w.sent.map((m) => m.shopId), ["one"]);
  assert.equal(w.store.rows.get(letter.id).to.two.why, "passed");
});

test("a bar stays up when newer cards take the place of its card on Home", async () => {
  const w = await world();
  for (let i = 0; i < 4; i += 1) { const letter = await w.write({ byEmail: false, onHome: true, onBar: true, blocks: [{ ...TILE, title: `Card ${i}` }, WORDS] }); await w.ask("/send", { id: letter.id }); w.pass(MIN); }
  const { messages } = await w.shopData.get("moth", MESSAGES_DOC);
  assert.equal(messages.length, 4);
  assert.deepEqual(messages.map((m) => Boolean(m.card)), [false, true, true, true]);
});

test("one that sends itself: a shop that left the group before its email goes doesn't get it", async () => {
  const w = await world();
  const { letter } = (await w.ask("/start", { auto: "joined" })).body;
  await w.ask("/save", { ...letter, subject: "Your trial", blocks: [WORDS], who: { groups: ["trial"] } });
  await w.ask("/auto", { id: letter.id, on: true });
  w.pass(-9 * 3_600_000 + DAY);
  await w.registry.createShop("new", { shopId: "new", pressName: "New", ownerEmail: "new@example.com", plan: "both", status: "live", billing: { status: "trialing" }, createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "new@example.com" });
  w.pass(DAY + 1000);
  await w.letters.run();
  assert.deepEqual(w.store.rows.get(letter.id).list, ["new"]);
  await w.registry.updateShop("new", { billing: { status: "active" } });
  w.pass(12 * 3_600_000);
  await w.letters.run();
  assert.equal(w.sent.length, 0);
});

test("a shop that closed gets no news and nothing that sends itself, but still hears what it must know", async () => {
  for (const closed of [{ billing: { status: "canceled", access: "closed" } }, { closure: { at: "2027-01-01" } }]) {
    const w = await world();
    await w.registry.updateShop("harbor", closed);
    const news = await w.write();
    await w.ask("/send", { id: news.id });
    assert.deepEqual(w.sent.map((m) => m.shopId).sort(), ["moth", "northline"]);
    assert.equal(w.store.rows.get(news.id).to.harbor.why, "ended");
    // Picked by name, it is written to: a word to somebody who left is yours to send.
    const back = await w.write({ who: { groups: [], shopIds: ["harbor"] } });
    await w.ask("/send", { id: back.id });
    assert.equal(w.sent.at(-1).shopId, "harbor");
    const must = await w.write({}, "must");
    await w.ask("/save", { ...must, notice: "terms", takesEffect: "2027-03-01" });
    await w.ask("/send", { id: must.id });
    assert.equal(w.sent.filter((m) => m.kind === "shop-notice" && m.shopId === "harbor").length, 1);
  }
  const w = await world();
  const { letter } = (await w.ask("/start", { auto: "joined" })).body;
  await w.ask("/save", { ...letter, subject: "Welcome", blocks: [WORDS] });
  await w.ask("/auto", { id: letter.id, on: true });
  w.pass(3_600_000);
  await w.registry.createShop("brief", { shopId: "brief", pressName: "Brief", ownerEmail: "brief@example.com", plan: "both", status: "live", createdAt: w.now().toISOString(), newsAskedAt: "x", newsAskedBy: "brief@example.com" });
  await w.registry.updateShop("brief", { billing: { status: "canceled", access: "closed" } });
  w.pass(DAY + 3_600_000);
  await w.letters.run();
  assert.equal(w.sent.length, 0);
});
