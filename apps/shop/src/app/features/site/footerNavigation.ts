import { getCopy } from "./storeCopy";
import { shopSocialLinks } from "./socialAccounts";
import { type MenuItem } from "./storeMenu";

export type FooterGroup = "explore" | "connect";
export function footerGroup(item: MenuItem): FooterGroup {
  if (item.footerGroup === "explore" || item.footerGroup === "connect") return item.footerGroup;
  return (/submission|open[-\s]?call|contact|instagram|mailto:|\/track|\/book$/i.test(`${item.value || ""} ${item.label}`) ? "connect" : "explore");
}

/** A published page linked from the footer: every page in the header menu, plus "footer only" pages
 *  (Studio › Pages › Where the link shows, `showInFooter`). */
export const pageInFooter = (p: any) => !!p && p.status === "published" && !!(p.showInNav || p.showInFooter);

/** Build editable menu records without changing the published page collection. */
export function automaticFooterItems(settings: any, pages: any[]): MenuItem[] {
  const d = settings?.design || {};
  const visible = (pages || []).filter(pageInFooter);
  // A services website (servicesStorefront.ts) has nothing to shop for or track.
  const selling = settings?.servicesStorefront !== true;
  const items: MenuItem[] = [
    ...(selling ? [
      { id: "footer-shop", label: getCopy(d, "footerLinkShop"), type: "home" as const, footerGroup: "explore" as const },
      { id: "footer-track", label: getCopy(d, "footerLinkTrack"), type: "url" as const, value: "/track", footerGroup: "connect" as const },
    ] : []),
    // While the shop takes bookings (the server keeps `bookingsLive` in step with the owner's switch).
    ...(settings?.bookingsLive === true ? [{ id: "footer-book", label: getCopy(d, "bookTimeFooterLink"), type: "url" as const, value: "/book", footerGroup: "connect" as const }] : []),
    // While the shop has events coming up (the server keeps `eventsLive` in step, functions/events.js).
    ...(settings?.eventsLive === true ? [{ id: "footer-events", label: getCopy(d, "eventsFooterLink"), type: "url" as const, value: "/events", footerGroup: "connect" as const }] : []),
    // While the shop has classes on its timetable (the server keeps `classesLive` in step, functions/bookings.js).
    ...(settings?.classesLive === true ? [{ id: "footer-classes", label: getCopy(d, "classesFooterLink"), type: "url" as const, value: "/classes", footerGroup: "connect" as const }] : []),
    // While the shop takes gifts (the server keeps `givingLive` in step, functions/giving.js).
    ...(settings?.givingLive === true ? [{ id: "footer-support", label: getCopy(d, "supportFooterLink"), type: "url" as const, value: "/support", footerGroup: "connect" as const }] : []),
    // While the shop takes new members (the server keeps `membershipsLive` in step, functions/memberships.js).
    ...(settings?.membershipsLive === true ? [{ id: "footer-membership", label: getCopy(d, "membershipFooterLink"), type: "url" as const, value: "/membership", footerGroup: "connect" as const }] : []),
    ...(settings?.rentalsLive === true ? [{ id: "footer-rentals", label: getCopy(d, "rentalsFooterLink"), type: "url" as const, value: "/rentals", footerGroup: "connect" as const }] : []),
    ...(settings?.setsLive === true ? [{ id: "footer-sets", label: getCopy(d, "setsFooterLink"), type: "url" as const, value: "/sets", footerGroup: "explore" as const }] : []),
    ...visible.map(p => ({ id: `footer-page-${p.id}`, label: p.title, type: "page" as const, value: p.slug })),
  ];
  const instagram = shopSocialLinks(settings).find((l) => l.key === "instagram")?.url;
  if (d.showSocialInFooter !== false && instagram) items.push({ id: "footer-instagram", label: getCopy(d, "footerLinkInstagram"), type: "url", value: instagram, footerGroup: "connect" });
  // A contact page already supplies the contact destination; do not repeat it.
  if (!visible.some(p => /^(contact|contact-us)$/i.test(p.slug))) items.push({ id: "footer-contact", label: getCopy(d, "footerLinkContact"), type: "url", value: `mailto:${settings?.info?.email || "owner@example.com"}`, footerGroup: "connect" });
  return items;
}

