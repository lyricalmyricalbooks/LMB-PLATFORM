// Password pages (plan "Studio to Shopify/Squarespace level", phase 5): only the right password opens the words.
import { expect, test } from "vitest";
import { createRequire } from "node:module";
const { pagePasswordActions, samePassword } = createRequire(import.meta.url)("./pagePasswords");

function fakeDb({ pages = {}, passwords = {} } = {}) {
  return {
    collection(name) {
      if (name === "pagePasswords") return { doc: (id) => ({ get: async () => ({ data: () => passwords[id] }) }) };
      const filters = [];
      const q = {
        where(field, _op, value) { filters.push([field, value]); return q; },
        limit() { return q; },
        async get() {
          const docs = Object.entries(pages).filter(([, p]) => filters.every(([f, v]) => p[f] === v)).map(([id, p]) => ({ id, data: () => p }));
          return { docs };
        },
      };
      return q;
    },
  };
}
function call(desk, body) {
  const res = { code: 0, body: null, headers: {}, set(k, v) { this.headers[k] = v; return this; }, status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  return desk.handlePublic({ body, headers: {}, ip: "1.2.3.4" }, res).then(() => res);
}
const PAGES = { p1: { slug: "trade", status: "password", title: "Trade prices", body: "<p>Secret list</p>" }, p2: { slug: "about", status: "published", title: "About", body: "hi" } };

test("a password page shows only its title until the right password, then its words", async () => {
  const desk = pagePasswordActions({ db: fakeDb({ pages: PAGES, passwords: { p1: { password: "letmein" } } }), hitLimit: async () => true });
  const first = await call(desk, { slug: "trade" });
  expect(first.body).toEqual({ locked: true, page: { id: "p1", slug: "trade", title: "Trade prices" } });
  expect(first.headers["Cache-Control"]).toBe("private, no-store");
  const wrong = await call(desk, { slug: "trade", password: "nope" });
  expect(wrong.body.locked).toBe(true);
  expect(wrong.body.wrong).toBe(true);
  expect(JSON.stringify(wrong.body)).not.toContain("Secret");
  const right = await call(desk, { slug: "trade", password: "letmein" });
  expect(right.body.locked).toBe(false);
  expect(right.body.page.body).toBe("<p>Secret list</p>");
});

test("published pages, unknown slugs and pages with no password kept never open here", async () => {
  const desk = pagePasswordActions({ db: fakeDb({ pages: PAGES, passwords: {} }), hitLimit: async () => true });
  expect((await call(desk, { slug: "about", password: "x" })).code).toBe(404);
  expect((await call(desk, { slug: "../etc", password: "x" })).code).toBe(404);
  const none = await call(desk, { slug: "trade", password: "" });
  expect(none.body.locked).toBe(true);
  const anyGuess = await call(desk, { slug: "trade", password: "undefined" });
  expect(anyGuess.body.locked).toBe(true);
});

test("guessing is slowed per visitor and per page", async () => {
  const buckets = [];
  const desk = pagePasswordActions({ db: fakeDb({ pages: PAGES, passwords: { p1: { password: "letmein" } } }), hitLimit: async (_db, bucket, _req, _opts, opt) => { buckets.push([bucket, opt?.key || ""]); return bucket !== "pagePasswordPage"; } });
  const res = await call(desk, { slug: "trade", password: "letmein" });
  expect(res.code).toBe(429);
  expect(buckets).toEqual([["pagePassword", ""], ["pagePasswordPage", "page:p1"]]);
  // Asking for the title only uses no tries.
  buckets.length = 0;
  await call(desk, { slug: "trade" });
  expect(buckets).toEqual([]);
});

test("passwords compare whole", () => {
  expect(samePassword("abc", "abc")).toBe(true);
  expect(samePassword("abc", "abcd")).toBe(false);
  expect(samePassword("", "x")).toBe(false);
});
