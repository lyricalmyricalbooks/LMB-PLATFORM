import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSearchLook } from "./searchLook.js";
import { createShopActions } from "./shopActions.js";
import { createShopNotices } from "./shopNotices.js";
import { createShopRoutines } from "./shopRoutines.js";
import { createShopLookups } from "./shopLookups.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const row = (path, clicks, impressions = 200, position = 8) => ({ key: `https://shop.example${path}`, clicks, impressions, ctr: (clicks / impressions) * 100, position });
const LONG = "<p>A stoneware mug thrown by hand in our studio and glazed in moss green, so it holds a proper cup of tea.</p>";
let db, actions, clock, report;
const now = () => clock;
const day = (date) => { clock = new Date(`${date}T15:00:00Z`); };
const figures = vi.fn(async () => ({ body: report ? { connected: true, report } : { connected: false } }));
const look = (over = {}) => createSearchLook({ db, figures, now, ...over });
const at = (path) => db.docs[path]?.data;

beforeEach(() => {
  resetClock(); day("2026-11-03"); figures.mockClear(); report = null;
  db = fakeDb({
    "settings/website": { info: { name: "Moth", description: "Mugs and bowls thrown by hand in a small studio by the harbour in Halifax, Canada." }, design: { copy: { siteDefaultTitle: "Moth: handmade mugs in Halifax" } } },
    "books/mug": { title: "Moss mug", slug: "moss-mug", description: LONG, metaTitle: "Mug", metaDescription: "", status: "published", kind: "general", photos: [{ url: "https://x/1.jpg", altText: "A moss mug on a table" }] },
    "pages/about": { title: "About us", slug: "about", status: "published", metaDescription: "Two potters and a kiln by the harbour, making a small batch of mugs and bowls at a time for you.", updatedAt: "2026-10-30T00:00:00Z" },
  });
  actions = createShopActions({ db, deleted: () => null, now });
});
const newWords = async () => {
  const change = await actions.propose({ action: "search.words", items: [{ kind: "product", id: "mug", title: "Moss green stoneware mug" }, { kind: "page", id: "about", title: "Our Halifax studio" }] });
  await actions.apply(change.id, "owner");
  return change.id;
};

