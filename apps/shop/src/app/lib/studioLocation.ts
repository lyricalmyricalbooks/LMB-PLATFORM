// Links that open the Design studio at a particular place: `/admin#designer?t=productPage&b=night-pages&tab=style`.
// Used by What's new and the book editor.

/** One page of settings under Look (`group/topic`), or one exact setting on it (`group/topic/key`). */
export type SettingAddress = `${string}/${string}`;

export type MenuAddress = "top" | "bottom" | `${"top" | "bottom"}:/${string}`;

export type StudioLocation = {
  templateId?: string; showGlobal?: boolean; productSlug?: string; collectionSlug?: string;
  leftTab?: "essentials" | "sections" | "style" | "text" | "menus" | "pages" | "media"; device?: "desktop" | "tablet" | "mobile";
  /** Open on Make it yours, the four steps after a new shop picks its starter (`yours=1`). */
  yours?: boolean;
  /** Open on Version history › Compare with the starter, where a new version of the starter is offered (`starter=1`). */
  starter?: boolean;
  /** Open Text & labels on Site & sharing, the home page's own words for Google (`words=site`). */
  siteWords?: boolean;
  /** Open with the Helper beside the page (`helper=1`); what to ask it waits in the chat itself, never in the address. */
  helper?: boolean;
  /** Focus a specific section inside the page (`s=<sectionId>`). */
  sectionId?: string;
  /** Open one page of settings, or one exact setting on it (`o=checkout/ways`): where an admin page shows on the website. */
  setting?: SettingAddress;
  /** Pages, open on the words of one page or blog post (`w=<its address>`). */
  writing?: string;
  /** One of the two menus (`m=top`), or its link to one address (`m=top:/page/about`), ready to be added when it has none. */
  menu?: MenuAddress;
  /** Checkout, turned to the page shown after paying (`p=paid`). */
  after?: "paid";
  /** Open Find with these words (`q=logo`): the admin's own search handed them over. */
  find?: string;
};

