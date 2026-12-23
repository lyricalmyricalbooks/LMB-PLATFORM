// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const shop = vi.hoisted(() => ({ books: new Map<string, any>(), pages: new Map<string, any>(), posts: new Map<string, any>(), discounts: new Map<string, any>(), notes: new Map<string, any>(), news: new Map<string, any>(), redirects: [] as any[], settings: {} as any, orders: [] as any[], failNext: 0, past: 0 }));
vi.mock("../api", () => ({ adminApi: {
  getAllBooks: async () => [...shop.books.values()], getPublicSettings: async () => shop.settings, getSettings: async () => shop.settings,
  createBook: async (b: any, { id }: any) => { if (shop.failNext-- > 0) throw new Error("no"); shop.books.set(id, { ...b, id }); return { ...b, id }; },
  deleteBook: async (id: string) => { shop.books.delete(id); }, clearExampleProducts: async () => 0,
  getPages: async () => [...shop.pages.values()], createPage: async (p: any, { id }: any) => { shop.pages.set(id, { ...p, id }); }, deletePage: async (id: string) => { shop.pages.delete(id); },
  getPosts: async () => [...shop.posts.values()], createPost: async (p: any, { id }: any) => { shop.posts.set(id, { ...p, id }); }, deletePost: async (id: string) => { shop.posts.delete(id); },
  getDiscounts: async () => [...shop.discounts.values()], saveDiscount: async (d: any, { id }: any) => { shop.discounts.set(id, { ...d, id }); }, deleteDiscount: async (id: string) => { shop.discounts.delete(id); },
  listCustomerNotes: async () => [...shop.notes.values()], saveCustomerNote: async (id: string, n: any) => { shop.notes.set(id, { ...shop.notes.get(id), ...n }); },
  takeBackCustomerNote: async (id: string, wrote: string, before: any) => { if (shop.notes.get(id)?.note !== wrote) return false; if (before) shop.notes.set(id, before); else shop.notes.delete(id); return true; },
  getMarketingConsent: async () => ({ subscribed: new Set(shop.news.keys()), optedOutHashes: new Set() }),
  addImportedSubscriber: async (e: string) => { shop.news.set(e, {}); return true; }, removeImportedSubscriber: async (e: string) => shop.news.delete(e),
  changeCollections: async (f: any) => { shop.settings = { ...shop.settings, collections: f(shop.settings.collections || []) }; },
  updateSettings: async (s: any) => { shop.settings = { ...shop.settings, ...s }; },
  getRedirects: async () => shop.redirects, saveRedirects: async (r: any[]) => { shop.redirects = r; },
  getAllOrders: async () => shop.orders, recordAuditLog: async () => {}, getFirstWeek: async () => null, giftCardAdmin: async () => ({ ids: [] }),
} }));
vi.mock("../oldShopApi", () => ({
  importPastOrders: vi.fn(async (o: any[]) => { shop.past += o.length; return { added: o.length, skipped: [] }; }), removePastOrders: vi.fn(async () => { shop.past = 0; return 1; }),
  suggestedRates: async () => ({}), copyOldPictures: async (u: string[]) => Object.fromEntries(u.map((x) => [x, `https://files.example/${x.split("/").pop()}`])),
}));
vi.mock("../overview/publishWebsite", () => ({ publishWebsite: async (s: any, change: any) => { shop.settings = { ...shop.settings, design: change(s.design) }; } }));
vi.mock("../bookingsApi", () => ({ bookingsAdmin: vi.fn(async (_op: string, b: any) => ({ added: (b.services || []).map((s: any) => ({ id: `sv-${s.name}`, name: s.name })), skipped: [] })) }));

import { changeMove, getMove, openMove, startAgain, startMove, startTakeBack } from "./runMove";
import type { Found } from "./moveTypes";
import { fileKind } from "./sortFiles";

const file = (name: string) => readFileSync(join(process.cwd(), "testdata/moves", name), "utf8");
const csv = ["Handle,Title,Body (HTML),Variant Price,Variant Inventory Qty,Image Src,Status,URL",
  "cup,Cup,<p>Blue</p>,20,3,https://old.example/cup.jpg,active,", "bowl,Bowl,,30,2,,active,", "vase,Vase,,0,1,https://old.example/vase.jpg,active,"].join("\n");
const found = (): Found => ({
  address: "old.example", host: "old.example", name: "Old Shop", marketplace: false, csvs: [csv], groups: [], notes: [],
  details: { host: "old.example", name: "Old Shop", about: "", logo: "https://old.example/logo.png", email: "hi@old.example", phone: "", social: { instagram: "https://instagram.com/oldshop" }, feeds: [], services: [] },
  collections: [{ name: "Table", slug: "table", description: "", photo: "", oldPath: "/collections/table", products: ["/products/cup", "/products/bowl"] }],
  pages: [{ path: "/pages/visit", slug: "visit", title: "Visit", body: "<p>Come by</p>", images: 0 }],
  posts: [{ title: "Hello", slug: "hello", html: "<p>Hi<script>x</script></p>", excerpt: "", cover: "", tags: [], date: "2026-01-01", oldPath: "/blogs/news/hello" }],
  links: ["/products/cup", "/pages/visit", "/blogs/news/hello", "/collections/table"],
});
const fresh = { design: { showUnderConstruction: true }, info: { name: "" }, social: {} };
const drop = (name: string) => ({ id: name, name, text: file(name), kind: fileKind(file(name)) });

