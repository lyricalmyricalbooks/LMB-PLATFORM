// Starter designs (plan "Editable starter websites", step 1, 23 November 2026). A starter is a whole website a new shop
// starts from, the way a Squarespace template or a Shopify theme is: its look (themeLook.ts), the section lists of every
// page it shapes (presetContent.ts: home, shop page, product pages…) and its starter pages. It is made only of what
// Studio edits, so the owner can change every part afterwards (themeCheck.ts `themeProblems`, run on every library
// entry by starterDesign.test.ts).
//
// Where it applies whole: the first pick of a new shop (Choose your look, chooseLook.ts) and the design-before-store
// Studio (designFirst/beforeShop.ts). The shop is new, so there is nothing of the owner's to replace. A later switch in
// Studio › Designs still changes only the look, then offers the layouts as a separate, undoable step (StudioEditor
// `applyLibraryTheme`), because by then the sections are the owner's own work.
import { applyPresetSections, presetPagesToAdd, presetSections, presetStarterPages, starterSampleBooks, type StarterPhotos } from "./presetContent";
import { applyLook } from "./themeSwitch";
import { shopKind } from "../../../shared/shopSells";
import { starterShopWords } from "./starterPages";
import { sampleShopKeys, withoutSampleWords } from "./themeLook";

export { withoutSampleWords };

/** Section metadata lookup (ThemeEditorExtensions `getSectionMeta`), passed in so this file stays pure. */
export type SectionMetaLookup = (type: string) => any;

/**
 * The whole starter on `design`: its look, then its section lists in place of those pages' sections, in the shop's own
 * words (`w`, shared/shopSells `wordsFor`). Pages without a section list in the starter keep theirs. Pure: the same
 * design and starter always give the same result, so applying a starter twice is the same as once. `place` is the
 * shop's own town (`sellerPlace`), for the map and the opening hours.
 */
export function applyStarter(design: any, theme: any, meta: SectionMetaLookup, w: (text: string) => string = (t) => t, samples?: StarterPhotos, opts: { sample?: boolean; place?: string } = {}): any {
  const applied = applyPresetSections(applyLook(design || {}, theme), opts.sample ? theme : withoutSampleLinks(theme), meta, w, samples, { general: !opts.sample, place: opts.place });
  // The made-up brand's own words go only into its sample shop (demo, picker preview); a real shop keeps general words
  // and gets the starter's lines as ideas in Studio (plan "Starters on a real shop", part 1, 1 December 2026).
  return opts.sample ? withStarterShopWords({ ...applied, ...sampleShopKeys(theme), ...(theme?.content?.sampleMenus || {}) }, theme) : applied;
}


/**
 * A real shop doesn't have the starter's sample products, so a picture that leads to one ("Wooden ruler") leads to its
 * shop page instead of a page that isn't there. Only the sample shop keeps the links as drawn.
 */
export function withoutSampleLinks(theme: any): any {
  const content = theme?.content;
  if (!content?.sections || !content.sampleProducts?.length) return theme;
  const samples = new Set(starterSampleBooks(theme).flatMap((book) => [`/books/${book.slug}`, `/products/${book.slug}`]));
  const sections = JSON.parse(JSON.stringify(content.sections), (_, value) => (typeof value === "string" && samples.has(value) ? "/collections/all" : value));
  return { ...theme, content: { ...content, sections } };
}

/**
 * The starter's own Text & labels words (`content.shopWords`) under the shop's own: a word the owner typed always wins.
 * Another starter's word still standing as that starter wrote it is dropped first, so a shop that started on Larder and
 * picks another starter doesn't keep the bakery's footer line. Applying the same starter twice changes nothing more.
 */
export function withStarterShopWords(design: any, theme: any): any {
  const own: Record<string, string> = theme?.content?.shopWords || {};
  const copy = design?.copy && typeof design.copy === "object" ? design.copy : {};
  const others = Object.entries(starterShopWords()).filter(([id]) => id !== theme?.id).map(([, words]) => words);
  const kept = Object.fromEntries(Object.entries(copy).filter(([key, text]) => !others.some((words) => key in words && words[key] === text)));
  const next = { ...own, ...kept };
  if (!Object.keys(own).length && Object.keys(kept).length === Object.keys(copy).length) return design;
  return { ...design, copy: next };
}