describe("the weekly look at Google", () => {
  it("looks once a week, and its line goes when the week does", async () => {
    await look().look(); await look().look();
    expect(figures).toHaveBeenCalledTimes(1);
    expect(await look().notices()).toEqual([{ id: "search-2026-11-02", routine: "search-look", title: "One thing to do for Google", why: "1 page with nothing good written for Google.", report: "search", prepareLabel: "See them" }]);
    day("2026-11-09");
    expect(await look().notices()).toEqual([]);
    await look().look();
    expect((await look().notices())[0].id).toBe("search-2026-11-09");
  });

  it("puts what Google's own figures say before missing words, and keeps nothing a customer is", async () => {
    report = { totals: { current: { clicks: 12 }, previous: { clicks: 40 } }, pages: [row("/books/moss-mug", 1, 400), row("/page/about", 3)], pagesBefore: [row("/page/about", 30)], queries: [row("x", 1, 90, 9)].map((r) => ({ ...r, key: "stoneware cup" })) };
    await look().look();
    expect(at("helperSearch/main").things.map((t) => t.id)).toEqual(["less", "rare", "near", "words"]);
    expect(at("helperSearch/main").google).toEqual({ opened: 12, before: 40 });
  });

  it("still looks when Google can't answer", async () => {
    figures.mockRejectedValueOnce(new Error("down"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await look().look();
    expect(at("helperSearch/main").things).toHaveLength(1);
    quiet.mockRestore();
  });
});

describe("did the new words work?", () => {
  const four = async (after, before) => {
    const id = await newWords();
    day("2026-12-07");
    report = { totals: { current: { clicks: 0 }, previous: { clicks: 0 } }, queries: [], pages: [row("/books/moss-mug", after[0]), row("/page/about", after[1])], pagesBefore: [row("/books/moss-mug", before[0]), row("/page/about", before[1])] };
    await look().look();
    return id;
  };
  it("sets four weeks beside the four before, after Google has finished counting", async () => {
    await newWords(); day("2026-12-01"); await look().look();
    expect(at("helperSearch/main").results).toEqual([]);
    resetClock();
  });

  it("says so when more people came", async () => {
    await four([30, 12], [9, 11]);
    const [item] = await look().notices();
    expect(item).toMatchObject({ title: "New Google words on 2 pages: opened 42 times, against 20 before", done: true });
    expect(item.prepare).toBeUndefined();
    const asked = figures.mock.calls.map(([b]) => b.range);
    expect(asked[1]).toEqual({ startDate: "2026-11-04", endDate: "2026-12-01", prevStartDate: "2026-10-06", prevEndDate: "2026-11-02" });
  });

  it("offers the old words back for only the page that did worse, and puts them back", async () => {
    await four([3, 20], [25, 12]);
    const [item] = await look().notices();
    expect(item.why).toContain("Moss mug did better with the old words");
    const change = await actions.propose(item.prepare);
    expect(change.changes.map((c) => [c.from, c.to])).toEqual([["Moss green stoneware mug", "Mug"]]);
    await actions.apply(change.id, "owner");
    expect(at("books/mug").metaTitle).toBe("Mug");
    expect(at("pages/about").seoTitle).toBe("Our Halifax studio");
  });

  it("has nothing to put back once the owner has written their own", async () => {
    await four([3, 20], [25, 12]);
    const [item] = await look().notices();
    db.docs["books/mug"].data.metaTitle = "My own words";
    await expect(actions.propose(item.prepare)).rejects.toThrow("nothing to put back");
  });

  it("says nothing about a handful of visits", async () => {
    await four([2, 1], [3, 1]);
    expect((await look().notices()).filter((i) => i.id.startsWith("search-result"))).toEqual([]);
  });

  it("answers the chat with counts only", async () => {
    await four([30, 12], [9, 11]);
    const { result } = await createShopLookups({ db, now }).run({ what: "results" });
    expect(JSON.stringify(result)).toContain('"openedFromGoogle":30');
  });

  it("attributes 4-week Google clicks to services (incl. historical slug) and collections and rolls back regressions", async () => {
    db.docs["settings/website"].data.bookingsLive = true;
    db.docs["settings/website"].data.servicePages = [{ id: "cut", slug: "haircut", was: ["old-cut"] }];
    db.docs["settings/website"].data.collections = [{ id: "winter", name: "Winter Picks", slug: "winter-picks", seoTitle: "Old winter" }];
    db.docs["bookingServices/cut"] = { data: { name: "Haircut", searchTitle: "Old cut" } };

    const change = await actions.propose({
      action: "search.words",
      items: [
        { kind: "service", id: "cut", title: "New cut title" },
        { kind: "collection", id: "winter", title: "New winter title" },
      ],
    });
    await actions.apply(change.id, "owner");

    day("2026-12-07");
    report = {
      totals: { current: { clicks: 20 }, previous: { clicks: 40 } },
      queries: [],
      pages: [row("/book/haircut", 2), row("/book/old-cut", 2), row("/collections/winter-picks", 16)],
      pagesBefore: [row("/services/haircut", 20), row("/collections/winter-picks", 12)],
    };
    await look().look();
    const [item] = await look().notices();
    expect(item.prepare).toEqual({ action: "search.back", changeId: change.id, pages: ["service:cut"] });
    const back = await actions.propose(item.prepare);
    await actions.apply(back.id, "owner");
    expect(at("bookingServices/cut").searchTitle).toBe("Old cut");
    expect(at("settings/website").collections[0].seoTitle).toBe("New winter title");
  });
});

describe("doing it alone", () => {
  const good = { metaTitle: "Moss green stoneware mug", metaDescription: "A stoneware mug thrown by hand in a small studio and glazed in moss green, made to hold a proper cup of tea." };
  const run = async (write, mail = []) => {
    const it_ = look({ write });
    const routines = createShopRoutines({ db, actions, notices: createShopNotices({ db, now }).list, writers: { "search-look": it_.words }, now });
    await it_.look();
    await routines.run(async (m) => { mail.push(m); }, {});
    return { routines, mail };
  };

  it("writes nothing until the owner lets it", async () => {
    const write = vi.fn(async () => ({ status: 200, body: { result: good } }));
    await run(write);
    expect(write).not.toHaveBeenCalled();
  });

  it("writes once a week, says so, and leaves those pages alone afterwards", async () => {
    await db.collection("helperRoutines").doc("main").set({ levels: { "search-look": "do" } });
    const write = vi.fn(async () => ({ status: 200, body: { result: good } }));
    const { mail } = await run(write);
    expect(at("books/mug").metaDescription).toBe(good.metaDescription);
    expect(mail[0].subject).toBe("Your shop helper made 1 change");
    day("2026-11-04"); await run(write);
    day("2026-11-10"); db.docs["books/mug"].data.metaDescription = ""; await run(write);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("stops when the monthly limit is reached", async () => {
    await db.collection("helperRoutines").doc("main").set({ levels: { "search-look": "do" } });
    const { mail } = await run(vi.fn(async () => ({ status: 429, body: {} })));
    expect(mail).toEqual([]);
    expect(at("books/mug").metaDescription).toBe("");
  });

  it("shows one line for missing words, not two", async () => {
    const { routines } = await run(null);
    const items = await routines.show(await createShopNotices({ db, now }).list());
    expect(items.filter((i) => i.routine).map((i) => i.routine)).toEqual(["search-look"]);
  });
});