const TABS = new Set(["essentials", "sections", "style", "text", "menus", "pages", "media"]);
// The old Shared layout tab became Page's Header / Footer groups (Studio 2.0 · 1.5).
const RETIRED_TABS: Record<string, StudioLocation["leftTab"]> = { shared: "sections", themes: "style" };
const DEVICES = new Set(["desktop", "tablet", "mobile"]);
const TEMPLATE = /^(heroPage|storefront|productPage|collectionPage|cartPage|page|page404|wishlistPage|accountPage|trackingPage|bookingsPage|eventsPage|classesPage|supportPage|membershipPage|rentalsPage|setsPage|journalPage|page:[\w-]{1,120})$/;
const SLUG = /^[\w-]{1,160}$/;
const SETTING = /^[a-z]\w{0,40}\/[a-z]\w{0,40}(\/[a-z][\w.]{0,80})?$/i;
const MENU = /^(top|bottom)(:\/[\w\-./%?=&#]{0,200})?$/;
const SECTION_ID = /^[\w-]{1,120}$/;

/** Read `#designer?…` (or just its query). Unknown or malformed values are ignored. */
export function parseStudioLocation(hashOrQuery: string): StudioLocation | null {
  const m = hashOrQuery.match(/^#?designer(?:\?(.*))?$/) || (hashOrQuery.startsWith("?") ? [hashOrQuery, hashOrQuery.slice(1)] : null);
  if (!m) return null;
  const q = new URLSearchParams(m[1] || "");
  const loc: StudioLocation = {};
  const t = q.get("t"); if (t && TEMPLATE.test(t)) loc.templateId = t;
  if (q.get("g") === "1") loc.showGlobal = true;
  const b = q.get("b"); if (b && SLUG.test(b)) { loc.productSlug = b; loc.templateId ??= "productPage"; }
  const c = q.get("c"); if (c && SLUG.test(c)) { loc.collectionSlug = c; loc.templateId ??= "collectionPage"; }
  const tab = q.get("tab"); if (tab && TABS.has(tab)) loc.leftTab = tab as StudioLocation["leftTab"]; else if (tab && RETIRED_TABS[tab]) loc.leftTab = RETIRED_TABS[tab];
  const d = q.get("d"); if (d && DEVICES.has(d)) loc.device = d as StudioLocation["device"];
  if (q.get("yours") === "1") loc.yours = true;
  if (q.get("starter") === "1") loc.starter = true;
  if (q.get("helper") === "1") loc.helper = true;
  if (q.get("words") === "site") { loc.siteWords = true; loc.leftTab = "text"; }
  const s = q.get("s"); if (s && SECTION_ID.test(s)) loc.sectionId = s;
  const o = q.get("o"); if (o && SETTING.test(o)) { loc.setting = o as SettingAddress; loc.leftTab = "style"; }
  const w = q.get("w"); if (w && SLUG.test(w)) { loc.writing = w; loc.leftTab = "pages"; }
  const menu = q.get("m"); if (menu && MENU.test(menu)) { loc.menu = menu as MenuAddress; loc.leftTab = "sections"; }
  if (q.get("p") === "paid") { loc.after = "paid"; loc.templateId ??= "cartPage"; }
  const find = q.get("q")?.trim().slice(0, 80); if (find) loc.find = find;
  return loc;
}

export function studioHash(loc: StudioLocation): string {
  const q = new URLSearchParams();
  if (loc.templateId) q.set("t", loc.templateId);
  if (loc.showGlobal) q.set("g", "1");
  if (loc.productSlug) q.set("b", loc.productSlug);
  if (loc.collectionSlug) q.set("c", loc.collectionSlug);
  if (loc.leftTab) q.set("tab", loc.leftTab);
  if (loc.device) q.set("d", loc.device);
  if (loc.yours) q.set("yours", "1");
  if (loc.starter) q.set("starter", "1");
  if (loc.helper) q.set("helper", "1");
  if (loc.siteWords) q.set("words", "site");
  if (loc.sectionId) q.set("s", loc.sectionId);
  if (loc.setting) q.set("o", loc.setting);
  if (loc.writing) q.set("w", loc.writing);
  if (loc.menu) q.set("m", loc.menu);
  if (loc.after) q.set("p", loc.after);
  if (loc.find) q.set("q", loc.find);
  const query = q.toString();
  return `#designer${query ? "?" + query : ""}`;
}

/** The Studio location matching a storefront address. */
export function locationForPath(pathname: string, base = "/"): StudioLocation {
  const path = "/" + pathname.slice(base.length).replace(/^\/+/, "");
  const decode = (v: string) => { try { return decodeURIComponent(v); } catch { return v; } };
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/(?:books|products)\/([^/]+)/))) return { templateId: "productPage", productSlug: decode(m[1]) };
  if ((m = path.match(/^\/collections\/([^/]+)/))) return { templateId: "collectionPage", collectionSlug: decode(m[1]) };
  if ((m = path.match(/^\/page\/([^/]+)/))) return { templateId: `page:${decode(m[1])}` };
  if (path === "/checkout") return { templateId: "cartPage" };
  if (path === "/wishlist") return { templateId: "wishlistPage" };
  if (path.startsWith("/account")) return { templateId: "accountPage" };
  if (path === "/track") return { templateId: "trackingPage" };
  if (path === "/book" || path.startsWith("/book/")) return { templateId: "bookingsPage" };
  if (path === "/events") return { templateId: "eventsPage" };
  if (path === "/classes") return { templateId: "classesPage" };
  if (path === "/support") return { templateId: "supportPage" };
  if (path === "/membership") return { templateId: "membershipPage" };
  if (path === "/rentals") return { templateId: "rentalsPage" };
  if (path === "/sets") return { templateId: "setsPage" };
  if (path === "/journal" || path.startsWith("/journal/")) return { templateId: "journalPage" };
  return { templateId: "heroPage" };
}
