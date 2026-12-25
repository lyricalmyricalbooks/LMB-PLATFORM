// The owner's message to people who already hold a place (ownerMessage.js): ten a call, never twice, and a failed email
// is tried again without writing to anyone else a second time.
import { describe, expect, test } from "vitest";
import { createRequire } from "module";

const { ownerMessages, cleanMessage, onePerPerson, BATCH } = createRequire(import.meta.url)("./ownerMessage");

function setup({ bounce = "" } = {}) {
  const docs = new Map();
  const ref = (id) => ({ id });
  const snap = (id) => ({ exists: docs.has(id), data: () => docs.get(id) });
  const emails = [];
  const down = { to: bounce };
  const kit = ownerMessages({
    db: { runTransaction: (fn) => fn({ get: async (r) => snap(r.id), set: (r, d) => docs.set(r.id, { ...docs.get(r.id), ...d }) }) },
    sendEmail: async (m) => { if (m.to === down.to) throw new Error("no"); emails.push(m); },
    emailBrand: async () => ({}), shopName: () => "Fern", escapeHtml: (s) => s, risoLayout: (h) => h, now: () => new Date("2026-12-24T12:00:00Z"),
  });
  const rows = (list) => list.map((to, i) => { const id = `o${i}`; if (!docs.has(id)) docs.set(id, {}); return { ref: ref(id), id, to, name: to, about: "Launch", locale: i % 2 ? "fr" : "en", data: docs.get(id) }; });
  return { kit, rows, emails, down, docs };
}
const message = cleanMessage({ messageId: "note-0001", subject: "Hello", body: "Bring a coat." });

describe("the owner's message", () => {
  test("ten people a call until nobody is left", async () => {
    const t = setup();
    const list = Array.from({ length: 23 }, (_, i) => `p${i}@example.com`);
    const calls = [];
    do calls.push(await t.kit.write(t.rows(list), message)); while (calls.at(-1).left > 0);
    expect(calls.map((c) => c.sent)).toEqual([BATCH, BATCH, 3]);
    expect(new Set(t.emails.map((m) => m.to)).size).toBe(23);
    expect(t.emails[1].html).toContain("au sujet de : Launch");
  });

  test("one that failed is named, and only that one is tried again", async () => {
    const t = setup({ bounce: "b@example.com" });
    const list = ["a@example.com", "b@example.com", "c@example.com"];
    expect(await t.kit.write(t.rows(list), message)).toMatchObject({ sent: 2, failed: [{ id: "o1", name: "b@example.com" }] });
    expect(t.docs.get("o1").ownerNotes).toEqual([]);
    expect(await t.kit.write(t.rows(list), message, { skip: ["o1"] })).toMatchObject({ sent: 0, left: 0 });
    t.down.to = "";
    expect(await t.kit.write(t.rows(list), message)).toMatchObject({ sent: 1, failed: [] });
    expect(t.emails.map((m) => m.to)).toEqual(["a@example.com", "c@example.com", "b@example.com"]);
  });

  test("says what is missing, and leaves out people without a usable address", () => {
    expect(cleanMessage({ messageId: "note-0001", subject: "", body: "x" })).toEqual({ problem: "Add a subject." });
    expect(cleanMessage({ messageId: "note-0001", subject: "x", body: "y".repeat(3001) }).problem).toContain("3000");
    expect(onePerPerson([{ to: "" }, { to: "a@example.com" }, { to: "A@example.com " }, { to: "nope" }])).toHaveLength(1);
  });
});