beforeEach(async () => {
  for (const m of [shop.books, shop.pages, shop.posts, shop.discounts, shop.notes, shop.news]) m.clear();
  Object.assign(shop, { redirects: [], settings: structuredClone(fresh), orders: [], failNext: 0, past: 0 });
  await openMove(); await startAgain({ found: found(), sells: "goods" });
});

describe("a whole move", () => {
  it("brings everything, puts finished products on sale and the rest in drafts, and sends old addresses on", async () => {
    await startMove();
    const m = getMove()!;
    expect(Object.fromEntries(Object.entries(m.parts).map(([k, p]) => [k, p!.state]))).toEqual({ details: "done", products: "done", collections: "done", pages: "done", posts: "done", links: "done" });
    const by = Object.fromEntries([...shop.books.values()].map((b) => [b.title, b]));
    expect([by.Cup.status, by.Bowl.status, by.Vase.status]).toEqual(["published", "draft", "draft"]);
    expect(shop.settings.collections[0]).toMatchObject({ slug: "table", productIds: [by.Cup.id, by.Bowl.id] });
    expect(shop.settings.info.name).toBe("Old Shop");
    expect(shop.settings.design.logoUrl).toContain("logo.png");
    expect([...shop.posts.values()][0]).toMatchObject({ slug: "hello", status: "published", body: "<p>Hi</p>" });
    expect(shop.redirects).toEqual(expect.arrayContaining([{ from: "/pages/visit", to: "/page/visit" }, { from: "/blogs/news/hello", to: "/journal/hello" }]));
  });

  it("carries on after stopping, without bringing anything twice", async () => {
    shop.failNext = 2;
    await startMove();
    expect(getMove()!.parts.products?.state).toBe("failed");
    expect(shop.books.size).toBe(1);
    await startMove();
    expect(getMove()!.parts.products?.state).toBe("done");
    expect(shop.books.size).toBe(3);
    expect(shop.settings.collections).toHaveLength(1);
    expect(shop.settings.collections[0].productIds).toHaveLength(2);
    expect(shop.pages.size).toBe(1);
  });

  it("leaves behind each page, post and collection that was unticked", async () => {
    changeMove({ left: ["page:/pages/visit", "collection:table", "post:hello"] });
    await startMove();
    expect([shop.pages.size, shop.posts.size, (shop.settings.collections || []).length]).toEqual([0, 0, 0]);
    expect(shop.books.size).toBe(3);
  });

  it("never touches what the shop had, and leaves an open shop's new things as drafts", async () => {
    shop.books.set("mine", { id: "mine", title: "Cup", retailPrice: 99, status: "published" });
    shop.settings = { ...structuredClone(fresh), info: { name: "My Shop", email: "me@shop.example" } };
    changeMove({ open: true });
    await startMove();
    expect(shop.books.get("mine")).toMatchObject({ retailPrice: 99 });
    expect([...shop.books.values()].filter((b) => b.id !== "mine").every((b) => b.status === "draft")).toBe(true);
    expect(shop.settings.info).toEqual({ name: "My Shop", email: "me@shop.example" });
    expect(shop.settings.design.logoUrl).toBeUndefined();
    expect(shop.redirects.find((r) => r.from === "/products/cup")?.to ?? "").not.toBe("/");
  });

  it("takes it all back, keeping what was sold and what was changed", async () => {
    changeMove({ files: [drop("shopify-customers.csv"), drop("shopify-orders.csv")], consent: true });
    await startMove();
    expect(shop.notes.size).toBeGreaterThan(0);
    expect(shop.past).toBeGreaterThan(0);
    const cup = [...shop.books.values()].find((b) => b.title === "Cup")!;
    shop.orders = [{ items: [{ bookId: cup.id }] }];
    const [first] = shop.notes.keys();
    shop.notes.set(first, { ...shop.notes.get(first), note: "My own words" });
    await startTakeBack();
    expect(getMove()!.stage).toBe("undone");
    expect([...shop.books.keys()]).toEqual([cup.id]);
    expect([shop.pages.size, shop.posts.size, shop.news.size, shop.past, shop.redirects.length, shop.settings.collections.length]).toEqual([0, 0, 0, 0, 0, 0]);
    expect([...shop.notes.keys()]).toEqual([first]);
    expect(shop.settings.info).toMatchObject({ name: "", email: "" });
    expect(shop.settings.design.logoUrl).toBe("");
    expect(getMove()!.kept).toHaveLength(2);
  });
});
