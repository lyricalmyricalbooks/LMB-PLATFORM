// The cards the owner's own page finishes for repeat deliveries, trade shops, filters and a changed order. Made up, no AI.
import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { world } = vi.hoisted(() => ({ world: { settings: {} as any, books: [] as any[], order: {} as any, repeats: [] as any[], shops: [] as any[], net: 0, saved: [] as any[], welcomed: [] as string[], emailFails: false } }));
const copy = (v: any) => JSON.parse(JSON.stringify(v));
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: { email: "owner@example.com" } }, db: {}, app: {} }));
vi.mock("../api", () => ({ adminApi: {
  getSettings: async () => copy(world.settings), getAllBooks: async () => copy(world.books), getOrderById: async () => copy(world.order),
  saveShopFilters: async (set: any) => { world.settings.shopFilters = copy(set); }, turnOnShopFilters: async () => { world.settings.design = { ...world.settings.design, showCatalogControls: true }; },
} }));
vi.mock("../stockroom/stockroomData", () => ({ stockroomApi: {} }));
vi.mock("../stockroom/stockroomWrite", () => ({ stockroomWriteApi: {}, describeResult: () => ({ text: "" }) }));
vi.mock("../repeats/repeatsApi", () => ({ repeatsApi: {
  list: async () => ({ deliveries: copy(world.repeats) }),
  change: async (id: string, op: string) => { const r = world.repeats.find((x) => x.id === id); if (op === "sooner" && r.refuse) throw Object.assign(new Error("Your card didn't go through."), { code: "card" }); r.did = op; r.state = ({ pause: "paused", resume: "active", stop: "ended" } as any)[op] || r.state; return r; },
} }));
vi.mock("../trade/tradeApi", () => ({ tradeApi: {
  load: async () => ({ shops: copy(world.shops), rules: { percentOff: 30, steps: [{ minQty: 12, percentOff: 40 }] }, orders: [], more: false }),
  saveShop: async (id: string, change: any) => { const s = world.shops.find((x) => x.id === id); if (s) Object.assign(s, change); else world.shops.push({ id, ...change }); },
  welcome: async (id: string) => { if (world.emailFails) throw new Error("no"); world.welcomed.push(id); },
} }));
vi.mock("../orderChange/changeApi", async (real) => ({ ...(await real<object>()), changeApi: { preview: async () => ({ netMinor: world.net, newTotalMinor: 5000 + world.net }), save: async (id: string, ask: any) => { world.saved.push({ id, ...ask }); return {}; } } }));

import { EXTRAS } from "./finishExtras";

