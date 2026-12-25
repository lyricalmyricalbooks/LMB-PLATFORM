// The helper's answers about the shop as a whole (functions/shopDo/ways.js, productMoves.js product.missing, reviews.js
// review.show): who visits, what products still need, what customers wrote. Read and shown in the owner's browser; none
// of it goes back to the AI. Switching a way to sell on or off is here too: the same switch as Settings, Your shop.
import { reviewsApi } from "../../lib/reviews";
import { WAYS, waysIn, type WayId } from "../../../shared/waysToSell";
import { analyticsModel, change, type Row as Figure } from "../analytics/analyticsModel";
import { adminApi } from "../api";
import { catalogPublishIssues } from "../catalogPublishReview";
import { bookAuthor } from "../catalogList";
import { isDigitalItem } from "../fulfillment";
import { openBlockers, shopIsOpen } from "../firstWeek";
import { readLaunchReadiness } from "../launchCheck";
import { getOrdersCached } from "../ordersCache";
import { type Preset, resolveRange, trafficShift, trafficWindow } from "../overview/overviewRange";
import type { Finisher } from "./finish";
import { card, n, type Rec, type Row, showing, stop, UNDO } from "./stockroomFind";

// ── Visitors ──
const top = (rows: Figure[] | null, most = 5) => (rows || []).slice(0, most).map((r) => `${r.label}: ${r.value.toLocaleString()}`).join("\n");
export const showVisitors = showing(async ({ period }: { period: Preset }) => {
  const now = Date.now(), range = resolveRange(period, { now }), days = trafficWindow(range, now);
  const [daily, orders, books] = await Promise.all([adminApi.getDailyAnalyticsBetween(days.fromKey, days.toKey), getOrdersCached().catch(() => []), adminApi.getAllBooks().catch(() => [])]);
  const m = analyticsModel({ range, shift: trafficShift(range, now), daily: daily as Rec[], orders: orders as Rec[], books: books as Rec[] });
  if (!m.visitors || (!m.visitors.cur && !m.visitors.prev)) return [["Visitors", "None counted yet"]];
  const than = change(m.visitors);
  const rows: [string, string][] = [
    ["Visitors", m.visitors.cur.toLocaleString()], ["Against before", than === "New" ? `None in ${range.before}` : than ? `${than}, against ${range.before}` : ""], ["Orders", m.orders.cur.toLocaleString()],
    ["Came from", top(m.sources)], ["Looked at", top(m.products)], ["Searched for", top(m.searches)], ["Found nothing for", top(m.noResults, 3)], ["Used a", top(m.devices, 3)],
  ];
  return rows.filter(([, value]) => value);
});

// ── What products still need ──
const blank = (v: unknown) => !String(v ?? "").trim();
const priced = (b: Rec) => Number(b.retailPrice) > 0 || (b.variants || []).some((v: Rec) => Number(v?.price) > 0);
const ships = (b: Rec) => b.productType !== "giftCard" && !isDigitalItem(b as never);
type Gap = { of?: (b: Rec) => boolean; lacks: (b: Rec) => boolean };
const issue = (key: string) => (b: Rec) => catalogPublishIssues(b).some((i) => i.key === key);
const isBook = (b: Rec) => b.productType !== "giftCard" && (b.kind || "book") === "book";
const GAPS: Record<string, Gap> = {
  photos: { lacks: issue("photos") }, description: { lacks: (b) => blank(b.description) }, weight: { of: ships, lacks: issue("weight") }, isbn: { of: isBook, lacks: (b) => blank(b.isbn) },
  price: { of: (b) => b.productType !== "giftCard", lacks: (b) => !priced(b) }, cost: { of: ships, lacks: (b) => !(Number(b.costPrice) > 0) }, barcode: { of: ships, lacks: (b) => blank(b.barcode) && blank(b.isbn) },
  category: { lacks: (b) => !(b.categories || []).length }, author: { of: isBook, lacks: (b) => !bookAuthor(b) && blank(b.authorId) },
};
const MOST = 12;
export const showGaps = showing(async ({ what }: { what: string }) => {
  const books = ((await adminApi.getAllBooks()) as Rec[]).filter((b) => b.status !== "archived").sort((a, b) => Number(b.status === "published") - Number(a.status === "published"));
  if (!books.length) return stop("There are no products in your shop yet.");
  const state = (b: Rec) => (b.status === "published" ? "In your shop" : "A draft"), name = (b: Rec) => String(b.title || "No name yet");
  const listed = (found: Rec[], says: (b: Rec) => string): Row[] => [...found.slice(0, MOST).map((b): Row => [name(b), says(b), `products/${b.id}`]), ...(found.length > MOST ? [["And", `${found.length - MOST} more, on the Products page`, "catalog"] as Row] : [])];
  if (what === "anything") {
    // A free product is the owner's choice, not something it lacks.
    const needs = (b: Rec) => catalogPublishIssues(b).filter((i) => i.key !== "free");
    const found = books.filter((b) => needs(b).length);
    return found.length ? listed(found, (b) => needs(b).map((i) => i.message).slice(0, 4).join("\n")) : [["Still to do", "Nothing: every product has all it needs"]];
  }
  const gap = GAPS[what], all = books.filter((b) => !gap.of || gap.of(b));
  if (!all.length) return [["Checked", "None of your products need one"]];
  const found = all.filter(gap.lacks);
  return found.length ? listed(found, state) : [["Checked", `All ${n(all.length, "product")} have one`]];
});