/** What a starter sets up, for the picker card and the control room: page names and starter page titles. */
export function starterContents(theme: any): { pages: string[]; starterPages: string[] } {
  return {
    pages: Object.keys(presetSections(theme)),
    starterPages: presetStarterPages(theme).map((s) => s.title),
  };
}

/** The starter pages to add to a shop that has `pages`, as drafts (an address already in use is skipped). */
export const starterPagesToAdd = presetPagesToAdd;

/** Sections that show products: a services shop's version of a starter replaces them (`starterForShop`). */
export const PRODUCT_SECTIONS = new Set([
  "CollectionListSection", "FeaturedProductSection", "ProductGridHeaderSection", "ProductCoverCarouselSection",
  "ProductShowcaseGridSection", "StaffNotesTableSection", "FeaturedCollectionSection", "BookSpotlightSection",
  "EphemeraRowSection", "StickyAddToBagSection", "LaunchSection",
]);

/** Sections that book appointments or classes: a product shop's version of a services starter replaces them. */
export const SERVICE_SECTIONS = new Set(["ServiceMenuSection", "BookTimeSection", "BookingTeamSection", "BookingHoursSection"]);

/**
 * A product or books shop's version of a starter made for appointments or classes (Salon, Workshop; round three,
 * 25 November 2026): the first price list or Book a time row becomes the product grid, keeping its eyebrow and title,
 * and the other booking rows (team, hours, a second booking row) are dropped; a button to Book a time goes to the shop.
 * A starter with none comes back unchanged.
 */
/** A button that sent shoppers to Book a time sends them to the shop instead (a product shop has no bookings). */
/** Points an opening's button (and each slide's) from one destination to another, with the words that go with it. */
function retarget(section: any, from: string, to: string, words: string) {
  const swap = (item: any) => (item?.ctaUrl === from ? { ...item, ctaText: words, ctaUrl: to } : item);
  const settings = section?.settings;
  if (!settings) return section;
  const slides = Array.isArray(settings.slides) ? settings.slides.map(swap) : settings.slides;
  const next = swap(settings);
  return next === settings && slides === settings.slides ? section : { ...section, settings: { ...next, ...(slides ? { slides } : {}) } };
}
/** A collage's own tiles, moved from one destination to another: a tile with words says where it goes now. */
function tilesTo(section: any, from: string, to: string, words: string) {
  const items = section?.type === "ImageCollageSection" ? section.settings?.items : undefined;
  if (!Array.isArray(items) || !items.some((i: any) => String(i?.linkUrl || "").startsWith(from))) return section;
  return { ...section, settings: { ...section.settings, items: items.map((i: any) => (String(i?.linkUrl || "").startsWith(from) ? { ...i, linkUrl: to, ...(i.caption ? { caption: words } : {}) } : i)) } };
}
/** A row people start a booking from: the price list or Book a time. */
const isBooking = (section: any) => section?.type === "ServiceMenuSection" || section?.type === "BookTimeSection";
/** The booking rows a starter without its own gets: plain, readable and in the shop's own colours. */
const PRICE_LIST = { design: "columns", eyebrow: "", align: "left", showDescription: false };
const CLASS_PHOTOS = { design: "photos", eyebrow: "", align: "left" };
const HOURS = { design: "plain", eyebrow: "", align: "left" };
/** One button to the shop is enough: a second one that also leads there goes. */
const toShop = (section: any) => {
  const next = retarget(section, "/book", "/collections/all", "See the collection");
  if (next === section || next.settings.ctaUrl !== "/collections/all" || !String(next.settings.secondaryCtaUrl || "").startsWith("/collections/")) return next;
  const { secondaryCtaText: _text, secondaryCtaUrl: _url, ...settings } = next.settings;
  return { ...next, settings };
};
function goodsVersion<T>(theme: T): T {
  const all = presetSections(theme as any);
  if (!Object.values(all).some((list) => list.some((s) => SERVICE_SECTIONS.has(s.type)))) return theme;
  const sections: Record<string, unknown[]> = {};
  for (const [id, list] of Object.entries(all)) {
    let swapped = false;
    const next: any[] = [];
    // A starter that already has its own product row shows that one where its first booking row was.
    const own = list.some((s) => isBooking(s)) ? list.find((s) => s.type === "ProductShowcaseGridSection") : undefined;
    for (const section of list) {
      if (own && section === own) continue;
      if (!SERVICE_SECTIONS.has(section.type)) { next.push(tilesTo(toShop(section), "/book", "/collections/all", "Shop everything")); continue; }
      if (!swapped && (section.type === "ServiceMenuSection" || section.type === "BookTimeSection")) {
        if (own) { next.push(own); swapped = true; continue; }
        const { eyebrow, title } = (section.settings || {}) as Record<string, unknown>;
        next.push({ type: "ProductShowcaseGridSection", settings: { ...(eyebrow ? { eyebrow } : {}), ...(title ? { title } : {}) } });
        swapped = true;
      }
    }
    sections[id] = next;
  }
  const t = theme as any;
  return { ...t, content: { ...(t.content || {}), sections } } as T;
}