const { opens } = createRequire(import.meta.url)("../../../../functions/shopDo/index.js");
let turn = 0;
/** As the chat does it: the server fills the card in, this page checks it, and the owner says yes or takes it back. */
async function ask(run: string, args: any) {
  const id = `x${++turn}`, does = EXTRAS[run], saw: any = await does.check(args), rows: [string, string][] = saw.rows || [];
  expect(new Set(rows.map(([n]) => n)).size).toBe(rows.length);
  expect([...rows.flat(), saw.yes, saw.stop].join(" ")).not.toMatch(/NaN|\[object|null/);
  return { saw, row: (n: string) => rows.find(([k]) => k === n)?.[1], yes: () => does.run(args, id), undo: () => does.undo!(args, id) };
}
const repeat = (id: string, name: string, over = {}) => ({ id, name, email: `${id}@example.com`, state: "active", every: "month", nextDay: "2027-01-05", upcoming: ["2027-01-05", "2027-02-05"], lines: [{ id: "tea", title: "Tea", quantity: 2, price: 12 }], beforeTaxMinor: 2900, currency: "CAD", problem: null, ...over });
const change = (over = {}) => ({ orderId: "o1", take: [], takeMany: 0, add: [], addMany: 1, size: "", off: 0, extra: "link", back: "original", ...over });
beforeEach(() => Object.assign(world, {
  settings: { design: { catalogLayoutStyle: "modern" } }, net: 0, saved: [], welcomed: [], emailFails: false,
  books: [{ id: "mug", title: "Mug", status: "published", retailPrice: 20, kind: "other", subtitle: "Hearth" }, { id: "bowl", title: "Bowl", status: "published", retailPrice: 30, kind: "other", subtitle: "Lane", trackInventory: true, stockLevel: 1 }],
  order: { id: "o1", orderId: "LM-1", paymentStatus: "paid", status: "processing", customer: { name: "Ada Lee" }, items: [{ id: "mug", title: "Mug", quantity: 2, price: 20 }, { id: "tea", title: "Tea", quantity: 1, price: 10 }] },
  repeats: [repeat("ada", "Ada Lee"), repeat("bo", "Bo Chan", { state: "paused" })],
  shops: [{ id: "corner@example.com", name: "Corner Store", status: "asked", note: "We love your mugs" }, { id: "lane@example.com", name: "Lane Goods", status: "approved" }],
}));

describe("every card the server hands over", () => {
  it("has something here to finish it", () => {
    const source = createRequire(import.meta.url)("node:fs").readFileSync(createRequire(import.meta.url).resolve("../../../../functions/shopDo/extras.js"), "utf8");
    const runs = [...source.matchAll(/run: "(\w+)"/g)].map((m: any) => m[1]);
    expect(runs.length).toBeGreaterThan(4); for (const run of runs) expect(EXTRAS[run], run).toBeTruthy();
    expect(opens["order.change"]).toBeTruthy();
  });
});
describe("a repeat delivery", () => {
  const args = (what: string, who = "Ada", product = "") => ({ who, product, what });
  it("is paused and carried on with again", async () => {
    const c = await ask("repeatChange", args("pause"));
    expect(c.row("Who")).toBe("Ada Lee"); expect(c.row("What")).toBe("2 × Tea");
    await c.yes(); expect(world.repeats[0].state).toBe("paused"); await c.undo(); expect(world.repeats[0].state).toBe("active");
  });
  it("says what is charged before sending one early, and why it couldn't", async () => {
    const c = await ask("repeatChange", args("sooner")); expect(c.row("Their card is charged")).toContain("29");
    world.repeats[0].refuse = true; await expect(c.yes()).rejects.toThrow("Their card was refused");
    world.repeats[0].problem = { kind: "card" }; expect((await ask("repeatChange", args("sooner"))).saw.stop).toContain("card was refused");
  });
  it("asks whose when it can't tell, and never guesses", async () => {
    world.repeats.push(repeat("ada2", "Ada Lee", { lines: [{ id: "jam", title: "Jam", quantity: 1, price: 9 }] }));
    expect((await ask("repeatChange", args("stop"))).saw.stop).toContain("more than one");
    expect((await ask("repeatChange", args("stop", "Ada", "jam"))).row("What")).toBe("1 × Jam");
    expect((await ask("repeatChange", args("pause", "Bo"))).saw.stop).toContain("paused");
    expect((await ask("repeatChange", args("pause", "Zed"))).saw.stop).toContain("can't find");
  });
});
describe("trade shops", () => {
  it("says yes to one that asked, and emails them", async () => {
    const c = await ask("tradeShop", { shop: "corner store", what: "approve", terms: 30 });
    expect(c.row("They pay")).toBe("30% off, then 40% off from 12"); expect(c.row("They wrote")).toBe("We love your mugs");
    expect(await c.yes()).toContain("emailed"); expect(world.shops[0]).toMatchObject({ status: "approved", terms: 30 }); expect(world.welcomed).toEqual(["corner@example.com"]);
  });
  it("says so when the email didn't go", async () => {
    world.emailFails = true; const c = await ask("tradeAdd", { name: "New Shop", email: "new@example.com", terms: 0 });
    expect(await c.yes()).toContain("didn't go"); expect(world.shops[2]).toMatchObject({ id: "new@example.com", status: "approved" });
    expect((await ask("tradeAdd", { name: "New Shop", email: "new@example.com", terms: 0 })).saw.stop).toContain("already");
  });
  it("pauses one and puts it back, without telling them", async () => {
    const c = await ask("tradeShop", { shop: "Lane", what: "pause", terms: null });
    await c.yes(); expect(world.shops[1].status).toBe("paused"); await c.undo(); expect(world.shops[1].status).toBe("approved"); expect(world.welcomed).toEqual([]);
  });
});
describe("filters", () => {
  it("hides one, puts it back, and says when there is no such filter", async () => {
    const c = await ask("filterSet", { filter: "brand", on: false, name: "" });
    await c.yes(); expect(world.settings.shopFilters.shown.brand).toBe(false); await c.undo(); expect(world.settings.shopFilters.shown.brand).not.toBe(false);
    expect((await ask("filterSet", { filter: "scent", on: true, name: "" })).saw.stop).toContain("two different choices");
  });
  it("turns filters on when they are off", async () => {
    expect((await ask("filtersOn", {})).saw.stop).toContain("already");
    world.settings.design = {}; await (await ask("filtersOn", {})).yes(); expect(world.settings.design.showCatalogControls).toBe(true);
  });
});
describe("a paid order", () => {
  it("shows what comes back and refunds it with the change", async () => {
    world.net = -2000; const c = await ask("orderChange", change({ take: ["mug", "tea"], takeMany: 1 }));
    expect(c.row("Take out")).toBe("1 × Mug, leaving 1; 1 × Tea"); expect(c.saw.yes).toContain("refund");
    await c.yes(); expect(world.saved[0]).toMatchObject({ id: "o1", netMinor: -2000, refundTo: "original", lines: [{ index: 0, quantity: 1 }, { index: 1, quantity: 0 }] });
  });
  it("saves nothing when the amount moved after it was shown", async () => {
    world.net = 2000; const c = await ask("orderChange", change({ add: ["mug"] })); expect(c.row("Ada still owes")).toContain("20");
    world.net = 2500; await expect(c.yes()).rejects.toThrow("nothing was saved"); expect(world.saved).toEqual([]);
  });
  it("won't add what isn't there, or change one that has gone", async () => {
    expect((await ask("orderChange", change({ add: ["bowl"], addMany: 2 }))).saw.stop).toContain("only 1");
    expect((await ask("orderChange", change({ take: ["bowl"] }))).saw.stop).toContain("isn't in this order");
    world.order.trackingNumber = "1Z"; expect((await ask("orderChange", change({ add: ["mug"] }))).saw.stop).toContain("can't be changed");
  });
});
