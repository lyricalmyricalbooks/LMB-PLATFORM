// The Design page (redesign, 11 November 2026, mockup "Online store"): the look that is live, what is waiting to be
// published, and the shop's pages. Pure, so the words can be tested without Firestore or Studio.
import { isPost, latestPosts, postDate, postScheduled } from "../features/site/blogPosts";
import type { DiffItem } from "./studio/designDiff";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Published Nov 6" (the year only when it isn't this one), or "" when the date is missing or unreadable. */
export function publishedLine(at: unknown, now = new Date()): string {
  const d = typeof at === "string" || typeof at === "number" ? new Date(at) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear() === now.getFullYear() ? "" : `, ${d.getFullYear()}`;
  return `Published ${MONTHS[d.getMonth()]} ${d.getDate()}${year}`;
}

/** The live look's name: the theme it started from, or "Your own" when it was made from scratch. */
export function liveLookName(design: any): string {
  const name = design?.themeBase?.name;
  return typeof name === "string" && name.trim() ? name.trim() : "Your own";
}

/** Where the waiting changes are, in a few words: "Home page, footer". */
export function waitingWhere(items: DiffItem[], max = 3): string {
  const places: string[] = [];
  for (const item of items) {
    const first = item.area.split(" · ")[0].trim(), place = first === "Look" ? "Look of every page" : first;
    if (place && !places.some((p) => p.toLowerCase() === place.toLowerCase())) places.push(place);
  }
  const shown = places.slice(0, max).map((p, i) => (i === 0 ? p : p.charAt(0).toLowerCase() + p.slice(1)));
  return places.length > max ? `${shown.join(", ")} and more` : shown.join(", ");
}

export type PageRow = { id: string; name: string; live: boolean; studio: string };

/** Home first, then the shop's own pages in their order, blog posts apart; each row opens that page in Studio. */
export function pageRows(pages: { id: string; title?: string; slug?: string; status?: string; order?: number; kind?: string }[]): PageRow[] {
  const own = [...pages]
    .filter((p) => p.slug && !isPost(p as any))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((p) => ({ id: p.id, name: (p.title || "").trim() || p.slug!, live: p.status === "published", studio: `page:${p.slug}` }));
  return [{ id: "home", name: "Home", live: true, studio: "heroPage" }, ...own];
}

export type PostRow = { id: string; name: string; slug: string; state: "Live" | "Draft" | "Scheduled"; date: string };

/** The blog's posts, newest first: published, waiting for their day, or still being written. */
export function postRows(pages: any[], now = new Date()): PostRow[] {
  return latestPosts(pages, { withDrafts: true }).map((p) => {
    const [y, m, d] = postDate(p).split("-").map(Number);
    return {
      id: String(p.id), name: String(p.title || "").trim() || p.slug!, slug: p.slug!,
      state: p.status !== "published" ? "Draft" : postScheduled(p) ? "Scheduled" : "Live",
      date: y && m && d ? `${MONTHS[m - 1]} ${d}${y === now.getFullYear() ? "" : `, ${y}`}` : "",
    };
  });
}
