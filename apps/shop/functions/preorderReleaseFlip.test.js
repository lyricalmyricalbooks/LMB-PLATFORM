import { describe, it, expect } from "vitest";
const { flipReleasedPreorders } = require("./preorderReleaseFlip");

function makeDb(initialBooks) {
  const docs = new Map(Object.entries(initialBooks));
  return {
    docs,
    collection: (name) => ({
      where: (field, _op, val) => ({
        async get() {
          const matched = [];
          for (const [id, data] of docs.entries()) {
            if (name === "books" && data[field] === val) {
              matched.push({
                id,
                data: () => data,
                ref: { id },
              });
            }
          }
          return { empty: matched.length === 0, size: matched.length, docs: matched };
        },
      }),
    }),
    batch() {
      const ops = [];
      return {
        update: (ref, patch) => ops.push({ ref, patch }),
        async commit() {
          for (const { ref, patch } of ops) {
            docs.set(ref.id, { ...docs.get(ref.id), ...patch });
          }
        },
      };
    },
  };
}

describe("preorderReleaseFlip", () => {
  it("flips due preorders to regular books and leaves future/undated ones untouched", async () => {
    const db = makeDb({
      dueToday: { preorder: true, publishDate: "2026-12-06" },
      pastDue: { preorder: true, publishDate: "2026-12-01" },
      future: { preorder: true, publishDate: "2026-12-20" },
      tba: { preorder: true, publishDate: "" },
    });

    const res = await flipReleasedPreorders(db, new Date("2026-12-06T15:00:00Z"));
    expect(res.flippedIds).toEqual(["dueToday", "pastDue"]);
    expect(res.checkedCount).toBe(4);
    expect(db.docs.get("dueToday").preorder).toBe(false);
    expect(db.docs.get("future").preorder).toBe(true);
    expect(db.docs.get("tba").preorder).toBe(true);
  });
});
