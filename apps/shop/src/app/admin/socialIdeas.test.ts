import { describe, expect, it } from "vitest";
import type { SocialPost } from "./socialChannels";
import { lastPosted, postIdeas, postOrders, soldBy } from "./socialIdeas";

const NOW = Date.parse("2026-12-25T12:00:00Z");
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const post = (id: string, bookId: string, days: number, status: SocialPost["status"] = "posted") => ({
  id, bookId, bookTitle: bookId, imageUrl: "", caption: "", places: [], sendAt: ago(days), createdAt: ago(days), status, results: status === "posted" ? { fb: { state: "posted", at: ago(days) } } : {},
}) as SocialPost;
const order = (id: string, days: number, seen: number, page: string, more: object = {}) => ({
  id, total: 30, paymentStatus: "paid", createdAt: ago(days), items: [],
  acquisition: JSON.stringify({ source: "instagram", medium: "social", campaign: "shop-post", landingPage: page, firstSeenAt: ago(seen) }), ...more,
}) as any;

describe("what a post sold", () => {
  const posts = [post("old", "mug", 40), post("new", "mug", 10), post("wait", "mug", -2, "scheduled")];
  it("gives each visit to the newest post that was up when the person came", () => {
    const orders = [order("a", 38, 39, "/products/moss-mug?x=1"), order("b", 3, 20, "/products/moss-mug"), order("c", 2, 9, "/products/moss-mug/")];
    expect(postOrders(posts[0], posts, orders, "moss-mug").map((o) => o.id)).toEqual(["a", "b"]);
    expect(postOrders(posts[1], posts, orders, "moss-mug").map((o) => o.id)).toEqual(["c"]);
    expect(postOrders(posts[2], posts, orders, "moss-mug")).toEqual([]);
  });
  it("leaves out other pages, other links, unpaid orders and orders from before", () => {
    const orders = [
      order("page", 2, 9, "/products/bowl"), order("unpaid", 2, 9, "/products/moss-mug", { paymentStatus: "unpaid" }), order("early", 45, 45, "/products/moss-mug"),
      { ...order("bio", 2, 9, "/products/moss-mug"), acquisition: JSON.stringify({ source: "instagram", medium: "social", campaign: "bio", landingPage: "/products/moss-mug" }) },
    ];
    for (const p of posts) expect(postOrders(p, posts, orders, "moss-mug")).toEqual([]);
    expect(soldBy([order("a", 1, 1, "/"), order("b", 1, 1, "/")])).toBe(60);
  });
});

describe("what to post next", () => {
  const book = (id: string, days: number, more: object = {}) => ({ id, slug: id, title: id, status: "published", createdAt: ago(days), photos: [{ url: `https://x.example/${id}.jpg` }], ...more });
  it("puts new ones first, then never posted, then the longest ago, and says why", () => {
    const ideas = postIdeas([book("tired", 300), book("never", 200), book("fresh", 5), book("lately", 300)], [post("1", "tired", 120), post("2", "lately", 12)], NOW);
    expect(ideas.map((i) => [i.book.id, i.why])).toEqual([["fresh", "New, not posted yet"], ["never", "Never posted"], ["tired", "Last posted 4 months ago"]]);
  });
  it("never offers something sold out, unpublished, without a photo or already waiting", () => {
    const books = [book("out", 5, { trackInventory: true, stockLevel: 0 }), book("draft", 5, { status: "draft" }), book("bare", 5, { photos: [] }), book("soon", 5), book("test", 5, { isTest: true })];
    expect(postIdeas(books, [post("1", "soon", -2, "scheduled")], NOW)).toEqual([]);
  });
  it("forgets a post that failed or was cancelled", () => {
    expect([...lastPosted([post("1", "mug", 3, "failed"), post("2", "bowl", 3, "cancelled")]).keys()]).toEqual([]);
  });
});