/** The three designs every starter comes in (one website picker, 26 November 2026, Julian). */
export type StarterKind = "products" | "services" | "both";
/** In a Both design, which half comes first: what most customers come for. */
export type LeadSide = "products" | "services";

/**
 * A starter's kind from what the caller knows: "products", "services" or "both" as they are (admin/servicesSetup.ts
 * `shopKindOf`), or a sign-up answer (shared/shopSells: a services answer is services, anything else products).
 */
export function starterKind(sellsOrKind?: string | null): StarterKind {
  if (sellsOrKind === "both" || sellsOrKind === "products" || sellsOrKind === "services") return sellsOrKind;
  return shopKind(sellsOrKind) === "services" ? "services" : "products";
}

/** An opening button that sent visitors to the shop sends them to Book a time instead; a second button to the shop goes. */
const toBooking = (section: any) => {
  const next = retarget(section, "/collections/all", "/book", "Book a time");
  const second = String(next?.settings?.secondaryCtaUrl || "");
  if (!second.startsWith("/collections/") || next.settings.ctaUrl !== "/book") return next;
  const { secondaryCtaText: _text, secondaryCtaUrl: _url, ...settings } = next.settings;
  return { ...next, settings };
};

/**
 * How each starter's Both design is put together (shop types plan, "Every starter in three versions"): which half leads
 * when the shop hasn't said, and the words of the row the other half brings. A starter not listed leads with products.
 */
const BOTH: Record<string, { lead: LeadSide; services?: { eyebrow?: string; title: string }; products?: { eyebrow?: string; title: string }; time?: boolean }> = {
  "aurel-editorial": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "juniper-slow-season": { lead: "products", services: { eyebrow: "", title: "Book a time" }, time: true },
  "juniper-catalogue": { lead: "products", services: { eyebrow: "", title: "Services and classes" } },
  "starter-gallery": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-warehouse": { lead: "products", services: { eyebrow: "", title: "Services and classes" } },
  "starter-larder": { lead: "products", services: { eyebrow: "", title: "Book a time" }, time: true },
  "starter-salon": { lead: "services", products: { eyebrow: "", title: "To take home" } },
  "starter-workshop": { lead: "services", products: { eyebrow: "", title: "To take home" } },
  "starter-expedition": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-ritual": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-residence": { lead: "products", services: { eyebrow: "", title: "Book a visit" } },
  "starter-wardrobe": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-toolroom": { lead: "products", services: { eyebrow: "", title: "Book some help" } },
  "starter-homeware": { lead: "products", services: { eyebrow: "", title: "Book a visit" } },
  "starter-denim": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-riso": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-mural": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-spectrum": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-roster": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-tableau": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-duo": { lead: "products", services: { eyebrow: "", title: "Book a time" } },
  "starter-photobooks": { lead: "products", services: { eyebrow: "", title: "Book a visit" } },
  "starter-commission": { lead: "products", services: { eyebrow: "", title: "Talk to us first" } },
};

