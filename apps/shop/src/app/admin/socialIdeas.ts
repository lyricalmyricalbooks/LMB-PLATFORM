// Marketing › Social posts: what a post sold, and which products are worth posting next. Pure and tested.
import { stockOf } from "../features/site/merchantFeed.mjs";
import { cleanAcquisition } from "../lib/visitSource";
import { isRealPaidOrder, refundedAmount, type Order } from "./overview/overviewInsights";
import { postPhotos, type SocialPost } from "./socialChannels";

const DAY = 86_400_000;
/** The mark every post's link carries (functions/socialLink.js productLink). */
const POST_CAMPAIGN = "shop-post";
const went = (p: SocialPost) => p.status === "posted" || p.status === "partly";
const placeAt = (p: SocialPost) => Date.parse(Object.values(p.results || {}).find((r) => r.state === "posted")?.at || p.sendAt) || 0;

/**
 * The orders that came through this post. All posts of one product share its link, so a visit belongs to the newest one
 * that was up when the person first came.
 */
export function postOrders(post: SocialPost, posts: SocialPost[], orders: Order[], slug: string): Order[] {
  if (!went(post) || !slug) return [];
  const from = placeAt(post);
  const next = Math.min(...posts.filter((p) => p.id !== post.id && went(p) && p.bookId === post.bookId && placeAt(p) > from).map(placeAt), Infinity);
  return orders.filter((o) => {
    if (!isRealPaidOrder(o)) return false;
    const a = cleanAcquisition((o as Record<string, unknown>).acquisition);
    if (a?.medium !== "social" || a.campaign !== POST_CAMPAIGN) return false;
    const path = String(a.landingPage || "").split("?")[0].replace(/\/+$/, "");
    const page = path.split("/").pop() || "";
    if (page !== slug && page !== encodeURIComponent(slug)) return false;
    const seen = Date.parse(String(a.firstSeenAt || o.createdAt || ""));
    return seen >= from && seen < next;
  });
}
export const soldBy = (orders: Order[]) => orders.reduce((sum, o) => sum + Math.max(0, (Number(o.total) || 0) - refundedAmount(o)), 0);

/** The last time each product went out or is waiting to. */
export function lastPosted(posts: SocialPost[]): Map<string, { at: number; waiting: boolean }> {
  const out = new Map<string, { at: number; waiting: boolean }>();
  for (const p of posts) {
    const waiting = p.status === "scheduled" || p.status === "sending";
    if (!waiting && !went(p)) continue;
    const at = waiting ? Date.parse(p.sendAt) || 0 : placeAt(p);
    if (at >= (out.get(p.bookId)?.at ?? -1)) out.set(p.bookId, { at, waiting });
  }
  return out;
}

export type PostIdea = { book: any; why: string };
/** On sale, in stock and with a photo: the new ones nobody has posted, then the rest never posted, then the longest ago. */
export function postIdeas(books: any[], posts: SocialPost[], now = Date.now(), max = 3): PostIdea[] {
  const last = lastPosted(posts);
  const ideas = books.flatMap((book) => {
    if (!book?.slug || (book.status || "published") !== "published" || book.isTest || book.productType === "giftCard" || !postPhotos(book).length) return [];
    if (!(stockOf(book) > 0)) return [];
    const had = last.get(String(book.id));
    if (had && (had.waiting || now - had.at < 60 * DAY)) return [];
    const added = Date.parse(String(book.publishedAt || book.createdAt || "")) || 0;
    const fresh = !had && now - added < 45 * DAY;
    const months = had ? Math.round((now - had.at) / (30 * DAY)) : 0;
    return [{ book, why: fresh ? "New, not posted yet" : had ? `Last posted ${months} months ago` : "Never posted", rank: fresh ? 0 : had ? 2 : 1, at: fresh ? -added : had?.at || -added }];
  });
  return ideas.sort((a, b) => a.rank - b.rank || a.at - b.at).slice(0, max).map(({ book, why }) => ({ book, why }));
}
