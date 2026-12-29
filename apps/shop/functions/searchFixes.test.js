import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSearchLook } from "./searchLook.js";
import { createSearchFixes } from "./searchFixes.js";
import { createShopActions } from "./shopActions.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const row = (path, clicks) => ({ key: `https://shop.example${path}`, clicks, impressions: 200, ctr: 1, position: 8 });
let db, clock, report;
const now = () => clock;
const day = (date) => { clock = new Date(`${date}T15:00:00Z`); };
const figures = vi.fn(async () => ({ body: report ? { connected: true, report } : { connected: false } }));
const fixes = () => createSearchFixes({ db, look: createSearchLook({ db, figures, now }), now });

beforeEach(() => {
  resetClock(); day("2026-11-03"); figures.mockClear();
  report = { totals: { current: { clicks: 0 }, previous: { clicks: 0 } }, queries: [], pages: [row("/books/moss-mug", 30), row("/page/about", 4)], pagesBefore: [row("/books/moss-mug", 12)] };
  db = fakeDb({
    "settings/website": { info: { name: "Moth" }, design: {} },
    "books/mug": { title: "Moss mug", slug: "moss-mug", status: "published", metaTitle: "Mug" },
    "pages/about": { title: "About us", slug: "about", status: "published" },
  });
});

describe("did each fix help?", () => {
  it("waits four weeks and Google's three days, then compares, and asks Google once", async () => {
    await fixes().note([{ key: "product:mug", name: "Moss mug" }]);
    day("2026-12-03");
    expect((await fixes().results()).pages).toEqual([{ key: "product:mug", name: "Moss mug", day: "2026-11-03", ready: "2026-12-04", before: null, after: null }]);
    expect(figures).not.toHaveBeenCalled();
    day("2026-12-04");
    expect((await fixes().results()).pages[0]).toMatchObject({ before: 12, after: 30 });
    expect(figures.mock.calls[0][0].range).toEqual({ startDate: "2026-11-04", endDate: "2026-12-01", prevStartDate: "2026-10-06", prevEndDate: "2026-11-02" });
    expect((await fixes().results()).pages[0]).toMatchObject({ before: 12, after: 30 });
    expect(figures).toHaveBeenCalledTimes(1);
  });

  it("counts the Helper's words too, and a page's newest change only", async () => {
    await fixes().note([{ key: "product:mug", name: "Moss mug" }]);
    day("2026-11-10");
    const actions = createShopActions({ db, deleted: () => null, now });
    const change = await actions.propose({ action: "search.words", items: [{ kind: "product", id: "mug", title: "Moss green stoneware mug" }] });
    await actions.apply(change.id, "owner");
    expect((await fixes().results()).pages).toEqual([expect.objectContaining({ key: "product:mug", day: "2026-11-10" })]);
  });

  it("asks again another day when Google can't answer", async () => {
    await fixes().note([{ key: "page:about", name: "About us" }]);
    day("2026-12-10"); const had = report; report = null;
    expect((await fixes().results()).pages[0]).toMatchObject({ before: null, after: null });
    report = had;
    expect((await fixes().results()).pages[0]).toMatchObject({ before: 0, after: 4 });
  });

  it("keeps nothing it doesn't know, once a day for each page", async () => {
    const f = fixes();
    expect(await f.note([{ key: "../../x", name: "x" }, { key: "product:mug" }, null])).toEqual({ noted: 0 });
    await f.note([{ key: "product:mug", name: "Moss mug" }]); await f.note([{ key: "product:mug", name: "Moss mug" }]);
    expect(db.docs["helperSearch/fixes"].data.pages).toHaveLength(1);
    expect(await f.note("nonsense")).toEqual({ noted: 0 });
  });
});
