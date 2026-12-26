// The storefront's one-address pages (/book, /events, /classes …) that the server switches on with a flag in the public
// website settings. In one place for the front door (functions/frontDoor.js), the sitemap (scripts/sitemapData.mjs) and
// the page drawing (scripts/prerenderHtml.mjs), so a page that is on is drawn, listed and answered as the shop's own.

/** The page's address → the settings/website flag the server keeps in step (functions/*.js `tellWebsite`). */
export const SECTION_PAGES = {
  book: "bookingsLive", events: "eventsLive", classes: "classesLive", support: "givingLive", membership: "membershipsLive", rentals: "rentalsLive", sets: "setsLive",
} as const;
export type SectionPage = keyof typeof SECTION_PAGES;

/** The journal's own page: drawn while the shop has a published post. */
export const JOURNAL_PAGE = "journal";

/** The link page for a shop's Instagram bio (shared/linkPage.ts `linkPageLive`). Drawn like the others so it opens at once,
 *  but never in the site map: it asks search engines to leave it out. */
export const LINK_PAGE = "links";

/** True for a page the front door answers at one address: "book", "events", "journal"… */
export const isSectionPage = (name: string): boolean => name === JOURNAL_PAGE || name === LINK_PAGE || Object.prototype.hasOwnProperty.call(SECTION_PAGES, name);

/** The section pages this shop has on right now. Events come down by themselves after the last one (`eventsLiveUntil`). */
export function liveSectionPages(settings: Record<string, unknown> | null | undefined, nowMs: number): SectionPage[] {
  return (Object.keys(SECTION_PAGES) as SectionPage[]).filter((name) => {
    if (settings?.[SECTION_PAGES[name]] !== true) return false;
    if (name !== "events") return true;
    const until = Date.parse(String(settings.eventsLiveUntil ?? ""));
    return !Number.isFinite(until) || until > nowMs;
  });
}

/** Each event still to come has an address of its own, `/events?event=<id>`; the server keeps the list (functions/events.js). */
export type EventPage = { id: string; until: string };
export function liveEventPages(settings: Record<string, unknown> | null | undefined, nowMs: number): EventPage[] {
  if (settings?.eventsLive !== true || !Array.isArray(settings.eventPages)) return [];
  return settings.eventPages.filter((e: any) => typeof e?.id === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(e.id) && Date.parse(e.until) > nowMs);
}

/** Query words an ad or a share link adds; they never change what a page shows. */
const TRACKING = /^(utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|ttclid|ref|from|srsltid)$/;

/** True when the address asks for nothing of its own (a booking, an event, a gift), so the drawn page is the right one. */
export function plainSectionQuery(query: string): boolean {
  return [...new URLSearchParams(query).keys()].every((key) => TRACKING.test(key));
}
