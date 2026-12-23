import { describe, expect, it } from "vitest";
const { missedCounter, missedList } = require("./missedPagesStore");

const NOW = Date.parse("2026-12-23T15:00:00Z");
function counter() {
  const wrote = [];
  const doc = (path) => ({ collection: (c) => ({ doc: (d) => doc(`${path}/${c}/${d}`) }), set: async (data, how) => { wrote.push({ path, page: Object.values(data.pages)[0], how }); } });
  let at = NOW;
  const note = missedCounter({ db: () => ({ collection: (c) => ({ doc: (d) => doc(`${c}/${d}`) }) }), increment: (n) => `+${n}`, now: () => at, log: {} });
  return { wrote, later: (ms) => { at += ms; }, note: (path, more = {}) => note({ shop: "press-a", host: "a.example", path, ...more }) };
}

describe("counting addresses that lead nowhere", () => {
  it("keeps the address in the shop's own folder, and only the name of the website that sent them", async () => {
    const c = counter();
    await c.note("/books/old", { referrer: "https://www.blog.example/a?reader=ana" });
    await c.note("/books/older", { referrer: "https://a.example/journal" });
    expect(c.wrote[0]).toEqual({ path: "shops/press-a/helperSearch/missed", page: { path: "/books/old", times: "+1", last: "2026-12-23T15:00:00.000Z", from: "blog.example" }, how: { merge: true } });
    expect(c.wrote[1].page.from).toBe("own");
  });
  it("counts one address once an hour, and a robot's many addresses only so far", async () => {
    const c = counter();
    await c.note("/books/old"); await c.note("/books/old");
    expect(c.wrote).toHaveLength(1);
    for (let i = 0; i < 40; i++) await c.note(`/try-${i}`);
    expect(c.wrote).toHaveLength(12);
    c.later(3600000); await c.note("/books/old");
    expect(c.wrote).toHaveLength(13);
  });
  it("never counts what robots look for", async () => {
    const c = counter();
    for (const p of ["/wp-login.php", "/.env", "/wp-admin/x", "/a.zip", `/${"x".repeat(300)}`]) await c.note(p);
    expect(c.wrote).toEqual([]);
  });
});

describe("the list the Helper reads", () => {
  const dbOf = (pages, items = []) => {
    const saved = [];
    const docs = { "helperSearch/missed": { pages } };
    return { saved, collection: (c) => ({ get: async () => ({ docs: c === "redirects" ? [{ id: "1", data: () => ({ items }) }] : [] }), doc: (d) => ({ get: async () => ({ exists: `${c}/${d}` in docs, data: () => docs[`${c}/${d}`] }), set: async (data) => { saved.push(data); } }) }) };
  };
  it("leaves out old ones for good, and those already sent on", async () => {
    const m = (path, times, last = "2026-12-20T00:00:00Z") => ({ path, times, last });
    const db = dbOf({ a: m("/few", 2), b: m("/many", 9), c: m("/gone", 5, "2026-10-01T00:00:00Z"), d: m("/sent", 7) }, [{ from: "/sent", to: "/books/x" }]);
    expect((await missedList({ db, now: () => new Date(NOW) })).map((x) => x.path)).toEqual(["/many", "/few"]);
    expect(Object.keys(db.saved[0].pages).sort()).toEqual(["a", "b", "d"]);
  });
});
