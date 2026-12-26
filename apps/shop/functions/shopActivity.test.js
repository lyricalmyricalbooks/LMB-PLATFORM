import { beforeEach, describe, expect, it } from "vitest";
import { createShopActivity } from "./shopActivity.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const NOW = new Date("2026-12-22T15:00:00Z");

beforeEach(resetClock);

describe("helper activity filtering & PII-safe search (F10)", () => {
  const seed = () => ({
    "helperChanges/c_prop": { action: "product.update", summary: "Update Cedar candle price", asked: "Raise Cedar candle to 28", status: "proposed", outside: false, by: "staff@example.com", createdAt: "2026-12-22T14:00:00Z", expiresAt: "2026-12-29T14:00:00Z", lines: [{ product: "Cedar candle", productId: "cedar", variantId: "", field: "retailPrice", from: 24, to: 28 }] },
    "helperChanges/c_exp": { action: "sale.end", summary: "Expired proposal", status: "proposed", outside: true, by: "Claude", createdAt: "2026-12-01T14:00:00Z", expiresAt: "2026-12-08T14:00:00Z", lines: [] },
    "helperChanges/c_done": { action: "sale.start", summary: "Put 1 product on sale, 20% off", asked: "asked by bob@example.com", status: "done", outside: true, by: "Claude", createdAt: "2026-12-21T14:00:00Z", lines: [{ product: "Moss mug", productId: "mug", variantId: "", field: "salePrice", from: null, to: 16 }] },
    "helperChanges/c_part": { action: "product.update", summary: "Partly updated bowls", status: "partly", routine: "search-words", outside: false, by: "Shop helper, on its own", createdAt: "2026-12-20T14:00:00Z", lines: [] },
    "helperChanges/c_undo": { action: "product.update", summary: "Undone price edit", status: "undone", outside: false, by: "owner@example.com", createdAt: "2026-12-19T14:00:00Z", lines: [] },
    "helperChanges/c_priv": { action: "customer.note", summary: "Private note", asked: "Note on jane.doe@example.com: VIP buyer 555-123-4567", status: "done", outside: false, by: "staff@example.com", createdAt: "2026-12-18T14:00:00Z", lines: [{ product: "Jane Doe", private: true, field: "note", from: "", to: "VIP buyer" }] },
    "helperChanges/c_jobstep": { action: "product.update", summary: "Hidden job step", status: "done", outside: false, by: "Shop helper job", createdAt: "2026-12-22T13:00:00Z", lines: [] },
    "helperJobs/j_run": { title: "Holiday prices", status: "running", outside: false, by: "owner@example.com", createdAt: "2026-12-22T12:00:00Z", steps: [{ on: "2026-12-22", summary: "Step 1", status: "done", shown: { changes: [], make: null } }] },
    "helperJobs/j_need": { title: "Drifted sale", status: "needs-you", outside: true, by: "Claude", createdAt: "2026-12-21T12:00:00Z", steps: [{ on: "2026-12-21", summary: "Sale step", status: "needs-you", shown: { changes: [], make: null } }] },
  });

  it("supports all 6 filters and returns both activity and items", async () => {
    const activity = createShopActivity({ db: fakeDb(seed()), now: () => NOW });
    const ids = async (filter) => {
      const res = await activity.list({ filter });
      expect(res.items).toEqual(res.activity);
      return res.items.map((i) => i.id);
    };

    expect(await ids("all")).not.toContain("c_jobstep");
    expect(await ids("waiting")).toEqual(["c_prop", "j_need"]);
    expect(await ids("done")).toEqual(["c_done", "c_part", "c_priv"]);
    expect(await ids("outside")).toEqual(["c_done", "j_need", "c_exp"]);
    expect(await ids("routine")).toEqual(["c_part"]);
    expect((await activity.list({ filter: "routine" })).items[0].routine).toBe("search-words");
    expect(await ids("job")).toEqual(["j_run", "j_need"]);
  });

  it("searches safe fields case-insensitively and never indexes customer PII or staff emails", async () => {
    const activity = createShopActivity({ db: fakeDb(seed()), now: () => NOW });
    const find = async (search) => (await activity.list({ search })).items.map((i) => i.id);

    expect(await find("cedar")).toEqual(["c_prop"]);
    expect(await find("20% OFF")).toEqual(["c_done"]);
    expect(await find("holiday")).toEqual(["j_run"]);
    expect(await find("search-words")).toEqual(["c_part"]);
    expect(await find("claude")).toEqual(["c_done", "j_need", "c_exp"]);
    expect(await find("private note")).toEqual(["c_priv"]);

    for (const secret of ["jane.doe@example.com", "Jane Doe", "VIP buyer", "555-123-4567", "bob@example.com", "staff@example.com"]) {
      expect(await find(secret), secret).toEqual([]);
    }
  });

  it("paginates accurately under filter and scans past non-matching pages on search", async () => {
    const docs = {};
    for (let i = 0; i < 45; i += 1) {
      const ts = new Date(NOW.getTime() - i * 60000).toISOString();
      docs[`helperChanges/h${i}`] = {
        action: "product.update",
        summary: i === 34 ? "Unique-mug tweak" : `Edit ${i}`,
        status: i % 5 === 0 ? "dismissed" : "done",
        outside: false,
        by: "owner@example.com",
        createdAt: ts,
        lines: [],
      };
    }
    const activity = createShopActivity({ db: fakeDb(docs), now: () => NOW });
    const p1 = await activity.list({ filter: "done" });
    expect(p1.items).toHaveLength(30);
    expect(p1.more).not.toBe("");
    const p2 = await activity.list({ filter: "done", before: p1.more });
    expect(p2.items).toHaveLength(6);
    expect(p2.more).toBe("");
    const seen = new Set([...p1.items, ...p2.items].map((x) => x.id));
    expect(seen.size).toBe(36);

    const hit = await activity.list({ search: "unique-mug" });
    expect(hit.items.map((x) => x.id)).toEqual(["h34"]);
  });
});
