// Products › Launches (launches.js): the list email, who was waiting when it opened, and what the page is told.
import { describe, expect, test } from "vitest";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { launchWhen, launchEmailValues, onLaunchSignup, recordRelease, joinedByWeek, leaveAction, peopleOf, launchActions, waitingFor } = require("./launches");

const ZONE = "America/Los_Angeles";
const DAY = 86400000;
const NOW = Date.parse("2026-12-24T18:00:00Z");

/** Just enough Firestore for these paths: documents by path, equality filters, one ordering. */
function fakeDb(docs) {
  const store = new Map(Object.entries(docs));
  const snap = (path) => ({ id: path.split("/").pop(), exists: store.has(path), data: () => store.get(path), ref: ref(path) });
  const put = (path, data, merge) => store.set(path, merge ? { ...store.get(path), ...data } : data);
  const ref = (path) => ({ path, get: async () => snap(path), delete: async () => store.delete(path), set: async (d, o) => put(path, d, o?.merge), update: async (d) => put(path, d, true) });
  const query = (coll, tests = [], order = null, max = 1e9) => ({
    where: (f, op, v) => query(coll, [...tests, (d) => (op === "in" ? v.includes(d[f]) : op === ">=" ? String(d[f]) >= v : d[f] === v)], order, max),
    orderBy: (f, dir) => query(coll, [...tests, (d) => d[f] !== undefined], [f, dir], max),
    limit: (n) => query(coll, tests, order, n), select: () => query(coll, tests, order, max), doc: (id) => ref(`${coll}/${id}`),
    get: async () => {
      let found = [...store.keys()].filter((p) => p.startsWith(`${coll}/`) && tests.every((t) => t(store.get(p)))).map(snap);
      if (order) found.sort((a, b) => String(a.data()[order[0]]).localeCompare(String(b.data()[order[0]])) * (order[1] === "desc" ? -1 : 1));
      found = found.slice(0, max);
      return { docs: found, empty: !found.length };
    },
  });
  return {
    store, collection: (c) => query(c), getAll: async (...refs) => refs.map((r) => snap(r.path)),
    batch: () => { const work = []; return { set: (r, d, o) => work.push(() => put(r.path, d, o?.merge)), commit: async () => work.forEach((w) => w()) }; },
    runTransaction: async (fn) => fn({ get: async (r) => snap(r.path), update: (r, d) => put(r.path, d, true) }),
  };
}
const vase = { title: "Tall vase", slug: "tall-vase", status: "published", comingSoon: true, launchAt: "2027-01-15T18:00:00.000Z" };
const alert = (email, bookId = "vase", more = {}) => ({ email, bookId, variantId: "", status: "waiting", createdAt: "2026-12-20T10:00:00.000Z", ...more });

describe("the date in an email", () => {
  test("reads in the shop's own time, in both languages, and is honest with no date", () => {
    const at = Date.parse(vase.launchAt);
    expect(launchWhen(at, { zone: ZONE })).toBe("on Friday, January 15 at 10 am");
    expect(launchWhen(at + 30 * 60000, { zone: "America/Toronto" })).toBe("on Friday, January 15 at 1:30 pm");
    expect(launchWhen(at, { zone: ZONE, french: true })).toBe("le vendredi 15 janvier à 10 h");
    expect(launchWhen(null, { zone: ZONE })).toBe("soon");
    expect(launchWhen(null, { zone: ZONE, french: true })).toBe("bientôt");
  });
  test("shows the product and escapes its name", () => {
    const v = launchEmailValues({ ...vase, title: "<b>Vase</b>" }, "vase", { notificationSettings: { sells: "mixed" }, siteLink: (p) => `https://shop.example${p}`, escapeHtml: (t) => String(t).replace(/</g, "&lt;"), zone: () => ZONE });
    expect(v.button_url).toBe("https://shop.example/products/tall-vase");
    expect(v.items_table).not.toContain("<b>Vase");
  });
});

describe("You're on the list", () => {
  const run = async (docs, more = {}) => {
    const db = fakeDb({ "stockAlerts/a": alert("ann@example.com"), ...docs });
    const sent = [];
    const deps = { db, ref: db.collection("stockAlerts").doc("a"), alert: db.store.get("stockAlerts/a"), loadNotificationSettings: async () => ({}), claimEmailSend: async () => true,
      compileEmailTemplate: (id, _s, v) => ({ subject: id, html: v.launch_date }), siteLink: (p) => p, escapeHtml: String, zone: () => ZONE, language: async () => "en", sendEmail: async (m) => { sent.push(m); }, ...more };
    await onLaunchSignup(deps);
    return { db, sent, deps };
  };
  test("goes once, even when the trigger runs twice", async () => {
    const { sent, deps } = await run({ "books/vase": vase });
    await onLaunchSignup(deps);
    expect(sent).toEqual([{ queue: "launchJoined", to: "ann@example.com", subject: "launch_joined", html: "on Friday, January 15 at 10 am" }]);
  });
  test("never for a sold out product, a draft, one already out, or once it's switched off", async () => {
    for (const book of [{ ...vase, comingSoon: false }, { ...vase, status: "draft" }, { ...vase, launchAt: "2020-01-01T00:00:00.000Z" }, { ...vase, isTest: true }]) {
      expect((await run({ "books/vase": book })).sent).toEqual([]);
    }
    expect((await run({ "books/vase": vase }, { loadNotificationSettings: async () => ({ launch_joined: { enabled: false } }) })).sent).toEqual([]);
    expect((await run({ "books/vase": vase }, { claimEmailSend: async () => false })).sent).toEqual([]);
  });
});

