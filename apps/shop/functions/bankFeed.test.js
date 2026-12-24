// Bank feed (beta): the shop's server collects its bank transactions from the platform's bank door, keeps them waiting
// until the owner decides each one, and never loses or repeats a line. A pretend door and database stand in.
import { describe, expect, test } from "vitest";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { bankFeedActions } = require("./bankFeed.js");
const { readShopConfig } = require("./shopConfig.js");
const { usesPlatformServices } = require("./platformKey.js");

const URL_ = "https://platform.example/api/bank-feed";
const KEY = "service-key-moth-press-0123456789abcdef0123";
const NOW = Date.parse("2026-11-13T16:00:00Z");

/** A small in-memory Firestore: docs with get/set/update/delete and a limited list. */
function fakeDb() {
  const data = new Map();
  const col = (name) => { if (!data.has(name)) data.set(name, new Map()); return data.get(name); };
  const ref = (name, id) => ({
    id,
    get: async () => ({ id, exists: col(name).has(id), data: () => structuredClone(col(name).get(id)) }),
    set: async (value) => { col(name).set(id, structuredClone(value)); },
    update: async (value) => { col(name).set(id, { ...col(name).get(id), ...structuredClone(value) }); },
    delete: async () => { col(name).delete(id); },
  });
  const list = (name, max = Infinity) => ({
    limit: (n) => list(name, n),
    get: async () => ({ docs: [...col(name).entries()].slice(0, max).map(([id, d]) => ({ id, ref: ref(name, id), data: () => structuredClone(d) })) }),
  });
  return { data, col, collection: (name) => ({ doc: (id) => ref(name, id), ...list(name) }) };
}

const line = (id, cents, extra = {}) => ({ id, bankId: "bank01", date: "2026-11-10", cents, currency: "CAD", name: `LINE ${id}`, account: "Chequing ••1234", ...extra });

/** A pretend bank door: the add-on, the banks and the pages of lines waiting at the bank. */
function fakeDoor({ available = true, on = true, banks = [{ id: "bank01", name: "First Platypus Bank", accounts: ["Chequing ••1234"], connectedAt: "2026-11-13T15:00:00.000Z" }], pages = [] } = {}) {
  const state = { available, on, banks: [...banks], pages: [...pages], calls: [], down: false };
  const fetch = async (url, init) => {
    if (state.down) throw new Error("socket hang up");
    const { op, args } = JSON.parse(init.body);
    state.calls.push({ url, op, args, shop: init.headers["X-Shop-Id"], auth: init.headers.Authorization });
    const json = (status, body) => ({ ok: status < 400, status, json: async () => body });
    const view = () => ({ ok: true, available: state.available, addOn: { on: state.on, price: "CA$4", extraPrice: "CA$1.50", included: 2 }, banks: state.on ? state.banks : [] });
    if (op === "bank.status") return json(200, view());
    if (op === "bank.linkToken") return state.on ? json(200, { ok: true, token: "link-sandbox-1" }) : json(409, { ok: false, message: "Add the bank feed to your plan first, under Settings › Plan." });
    if (op === "bank.connect") { state.banks.push({ id: "bank02", name: args.bankName, accounts: ["Savings ••9"], connectedAt: "now" }); return json(200, view()); }
    if (op === "bank.signedIn") return json(200, view());
    if (op === "bank.disconnect") { state.banks = state.banks.filter((b) => b.id !== args.bankId); return json(200, view()); }
    if (op === "bank.pull") {
      const at = Number(args.cursors?.bank01 || 0);
      const page = state.pages[at];
      return json(200, { ok: true, banks: page ? [{ bankId: "bank01", lines: page.lines || [], removed: page.removed || [], cursor: String(at + 1), more: at + 1 < state.pages.length }] : [{ bankId: "bank01", lines: [], removed: [], cursor: String(at), more: false }], needsSignIn: [], failed: [] });
    }
    return json(400, { ok: false, message: "Unknown call." });
  };
  return { state, fetch };
}