/**
 * A starter's sample menus for a shop with nothing to sell: links to the bag, tracking, delivery and product categories
 * go, and a link to the whole shop becomes Book a time.
 */
function bookingMenus(sample: any) {
  if (!sample) return sample;
  const gone = new Set(["shop"]);
  const clean = (list: any[] = []) => list.flatMap((link) => {
    if (link.value === "/collections/all") return [{ ...link, label: "Book a time", value: "/book" }];
    if (["/cart", "/track", "shipping-returns"].includes(link.value) || String(link.value).startsWith("/collections/")) { gone.add(`menu:${link.id}`); return []; }
    return [link];
  });
  const { menus, navOrder } = sample;
  const next = { ...sample };
  if (menus) next.menus = { ...menus, header: clean(menus.header), footer: clean(menus.footer) };
  if (navOrder) next.navOrder = navOrder.filter((id: string) => !gone.has(id));
  return next;
}

/** The services design: product rows become the price list and the time picker, and hours go before the sign-up band. */
function servicesVersion<T>(theme: T): T {
  // A starter with its own bookings pages (31 December 2026) uses those in place of its product pages.
  const booked = (theme as any)?.content?.bookings;
  const sections: Record<string, unknown[]> = {};
  for (const [id, list] of Object.entries(presetSections(theme as any))) {
    if (booked?.sections?.[id]) { sections[id] = booked.sections[id]; continue; }
    let swapped = 0;
    const next: any[] = [];
    // A starter made for bookings has its own price list or classes: its product rows only step aside.
    const own = list.some((s) => isBooking(s));
    for (const section of list) {
      if (!PRODUCT_SECTIONS.has(section.type)) { next.push(tilesTo(swapped || id !== "heroPage" ? section : toBooking(section), "/collections/", "/book", "Book a time")); continue; }
      if (own) continue;
      if (swapped === 0) next.push({ type: "ServiceMenuSection", settings: { ...PRICE_LIST } });
      else if (swapped === 1) next.push({ type: "BookTimeSection", settings: { ...CLASS_PHOTOS } });
      swapped++;
    }
    // Every services home page has a time picker: one product row gives the price list, so the picker follows it.
    if (swapped === 1 && !next.some((s) => s.type === "BookTimeSection")) next.splice(next.findIndex((s) => s.type === "ServiceMenuSection") + 1, 0, { type: "BookTimeSection", settings: { ...CLASS_PHOTOS } });
    if (swapped && !next.some((s) => s.type === "BookingHoursSection")) {
      const signUp = next.findIndex((s) => s.type === "NewsletterSection");
      next.splice(signUp < 0 ? next.length : signUp, 0, { type: "BookingHoursSection", settings: { ...HOURS } });
    }
    sections[id] = next;
  }
  const t = theme as any;
  // Nothing to buy: the header starts without a bag (Studio › Style › Header shows it again), and nothing ships, so the
  // starter's Shipping & returns page stays out (About and Contact still come).
  const pages = Array.isArray(t.content?.starterPages) ? { starterPages: t.content.starterPages.filter((p: string) => p !== "shipping") } : {};
  const { bookings: _used, ...content } = t.content || {};
  if (content.sampleMenus) content.sampleMenus = bookingMenus(content.sampleMenus);
  return { ...t, global: { ...(t.global || {}), hideCartButton: true, ...(booked?.notice ? { announcementText: booked.notice } : {}) }, content: { ...content, sections, ...pages } } as T;
}