describe("leaving the list", () => {
  const key = "ab".repeat(16);
  const ask = async (db, body, allowed = true) => {
    let status = 0;
    const res = { status: (n) => { status = n; return { json: () => {} }; } };
    await leaveAction({ db, allowed: async () => allowed })({ body }, res);
    return status;
  };
  test("only the sign-up holding the key goes, and only while it waits", async () => {
    const db = fakeDb({ "stockAlerts/a": alert("ann@example.com", "vase", { leaveKey: key }), "stockAlerts/b": alert("bo@example.com"), "stockAlerts/c": alert("cy@example.com", "bowl", { leaveKey: key }),
      "stockAlerts/d": alert("di@example.com", "vase", { leaveKey: "cd".repeat(16), status: "sending" }) });
    expect(await ask(db, { bookId: "vase", key }, false)).toBe(429);
    expect(await ask(db, { bookId: "vase", key: "" })).toBe(400);
    expect(await ask(db, { bookId: "vase", key: { $ne: "" } })).toBe(400);
    expect(db.store.size).toBe(4);
    expect(await ask(db, { bookId: "vase", key })).toBe(200);
    expect(await ask(db, { bookId: "vase", key })).toBe(200);
    expect(await ask(db, { bookId: "vase", key: "cd".repeat(16) })).toBe(200);
    expect([...db.store.keys()]).toEqual(["stockAlerts/b", "stockAlerts/c", "stockAlerts/d"]);
  });
  test("the email's link carries the page's own key, or a new one", async () => {
    for (const more of [{ leaveKey: key }, {}]) {
      const row = alert("ann@example.com", "vase", more), db = fakeDb({ "books/vase": vase, "stockAlerts/a": row });
      let line = "";
      await onLaunchSignup({ db, ref: db.collection("stockAlerts").doc("a"), alert: row, loadNotificationSettings: async () => ({}), claimEmailSend: async () => true, language: async () => "en",
        compileEmailTemplate: (_id, _s, _v, extra) => { line = extra; return { subject: "", html: "" }; }, sendEmail: async () => {}, siteLink: (p) => `https://shop.example${p}`, escapeHtml: (v) => v, zone: () => ZONE });
      const kept = db.store.get("stockAlerts/a").leaveKey;
      expect(kept).toMatch(more.leaveKey ? key : /^[a-f0-9]{32}$/);
      expect(line).toContain(`/tall-vase?leave=${kept}"`);
    }
  });
});

describe("keeping who was waiting", () => {
  const docs = (rows) => rows.map((r) => ({ data: () => r }));
  test("one record a person, counted once, and safe to run twice", async () => {
    const db = fakeDb({});
    const args = { db, bookId: "vase", book: vase, optOutId: (e) => e.split("@")[0], at: Date.parse(vase.launchAt) + 9 * 60000,
      docs: docs([alert("Ann@example.com", "vase", { variantId: "s" }), alert("ann@example.com", "vase", { createdAt: "2026-12-01T00:00:00.000Z" }), alert("bo@example.com")]) };
    await recordRelease(args); await recordRelease(args);
    expect(db.store.get("launches/vase")).toEqual({ bookId: "vase", title: "Tall vase", launchedAt: vase.launchAt, waited: 2, firstDay: null, early: null, plan: null });
    expect(db.store.get("launchPeople/vase__ann")).toEqual({ bookId: "vase", email: "ann@example.com", joinedAt: "2026-12-01T00:00:00.000Z", launch: vase.launchAt });
    expect([...db.store.keys()].filter((k) => k.startsWith("launchPeople/"))).toHaveLength(2);
  });
  test("a launch opened by hand, early, is dated when that happened", async () => {
    const db = fakeDb({});
    await recordRelease({ db, bookId: "vase", book: vase, docs: [], at: NOW, optOutId: String });
    expect(db.store.get("launches/vase").launchedAt).toBe(new Date(NOW).toISOString());
  });
});