function build({ door = fakeDoor(), role = "admin", url = URL_ } = {}) {
  const db = fakeDb();
  const refuse = async (_req, res) => { res.status(403).json({ error: "Not allowed." }); return null; };
  const person = async () => ({ email: "owner@example.com" });
  const clock = { now: NOW };
  const actions = bankFeedActions({
    url, shopId: () => "moth-press", serviceKey: () => KEY, db, fetch: door.fetch, now: () => clock.now,
    requireAdmin: role === "admin" ? person : refuse, requireBooksReader: role === "nobody" ? refuse : person,
  });
  const ask = async (step, extra = {}) => {
    const res = { code: 200, body: null, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
    await actions.handleBankFeed({ body: { action: "bankFeed", step, ...extra } }, res);
    return res;
  };
  return { db, door, actions, ask, clock };
}

describe("bank feed on the shop's server", () => {
  test("without the door the page says it is opening soon, and nothing is asked", async () => {
    const w = build({ url: "" });
    expect((await w.ask("status")).body).toEqual({ available: false, addOn: { on: false, price: "", extraPrice: "", included: 2 }, banks: [], checkedAt: "", waiting: [], matches: [], accounts: [], lines: [] });
    expect(w.door.state.calls).toEqual([]);
  });

  test("the bookkeeper may look but not connect, decide or disconnect; a stranger sees nothing", async () => {
    const w = build({ role: "bookkeeper" });
    expect((await w.ask("status")).code).toBe(200);
    for (const [step, extra] of [["linkToken", {}], ["check", {}], ["decide", { matches: [{ lineId: "tx-1", kind: "skipped", ref: "" }] }], ["disconnect", { bankId: "bank01" }]]) {
      expect((await w.ask(step, extra)).code).toBe(403);
    }
    expect((await build({ role: "nobody" }).ask("status")).code).toBe(403);
  });

  test("a check collects every page once, as this shop, and a second check adds nothing", async () => {
    const door = fakeDoor({ pages: [{ lines: [line("tx-1", -4250), line("tx-2", 18025)] }, { lines: [line("tx-3", -900, { pending: true })] }] });
    const w = build({ door });
    const first = (await w.ask("check")).body;
    expect(first.waiting.map((l) => [l.id, l.cents, l.pending ?? false])).toEqual([["tx-1", -4250, false], ["tx-2", 18025, false], ["tx-3", -900, true]]);
    expect(first.checkedAt).toBe("2026-11-13T16:00:00.000Z");
    expect(first.banks[0].name).toBe("First Platypus Bank");
    const pull = door.state.calls.find((c) => c.op === "bank.pull");
    expect([pull.url, pull.shop, pull.auth]).toEqual([`${URL_}/shop`, "moth-press", `Bearer ${KEY}`]);
    expect(w.db.col("bankFeedState").get("main").cursors).toEqual({ bank01: "2" });
    w.clock.now += 60_000;
    expect((await w.ask("check")).body.waiting).toHaveLength(3);
    // Pressed twice within seconds: the bank isn't asked again.
    const asked = door.state.calls.filter((c) => c.op === "bank.pull").length;
    await w.ask("check");
    expect(door.state.calls.filter((c) => c.op === "bank.pull")).toHaveLength(asked);
  });

  test("a decided line leaves the list, keeps its decision when the bank sends it again, and a pending one can't be decided", async () => {
    const door = fakeDoor({ pages: [{ lines: [line("tx-1", -4250), line("tx-2", 18025), line("tx-3", -900, { pending: true })] }] });
    const w = build({ door });
    await w.ask("check");
    const after = (await w.ask("decide", { matches: [{ lineId: "tx-1", kind: "expense", ref: "35" }, { lineId: "tx-2", kind: "payout", ref: "po_1" }, { lineId: "tx-3", kind: "skipped", ref: "" }, { lineId: "tx-gone", kind: "skipped", ref: "" }] })).body;
    expect(after.waiting.map((l) => l.id)).toEqual(["tx-3"]);
    expect(after.matches).toEqual([{ lineId: "tx-1", kind: "expense", ref: "35" }, { lineId: "tx-2", kind: "payout", ref: "po_1" }]);
    // The bank corrects tx-1's words and settles the pending line under a new id.
    door.state.pages.push({ lines: [line("tx-1", -4250, { name: "CANVA PTY" }), line("tx-4", -900)], removed: ["tx-3", "tx-2"] });
    w.clock.now += 60_000;
    const next = (await w.ask("check")).body;
    expect(next.waiting.map((l) => l.id)).toEqual(["tx-4"]);
    expect(next.matches.map((m) => m.lineId)).toEqual(["tx-1", "tx-2"]);
    expect(w.db.col("bankFeed").get("tx-1")).toMatchObject({ name: "CANVA PTY", state: "expense", ref: "35" });
  });

  test("bad requests are refused before the platform is asked", async () => {
    const w = build();
    for (const [step, extra] of [["everything", {}], ["decide", { matches: [] }], ["decide", { matches: [{ lineId: "tx-1", kind: "paid", ref: "x" }] }], ["decide", { matches: [{ lineId: "tx-1", kind: "expense", ref: "" }] }], ["disconnect", {}], ["linkToken", { bankId: "../x" }]]) {
      expect((await w.ask(step, extra)).code).toBe(400);
    }
    expect(w.door.state.calls).toEqual([]);
  });

  test("connecting collects the new bank's lines; disconnecting removes its waiting lines but keeps decisions", async () => {
    const door = fakeDoor({ pages: [{ lines: [line("tx-1", -4250), line("tx-2", -100)] }] });
    const w = build({ door });
    expect((await w.ask("linkToken")).body).toEqual({ token: "link-sandbox-1" });
    const connected = (await w.ask("connect", { publicToken: "public-sandbox-1", bankName: "Second Bank" })).body;
    expect(connected.banks.map((b) => b.name)).toEqual(["First Platypus Bank", "Second Bank"]);
    expect(connected.waiting).toHaveLength(2);
    expect(door.state.calls.find((c) => c.op === "bank.connect").args).toEqual({ publicToken: "public-sandbox-1", bankName: "Second Bank", by: "owner@example.com" });
    await w.ask("decide", { matches: [{ lineId: "tx-1", kind: "skipped", ref: "" }] });
    const left = (await w.ask("disconnect", { bankId: "bank01" })).body;
    expect([left.banks.map((b) => b.id), left.waiting, left.matches]).toEqual([["bank02"], [], [{ lineId: "tx-1", kind: "skipped", ref: "" }]]);
    expect(w.db.col("bankFeedState").get("main").cursors).toEqual({});
  });

  test("the add-on turned off: the page shows no banks or lines, and the platform's refusal is passed on in plain words", async () => {
    const door = fakeDoor({ pages: [{ lines: [line("tx-1", -4250)] }] });
    const w = build({ door });
    await w.ask("check");
    door.state.on = false;
    const off = (await w.ask("status")).body;
    expect([off.available, off.addOn.on, off.banks, off.waiting]).toEqual([true, false, [], []]);
    const refused = await w.ask("linkToken");
    expect([refused.code, refused.body.error]).toEqual([409, "Add the bank feed to your plan first, under Settings › Plan."]);
  });

  test("the sweep collects only for a shop with a bank connected, and a platform that is down is logged, not thrown", async () => {
    const door = fakeDoor({ pages: [{ lines: [line("tx-1", -4250)] }] });
    const w = build({ door });
    expect(await w.actions.sweepBankFeed()).toEqual({ ran: false });
    expect(door.state.calls).toEqual([]);
    await w.ask("check");
    door.state.pages.push({ lines: [line("tx-2", -100)] });
    expect(await w.actions.sweepBankFeed()).toEqual({ ran: true });
    expect(w.db.col("bankFeed").has("tx-2")).toBe(true);
    door.state.down = true;
    expect((await w.actions.sweepBankFeed()).ran).toBe(false);
  });

  test("the door's address is read from the shop's settings (https only) and needs the platform key", () => {
    const on = readShopConfig({ GCLOUD_PROJECT: "lmb-test-shop", PLATFORM_BANK_FEED_URL: "https://platform.example/api/bank-feed/" });
    expect(on.platformBankFeedUrl).toBe("https://platform.example/api/bank-feed");
    expect(usesPlatformServices(on)).toBe(true);
    expect(readShopConfig({ GCLOUD_PROJECT: "lmb-test-shop", PLATFORM_BANK_FEED_URL: "http://plain.example" }).platformBankFeedUrl).toBe("");
  });
});

describe("bank files, with no bank connected and nothing to pay", () => {
  const account = { name: "Chequing", kind: "everyday", currency: "CAD" };
  const l = (date, cents, name = "EXAMPLE") => ({ date, cents, name });
  const file = [l("2026-11-02", 10000, "DEPOSIT"), l("2026-11-05", -450, "COFFEE"), l("2026-11-05", -450, "COFFEE")];
  const balanceOf = (body, id) => {
    const a = body.accounts.find((x) => x.id === id);
    return a.start.cents + body.lines.filter((x) => x.accountId === id && x.date > a.start.date).reduce((t, x) => t + x.cents, 0);
  };

  test("a file's lines wait to be sorted, the platform is never asked, and looking first saves nothing", async () => {
    const w = build({ url: "" });
    expect((await w.ask("addFile", { account, lines: file, preview: true })).body).toEqual({ fresh: 3, already: 0, tooOld: 0 });
    expect(w.db.col("bankFeed").size).toBe(0);
    const body = (await w.ask("addFile", { account, lines: file, said: { date: "2026-11-05", cents: 59100 } })).body;
    expect(body.waiting).toHaveLength(3);
    expect(body.accounts[0]).toMatchObject({ name: "Chequing", kind: "everyday", start: { date: "2026-11-01", cents: 50000 }, said: { date: "2026-11-05", cents: 59100 } });
    expect(balanceOf(body, body.added.accountId)).toBe(59100);
    expect(w.door.state.calls).toEqual([]);
  });

  test("the same line never comes in twice, even with other words, and two alike on one day both stay", async () => {
    const w = build({ url: "" });
    const id = (await w.ask("addFile", { account, lines: file })).body.added.accountId;
    const again = (await w.ask("addFile", { account: { id }, lines: [l("2026-11-02", 10000, "Deposit at branch 12"), ...file.slice(1), l("2026-11-05", -450, "BAKERY"), l("2026-11-09", -900, "PAPER")] })).body;
    expect(again.added).toMatchObject({ fresh: 2, already: 3 });
    expect(again.waiting.map((x) => x.name).sort()).toEqual(["BAKERY", "COFFEE", "COFFEE", "DEPOSIT", "PAPER"]);
    expect((await w.ask("addFile", { account, lines: file })).body.error).toContain("already have an account called Chequing");
  });

  test("an older file moves the start back and today's balance stays; a line the bank doesn't have shows as a difference", async () => {
    const w = build({ url: "" });
    const id = (await w.ask("addFile", { account, lines: file, said: { date: "2026-11-05", cents: 59100 } })).body.added.accountId;
    const body = (await w.ask("addFile", { account: { id }, lines: [l("2026-10-10", -2000, "INK")] })).body;
    expect(body.accounts[0].start).toEqual({ date: "2026-10-09", cents: 52000 });
    expect(balanceOf(body, id)).toBe(59100);
    const told = (await w.ask("account", { accountId: id, said: { date: "2026-11-06", cents: 59550 } })).body;
    expect(told.accounts[0].said.cents - balanceOf(told, id)).toBe(450);
    const fixed = (await w.ask("removeLine", { lineId: told.lines.find((x) => x.cents === -450).id })).body;
    expect(balanceOf(fixed, id)).toBe(59550);
  });

  test("lines let go after 400 days are counted inside the start and can't come back", async () => {
    const w = build({ url: "" });
    w.clock.now = Date.parse("2026-11-13T16:00:00Z");
    const first = (await w.ask("addFile", { account, lines: file, said: { date: "2026-11-05", cents: 59100 } })).body;
    const id = first.added.accountId;
    await w.ask("decide", { matches: first.waiting.map((x) => ({ lineId: x.id, kind: "personal", ref: "" })) });
    w.clock.now = Date.parse("2027-12-20T16:00:00Z");
    const later = (await w.ask("addFile", { account: { id }, lines: [l("2027-12-01", 700, "SALE")] })).body;
    const after = (await w.ask("status")).body;
    expect(later.added.fresh).toBe(1);
    expect(after.lines).toHaveLength(1);
    expect(balanceOf(after, id)).toBe(59800);
    expect((await w.ask("addFile", { account: { id }, lines: file, preview: true })).body).toEqual({ fresh: 0, already: 0, tooOld: 3 });
  });

  test("a decision can be taken back; what isn't a line, a stranger's step or a feed line is refused", async () => {
    const w = build({ url: "" });
    const body = (await w.ask("addFile", { account, lines: file })).body, one = body.waiting[0].id;
    expect((await w.ask("decide", { matches: [{ lineId: one, kind: "other", ref: "Loan from my sister" }] })).body.waiting).toHaveLength(2);
    expect((await w.ask("undecide", { lineIds: [one] })).body.waiting).toHaveLength(3);
    expect((await w.ask("decide", { matches: [{ lineId: one, kind: "other", ref: " " }] })).code).toBe(400);
    expect((await w.ask("addFile", { account, lines: [l("2026-13-40", 1)] })).code).toBe(400);
    expect((await w.ask("addFile", { account, lines: [l("2026-11-01", 1.5)] })).code).toBe(400);
    expect((await build({ url: "", role: "bookkeeper" }).ask("addFile", { account, lines: file })).code).toBe(403);
    expect((await w.ask("removeAccount", { accountId: body.added.accountId })).body).toMatchObject({ accounts: [], lines: [] });
  });

  test("a connected bank's accounts take a balance too, and its lines can't be removed", async () => {
    const w = build({ door: fakeDoor({ pages: [{ lines: [line("tx-1", -4250)] }] }) });
    const live = (await w.ask("check")).body.accounts[0];
    expect(live).toMatchObject({ name: "Chequing ••1234", kind: "everyday", bankId: "bank01" });
    const told = (await w.ask("account", { accountId: live.id, said: { date: "2026-11-12", cents: 100000 } })).body;
    expect(balanceOf(told, live.id)).toBe(100000);
    expect((await w.ask("removeLine", { lineId: "tx-1" })).code).toBe(409);
  });

  test("a platform that is down doesn't hide a shop's own bank files", async () => {
    const w = build();
    await w.ask("addFile", { account, lines: file });
    w.door.state.down = true;
    expect((await w.ask("status")).body.waiting).toHaveLength(3);
  });
});