export function groupedFooterItems(items: MenuItem[]) {
  const groups: Record<FooterGroup, MenuItem[]> = { explore: [], connect: [] };
  for (const item of items) {
    if (item.hidden) continue;
    groups[footerGroup(item)].push(item);
  }
  return groups;
}

// ── Groups the owner names (Studio › Page › Footer › Links) ────────────────────────────────────────
// `design.footerGroups` is written the first time the owner changes a link. From then on `menus.footer` holds the order,
// the group and any new words of each link, while the automatic ones (the shop, tracking, your pages, what the shop
// sells) still follow the shop: a page switched on for the footer appears by itself, one taken off goes away.

export type FooterLinkGroup = { id: string; /** The owner's own heading; the first groups use Text & labels. */ heading?: string };
/** The words behind the first groups' headings and the automatic links, so they stay in step with Text & labels. */
export const GROUP_COPY: Record<string, string> = { explore: "footerExploreHeading", connect: "footerConnectHeading", nav: "footerNavHeading" };
export const LINK_COPY: Record<string, string> = {
  "footer-shop": "footerLinkShop", "footer-track": "footerLinkTrack", "footer-book": "bookTimeFooterLink", "footer-events": "eventsFooterLink",
  "footer-classes": "classesFooterLink", "footer-support": "supportFooterLink", "footer-membership": "membershipFooterLink", "footer-rentals": "rentalsFooterLink", "footer-sets": "setsFooterLink",
  "footer-instagram": "footerLinkInstagram", "footer-contact": "footerLinkContact",
};
/** A link the shop makes by itself (rather than one the owner typed). */
export const isAutomatic = (item: MenuItem) => item.id in LINK_COPY || item.id.startsWith("footer-page-");

export const namedGroups = (d: any): FooterLinkGroup[] | null => (Array.isArray(d?.footerGroups) ? d.footerGroups : null);

/** Every link of a footer with named groups, hidden ones too, with the automatic ones brought up to date. */
export function namedFooterItems(settings: any, pages: any[]): MenuItem[] {
  const d = settings?.design || {}, stored: MenuItem[] = d.menus?.footer || [], groups = namedGroups(d) || [];
  const auto = automaticFooterItems(settings, pages), known = new Set(stored.map(i => i.id));
  const place = (item: MenuItem): MenuItem => {
    if (groups.some(g => g.id === item.footerGroup)) return item;
    return { ...item, footerGroup: groups.find(g => g.id === footerGroup(item))?.id ?? groups[footerGroup(item) === "connect" ? groups.length - 1 : 0]?.id };
  };
  return [
    ...stored.flatMap(item => {
      if (!isAutomatic(item)) return [item];
      const now = auto.find(a => a.id === item.id);
      return now ? [{ ...item, type: now.type, value: now.value, label: (item.id in LINK_COPY ? "" : item.label) || now.label }] : [];
    }),
    ...auto.filter(a => !known.has(a.id)),
  ].map(place);
}

export type FooterGroupShown = { id: string; heading: string; copyKey?: string; items: MenuItem[]; copyKeys: Record<string, string> };

/** The link groups the footer draws: the two automatic ones, or the owner's own. */
export function footerLinkGroups(settings: any, pages: any[]): FooterGroupShown[] {
  const d = settings?.design || {}, named = namedGroups(d);
  if (d.hideFooterLinks === true) return [];
  const words = (g: FooterLinkGroup) => ({ heading: g.heading ?? String(getCopy(d, GROUP_COPY[g.id] || "") ?? ""), ...(g.heading == null && GROUP_COPY[g.id] ? { copyKey: GROUP_COPY[g.id] } : {}) });
  if (named) {
    const items = namedFooterItems(settings, pages).filter(i => !i.hidden);
    return named.map(g => ({ id: g.id, ...words(g), copyKeys: LINK_COPY, items: items.filter(i => i.footerGroup === g.id) })).filter(g => g.items.length);
  }
  const custom = d.menus?.footer?.length > 0;
  const groups = groupedFooterItems(custom ? d.menus.footer : automaticFooterItems(settings, pages));
  return (["explore", "connect"] as const)
    .filter(id => (id === "explore" ? d.showFooterExplore : d.showFooterConnect) !== false && groups[id].length)
    .map(id => ({ id, ...words({ id }), copyKeys: custom ? {} : LINK_COPY, items: groups[id] }));
}
