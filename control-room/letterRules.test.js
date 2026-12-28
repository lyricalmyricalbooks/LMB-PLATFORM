// Messages from the control room: news only to those who asked, the waiting list, five minutes to stop, a few first, the
// week's most, one switch that stops everything, a question's answers, and the ones that send themselves.
import { test } from "node:test";
import assert from "node:assert/strict";
import { BUTTON, DAY, TILE, WORDS, world } from "./letterWorldFakes.js";
import { MOMENTS, READY, leftOut, missing, momentDue, readyLetter, unfilled } from "./letterWords.js";
import { MESSAGES_DOC } from "./messages.js";
import { UNDO_MS, WEEK_MOST } from "./letters.js";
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

test("the moments", () => {
  const now = Date.parse("2027-01-10T12:00:00Z");
  const since = "2027-01-01T00:00:00.000Z";
  const shop = { joinedAt: "2027-01-02T12:00:00.000Z", open: true, sold: false, firstOrderOn: null, lastOrderOn: "2026-11-20" };
  const due = (when, days, more = {}, opened = null) => Boolean(momentDue(when, days, { ...shop, ...more }, { since, now, opened }));
  assert.equal(due("joined", 7), true);
  assert.equal(due("joined", 9), false);
  assert.equal(due("joined", 0), false, "more than a week late is too late");
  assert.equal(due("notopen", 7), false);
  assert.equal(due("notopen", 7, { open: false }), true);
  assert.equal(due("opened", 3, {}, "2027-01-06T12:00:00.000Z"), true);
  assert.equal(due("opened", 3), false, "open before anybody looked");
  assert.equal(due("nosale", 3, { sold: true }, "2027-01-06T12:00:00.000Z"), false);
  assert.equal(due("sale", 1, { firstOrderOn: "2027-01-08" }), true);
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
  for (let i = 0; i < 6; i += 1) await w.letters.run();
  assert.deepEqual((await w.letters.needs()).map((n) => [n.what, n.count]), [["lost", 5]]);
});