// ── What customers wrote ──
export const showReviews = showing(async ({ reviews }: { reviews: string[] }) => {
  const [found, books] = await Promise.all([reviewsApi.byIds(reviews), adminApi.getAllBooks({ includePrivate: false }).catch(() => [])]);
  if (!found.length) return stop("Those reviews aren't there any more.");
  const about = new Map((books as Rec[]).map((b) => [b.id, String(b.title || "")])), said: Record<string, string> = { pending: "waiting for you", rejected: "hidden" };
  return found.sort((a, b) => reviews.indexOf(a.id) - reviews.indexOf(b.id)).map((r): Row => [
    `${r.authorName || "Someone"}, ${Number(r.rating) || 0} ★${said[r.status || "pending"] ? `, ${said[r.status || "pending"]}` : ""}`,
    [about.get(r.bookId), String([r.title, r.body].filter(Boolean).join(". ") || "No words").slice(0, 400)].filter(Boolean).join("\n"),
  ]);
});

// ── Before the shop can open ──
export const showLeft = showing(async () => {
  const [checks, settings] = await Promise.all([readLaunchReadiness(), adminApi.getSettings()]), must = openBlockers(checks), open = shopIsOpen(settings);
  const nice = checks.filter((c) => c.status === "warn"), says = (c: { label: string; detail: string }): Row => [c.label, c.detail];
  return [
    ["Your shop", must.length ? `${open ? "Open, but shoppers can't buy yet" : "Not open yet"}. ${n(must.length, "thing")} to do first` : open ? "Open, and nothing is in the way" : "Ready to open. Press Open at the top when you like"],
    ...must.map(says), ...(nice.length ? [["Can wait", nice.map((c) => c.label).join("\n")] as Row] : []),
  ];
});

// ── Ways to sell ──
const named = (way: WayId) => WAYS.find((w) => w.id === way)!.label;
/** The menu and the website's links follow this record by themselves (waysApi.ts, waysWebsite.ts). */
const setWay = (way: WayId, on: boolean) => adminApi.updateFirstWeek({ ways: { [way]: on } });
export const switchWay: Finisher = card({
  busy: "Switching…",
  async check({ way, on }) {
    if (waysIn((await adminApi.getFirstWeek())?.ways).includes(way) === on) return { stop: `${named(way)}: that's how it is already.` };
    return { yes: on ? "Switch it on" : "Switch it off", rows: [["After", on ? "It's in your menu, and I can set it up with you. It's new, so it's marked Beta." : "It leaves your menu and your website. Nothing in it is deleted."], UNDO] };
  },
  async run({ way, on }) { await setWay(way, on); return on ? "It's on. Now tell me what to add." : "It's off."; },
  async undo({ way, on }) { await setWay(way, !on); return on ? "It's off again." : "It's on again."; },
});