test("weeks and people", () => {
  const ago = (d) => new Date(NOW - d * DAY).toISOString();
  expect(joinedByWeek([ago(0), ago(6), ago(8), ago(27), ago(40)], NOW).map((x) => x.n)).toEqual([1, 0, 1, 2]);
  expect(peopleOf([alert("a@x.co", "v", { createdAt: ago(3) }), alert("A@x.co", "v", { createdAt: ago(5) }), alert("b@x.co", "v", { createdAt: { toMillis: () => NOW } })]))
    .toEqual([{ email: "b@x.co", joinedAt: new Date(NOW).toISOString() }, { email: "a@x.co", joinedAt: ago(5) }]);
});

describe("the page", () => {
  const db = fakeDb({
    "books/vase": vase, "books/bowl": { ...vase, title: "Bowl", slug: "bowl", launchAt: "" }, "books/draft": { ...vase, status: "draft" },
    "books/mug": { title: "Mug", slug: "mug", status: "published", comingSoon: false, launchedAt: "2026-12-04T18:05:00.000Z" }, "launches/mug": { launchedAt: "2026-12-04T18:00:00.000Z", waited: 2 },
    "books/old": { title: "Old", slug: "old", status: "published", launchedAt: "2026-11-01T18:00:00.000Z" },
    "launchPeople/mug__a": { bookId: "mug", email: "ann@example.com", joinedAt: "2026-12-01T00:00:00.000Z", launch: "2026-12-04T18:00:00.000Z" },
    "launchPeople/mug__z": { bookId: "mug", email: "zed@example.com", joinedAt: "2025-12-01T00:00:00.000Z", launch: "2025-12-04T18:00:00.000Z" },
    "stockAlerts/1": alert("ann@example.com"), "stockAlerts/2": alert("ann@example.com", "vase", { variantId: "s" }), "stockAlerts/3": alert("bo@example.com"), "stockAlerts/4": alert("cy@example.com", "mug"),
    "orders/1": { customer: { name: "Ann Leduc", email: "ann@example.com" }, total: 40, paymentStatus: "paid", createdAt: "2026-12-01T00:00:00.000Z" },
    "orders/2": { customer: { email: "eve@example.com" }, items: [{ id: "mug", quantity: 2, price: 38 }], paymentStatus: "paid", createdAt: "2026-12-04T19:00:00.000Z" },
  });
  const ask = async (body, admin = true) => {
    let out;
    const res = { status: (code) => ({ json: (data) => { out = { code, data }; return out; } }) };
    await launchActions({ db, requireAdmin: async (_q, r) => { if (!admin) r.status(403).json({ error: "no" }); return admin; }, currency: () => "CAD", now: () => NOW }).launches({ body }, res);
    return out;
  };
  test("lists what is coming, soonest first, and what has been", async () => {
    const { data } = await ask({});
    expect(data.upcoming.map((l) => [l.id, l.waiting])).toEqual([["vase", 2], ["bowl", 0]]);
    expect(data.past.map((l) => [l.id, l.waited])).toEqual([["mug", 2], ["old", null]]);
    expect(data.weeks.reduce((n, x) => n + x.n, 0)).toBe(2);
  });
  test("what a past launch took on its first day is counted once and kept", async () => {
    const took = async () => (await ask({})).data.past.map((l) => [l.id, l.firstDay]);
    expect(await took()).toEqual([["mug", 76], ["old", 0]]);
    expect(db.store.get("launches/mug").firstDay).toEqual({ launchedAt: "2026-12-04T18:00:00.000Z", money: 76 });
    expect(db.store.has("launches/old")).toBe(false);
    const { results } = (await ask({ op: "one", id: "mug" })).data;
    expect(results).toMatchObject({ over: true, money: 76, list: { of: 1, people: 0 }, others: { people: 1 }, waiting: 1 });
    expect((await ask({ op: "one", id: "vase" })).data.results).toBeNull();
  });
  test("Write to them reaches this launch's list, less anyone who bought", async () => {
    expect(await waitingFor(db, "mug")).toEqual({ name: "", emails: ["ann@example.com"] });
    expect(await waitingFor(db, "vase")).toBeNull();
    expect(await waitingFor(db, "../x")).toBeNull();
  });
  test("one launch names who it knows, and a past one keeps to its own list", async () => {
    const soon = (await ask({ op: "one", id: "vase" })).data;
    expect(soon.people.map((p) => p.name).sort()).toEqual(["", "Ann Leduc"]);
    const gone = (await ask({ op: "one", id: "mug" })).data;
    expect(gone.people.map((p) => p.email)).toEqual(["ann@example.com"]);
    expect((await ask({ op: "one", id: "nope" })).code).toBe(404);
    expect((await ask({ op: "one", id: "../x" })).code).toBe(404);
  });
  test("is the owner's alone", async () => { expect((await ask({}, false)).code).toBe(403); });
});