/** The Both design: the lead half as its own design, with one row from the other half after its last row. */
function bothVersion<T>(theme: T, lead?: LeadSide | null): T {
  const t = theme as any;
  const recipe = BOTH[t?.id] || { lead: "products" as LeadSide };
  const side = lead === "products" || lead === "services" ? lead : recipe.lead;
  // Made for both (Salon and Workshop, 23 December 2026): its home page has a booking row and a product row of its own.
  const home = presetSections(t).heroPage || [];
  if (side === recipe.lead && home.some((s: any) => isBooking(s)) && home.some((s: any) => PRODUCT_SECTIONS.has(s.type))) return theme;
  // Both keeps the product pages: the bookings pages are only for a shop with nothing to sell.
  const { bookings: _only, ...both } = t.content || {};
  const base: any = side === "services" ? servicesVersion({ ...t, content: both }) : goodsVersion(theme);
  const sections: Record<string, unknown[]> = {};
  for (const [id, list] of Object.entries(presetSections(base))) {
    const next: any[] = [...list];
    if (id === "heroPage") {
      const own = side === "services" ? (s: any) => SERVICE_SECTIONS.has(s.type) && s.type !== "BookingHoursSection" : (s: any) => PRODUCT_SECTIONS.has(s.type);
      let at = -1;
      next.forEach((s, i) => { if (own(s)) at = i; });
      const signUp = next.findIndex((s) => s.type === "NewsletterSection");
      if (at < 0) at = (signUp < 0 ? next.length : signUp) - 1;
      const words = side === "services" ? recipe.products : recipe.services;
      const settings = words ? { ...(words.eyebrow ? { eyebrow: words.eyebrow } : {}), title: words.title } : undefined;
      const extra: any[] = side === "services"
        ? [{ type: "ProductShowcaseGridSection", ...(settings ? { settings } : {}) }]
        : [{ type: "ServiceMenuSection", settings: { ...PRICE_LIST, ...settings, eyebrow: "" } }, ...(recipe.time ? [{ type: "BookTimeSection", settings: { ...CLASS_PHOTOS } }] : [])];
      next.splice(at + 1, 0, ...extra);
      if (!next.some((s) => s.type === "BookingHoursSection")) {
        const end = next.findIndex((s) => s.type === "NewsletterSection");
        next.splice(end < 0 ? next.length : end, 0, { type: "BookingHoursSection", settings: { ...HOURS } });
      }
    }
    sections[id] = next;
  }
  // Both sells things, so the bag stays (the services half's header setting is not carried over).
  const global = { ...(base.global || {}) };
  if (side === "services") { if ((t.global || {}).hideCartButton === undefined) delete global.hideCartButton; else global.hideCartButton = t.global.hideCartButton; }
  // …and so does its Shipping & returns page.
  const pages = t.content?.starterPages ? { starterPages: t.content.starterPages } : {};
  const menus = t.content?.sampleMenus ? { sampleMenus: t.content.sampleMenus } : {};
  return { ...base, global, content: { ...(base.content || {}), sections, ...pages, ...menus } } as T;
}

/**
 * The starter in the design for a kind of shop (24 November 2026; Both added 26 November 2026, Julian: "all the
 * starter websites have to have a product design, service design, and a design that can do both"). `sellsOrKind` is a
 * kind ("products", "services", "both") or a sign-up answer (`starterKind`); `lead` picks which half comes first in
 * Both, and when it is missing the starter's own character decides (`BOTH`).
 *
 * - Products: the starter as it is, or for a starter made for appointments or classes its product version (`goodsVersion`).
 * - Services: the first product row becomes the price list, the second the Book a time cards (a lone row gets both),
 *   any other product row goes, opening hours come before the sign-up band, an opening that pointed to the shop points
 *   to Book a time, and the header starts without a bag.
 * - Both: the lead half's design, then the other half's row (the price list, or "Shop the aftercare" and the like).
 *
 * Every other part of the design is kept, and a product or books shop gets a product starter back unchanged.
 */
export function starterForShop<T>(theme: T, sellsOrKind?: string | null, lead?: LeadSide | null): T {
  if (!theme) return theme;
  const kind = starterKind(sellsOrKind);
  if (kind === "both") return bothVersion(theme, lead);
  if (kind === "services") return servicesVersion(theme);
  return goodsVersion(theme);
}
