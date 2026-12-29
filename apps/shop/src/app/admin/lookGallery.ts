// The look gallery's pure parts (plan 6.3): which themes to suggest, each one's small preview, and the press's name in
// it. Kept apart from chooseLook.ts, which also saves the chosen look to the shop's own database, so setup mode (code
// plan 18.6), which has no shop yet, shows the same gallery without loading anything that talks to a database.

import type { FirstWeekDoc } from "./firstWeek";
import { THEME_LIBRARY } from "./studio/themeLibrary";
import { stylesFor, type StarterStyle } from "./studio/starterStyles";
import { TEMPLATE_STYLE_IDS } from "../features/site/templateStyles";
import { themedDesign } from "./studio/themeLook";
import type { Sells } from "./sells";
import { SAMPLE_SETS, sampleSetFor, samplePhotoUrl, samplePrice, type SampleSetId } from "./starterSamples";

/** The sign-up answers to "What do you sell?" (signup/form.js, plans 6.2 and 10.1; sells.ts SELLS). */
export type Publishes = Sells;

/** Two or three themes to start from for each answer; no answer gets the general three. */
const SUGGESTED: Record<Publishes | "general", string[]> = {
  books: ["press-folio", "press-rows", "press-shelf"],
  zines: ["press-marquee", "press-mosaic", "press-rows"],
  comics: ["press-marquee", "press-mosaic", "press-shelf"],
  prints: ["press-rows", "press-atlas", "press-folio"],
  mix: ["press-rows", "press-atlas", "press-mosaic"],
  mixed: ["press-rows", "press-atlas", "press-shelf"],
  clothing: ["press-mosaic", "press-atlas", "press-marquee"],
  shoes: ["press-atlas", "press-rows", "press-marquee"],
  jewelry: ["press-kiln", "press-arch", "press-lantern"],
  music: ["press-console", "press-lantern", "press-marquee"],
  other: ["press-kiln", "press-atlas", "press-shelf"],
  // Service businesses: calm looks with room for a price list and a Book button, until their own starter sites exist.
  hair: ["press-arch", "press-kiln", "press-lantern"],
  wellness: ["press-kiln", "press-arch", "press-folio"],
  lessons: ["press-folio", "press-atlas", "press-rows"],
  fitness: ["press-marquee", "press-atlas", "press-console"],
  studio: ["press-mosaic", "press-lantern", "press-arch"],
  services: ["press-atlas", "press-kiln", "press-folio"],
  general: ["press-folio", "press-atlas", "press-shelf"],
};

export type LibraryTheme = { id: string; name: string; mood: string } & Record<string, any>;

/**
 * The looks a press can pick from: ten built shop templates, the most distinct of the seventeen (three quiet, three
 * warm, two bold, two dark). The library keeps every other look, and every template stays in the code, so a shop
 * already on one (Market, Gutter, Cutout, Picnic, Signal, Almanac, Reel, or an older colour variant) still opens,
 * switches and keeps its settings (themeSwitch.ts finds them by id); they are just not offered to new choosers.
 */
const PICKER_LOOKS = ["press-atlas", "press-folio", "press-rows", "press-arch", "press-shelf", "press-kiln", "press-marquee", "press-mosaic", "press-lantern", "press-console"];
/**
 * Starter websites (plan "Editable starter websites", step 4): whole sites made only of Studio sections, on the Standard
 * style, which gets the templates' shared readable floor (templateStyles.ts `themeStyleCss`). Listed after the ten built looks until the gallery (step 5) groups them.
 */
export const STARTER_SITES = ["juniper-slow-season", "juniper-catalogue", "aurel-editorial", "starter-gallery", "starter-warehouse", "starter-larder", "starter-salon", "starter-workshop", "starter-commission", "starter-expedition", "starter-ritual", "starter-residence", "starter-wardrobe", "starter-toolroom", "starter-homeware", "starter-denim", "starter-photobooks", "starter-riso", "starter-mural", "starter-spectrum", "starter-roster", "starter-tableau", "starter-duo"];
/**
 * New starters wait for the platform owner's yes: until the control room's Starter
 * websites page is saved with one turned on, shops are not offered it (control-room/starterSites.js `AWAITING_YES`).
 */
export const AWAITING_YES: readonly string[] = ["starter-expedition", "starter-ritual", "starter-residence", "starter-wardrobe", "starter-toolroom", "starter-homeware", "starter-denim", "starter-photobooks", "starter-riso", "starter-mural", "starter-spectrum", "starter-roster", "starter-tableau", "starter-duo"];
export const isBuiltLook = (t: any) => STARTER_SITES.includes(t.id) || PICKER_LOOKS.includes(t.id) && (TEMPLATE_STYLE_IDS as readonly string[]).includes(String(t.global?.themeStyle || ""));
/**
 * The control room's choice of starters (`platform/starters`, control-room/starterSites.js): their order, which are
 * hidden, which carry a New tag, and every starter the platform owner has seen (one added since stays hidden until
 * they turn it on). Null (never saved, or not readable) shows every starter in STARTER_SITES order but the new ones
 * still waiting for the owner's yes (AWAITING_YES).
 */
export type StarterChoice = { order?: unknown; hidden?: unknown; fresh?: unknown; known?: unknown; hiddenStyles?: unknown } | null | undefined;
const idsOf = (v: unknown) => (Array.isArray(v) ? v.filter((id): id is string => typeof id === "string") : []);
/** The starters a shop is offered, in the order the control room chose. */
export function offeredStarters(choice?: StarterChoice): string[] {
  if (!choice) return STARTER_SITES.filter(id => !AWAITING_YES.includes(id));
  const known = idsOf(choice.known), hidden = idsOf(choice.hidden), order = idsOf(choice.order);
  const shown = (id: string) => known.includes(id) && !hidden.includes(id);
  return [...order.filter(id => STARTER_SITES.includes(id)), ...STARTER_SITES.filter(id => !order.includes(id))].filter((id, i, all) => shown(id) && all.indexOf(id) === i);
}
/** The starters the control room marked New (only ones still offered). */
export const newStarters = (choice?: StarterChoice): string[] => (choice ? idsOf(choice.fresh).filter(id => offeredStarters(choice).includes(id)) : []);
/**
 * A starter's named styles a shop is offered (studio/starterStyles.ts), its own first. The control room hides a style by
 * `starter/style` id in `hiddenStyles`; the starter's own style always shows.
 */
export function offeredStyles(id: string, choice?: StarterChoice): StarterStyle[] {
  const hidden = choice ? idsOf(choice.hiddenStyles) : [];
  return stylesFor(id).filter((s, i) => i === 0 || !hidden.includes(`${id}/${s.id}`));
}
export const builtLooks = (choice?: StarterChoice) => {
  const all = (THEME_LIBRARY as unknown as LibraryTheme[]).filter(isBuiltLook);
  const starters = offeredStarters(choice).map(id => all.find(t => t.id === id)).filter((t): t is LibraryTheme => !!t);
  return [...all.filter(t => !STARTER_SITES.includes(t.id)), ...starters];
};
/** Any look in the library by id, including the older variants that are no longer offered. */
export const libraryLook = (id: string) => (THEME_LIBRARY as unknown as LibraryTheme[]).find(t => t.id === id);
const library = builtLooks;

/** The suggested themes for a sign-up answer, as they are in the library (unknown ids are left out). */
export function suggestedThemes(publishes?: string | null): LibraryTheme[] {
  const ids = SUGGESTED[(publishes && publishes in SUGGESTED ? publishes : "general") as Publishes | "general"];
  return ids.map(id => library().find(t => t.id === id)).filter((t): t is LibraryTheme => !!t);
}

/** The welcome shows once, for a shop whose setup wrote `firstWeek/start`, unless its plan has no shop. */
export function welcomeShows(doc: FirstWeekDoc | null): boolean {
  return !!doc && doc.plan !== "stockroom" && !doc.welcome;
}

/** What the small preview needs from a theme: its colours and type once applied, as the shop would show them. */
export interface LookPreview {
  bg: string; text: string; accent: string;
  headerBg: string; headerText: string;
  button: string; buttonText: string;
  surface: string; border: string;
  headingFont: string; bodyFont: string;
  radius: number; buttonRadius: number; uppercase: boolean;
  columns: { desktop: number; phone: number };
  /** Page, words and accent: the three swatches on the card. */
  swatches: [string, string, string];
  /** The template's own drawing style (themeStyle), so Market stall tilts its cards and Index rows draws rows. */
  style: string;
  /** The rest of what the try-on draws: the announcement bar, the footer, quieter words, the second colour, tags. */
  announcement: { bg: string; text: string } | null;
  footerBg: string; footerText: string; footerHeading: string;
  muted: string; secondary: string;
  badgeBg: string; badgeText: string;
  /** The shop's catalogue heading ("The wall", "On the shelf"…), or "" for the shop's own words. */
  heading: string;
  /** The button words on a product ("Add to bag", "Grab it"…). */
  cta: string;
  /** Picture shape as width / height (3:4 gives 0.75). */
  ratio: number;
  /** Printed outlines and hard shadows (Riso and Marquee): the width and offset in pixels, 0 when the look has none. */
  outline: number; outlineColor: string; shadow: number; shadowColor: string;
  headingWeight: number;
  chips: boolean;
}

const colour = (v: unknown, fallback: string) => (typeof v === "string" && v.trim() ? v : fallback);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/**
 * `theme` as a small picture. With the press's own `design`, the picture is the shop exactly as Use this look would
 * leave it: the look's colours and fonts, plus the press's own settings the look doesn't set (button corners and
 * capitals, template outlines and shadows…). Without one, the look as it comes.
 */
export function lookPreview(theme: LibraryTheme, design?: Record<string, any> | null): LookPreview {
  const k = themedDesign(theme, design && typeof design === "object" ? design : {});
  // On a template, the template's own outline and shadow controls win over the Riso Press ones it falls back to.
  const template = typeof k.themeStyle === "string" && k.themeStyle !== "riso" && k.themeStyle !== "default";
  const set = (v: unknown) => (typeof v === "number" && Number.isFinite(v)) || (typeof v === "string" && v.trim() !== "");
  const pick = (own: string, riso: string) => (template && set(k[own]) ? k[own] : k[riso]);
  const bg = colour(k.backgroundColor, "#ffffff");
  const text = colour(k.textColor, "#111111");
  const accent = colour(k.primaryColor, text);
  const font = colour(k.bodyFont ?? theme.font, "inherit");
  return {
    bg, text, accent,
    headerBg: colour(k.headerBg, bg), headerText: colour(k.headerColor, text),
    button: colour(k.buttonColor, accent), buttonText: colour(k.buttonTextColor, bg),
    surface: colour(k.surfaceColor, bg), border: colour(k.borderColor, text),
    headingFont: colour(k.headingFont ?? theme.font, font), bodyFont: font,
    radius: Math.min(num(k.cardRadius ?? theme.cardRadius, 0), 24),
    buttonRadius: Math.min(num(k.buttonRadius, num(theme.cardRadius, 0)), 999),
    uppercase: k.buttonUppercase === true,
    columns: { desktop: Math.max(2, Math.min(num(k.productColumnsDesktop, 3), 4)), phone: Math.max(1, Math.min(num(k.productColumnsMobile, 1), 2)) },
    swatches: [bg, text, accent],
    style: typeof k.themeStyle === "string" ? k.themeStyle : String((theme as any).global?.themeStyle || ""),
    announcement: k.showAnnouncement === true ? { bg: colour(k.announcementBg, text), text: colour(k.announcementColor, bg) } : null,
    footerBg: colour(k.footerBg, bg), footerText: colour(k.footerTextColor, text), footerHeading: colour(k.footerHeadingColor, colour(k.footerTextColor, text)),
    muted: colour(k.mutedTextColor, text), secondary: colour(k.secondaryColor, accent),
    badgeBg: colour(k.badgeBgPrimary, accent), badgeText: colour(k.badgeTextPrimary, colour(k.buttonTextColor, bg)),
    heading: typeof k.catalogHeading === "string" ? k.catalogHeading.slice(0, 40) : "",
    cta: sentenceCase(colour(k.productCTA ?? theme.productCTA, "Add to bag")),
    ratio: pictureRatio(k.imageAspectRatio ?? theme.imageAspectRatio),
    outline: Math.min(num(pick("templateOutlineWidth", "risoOutlineWidth"), 0), 4),
    outlineColor: colour(pick("templateOutlineColor", "risoOutlineColor"), text),
    shadow: Math.min(num(pick("templateShadowOffset", "risoShadowOffset"), 0), 8),
    shadowColor: colour(pick("templateShadowColor", "risoShadowColor"), text),
    headingWeight: Math.max(400, Math.min(num(k.headingWeight, 700), 900)),
    chips: k.showCategoryChips === true,
  };
}

/** "ADD TO BAG" reads as "Add to bag"; the look's own capitals come back through `uppercase`. */
function sentenceCase(words: string): string {
  const w = words.trim().slice(0, 24).toLowerCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/** "3:4" as 0.75; anything unreadable is a book's 3:4. Kept between a tall 1:2 and a wide 2:1. */
export function pictureRatio(value: unknown): number {
  const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(String(value ?? "").trim());
  const r = m ? Number(m[1]) / Number(m[2]) : 0.75;
  return Number.isFinite(r) && r > 0 ? Math.max(0.5, Math.min(r, 2)) : 0.75;
}

// --- Browsing the looks (the theme store) -----------------------------------------------------------------------

/** How light a colour is, 0 (black) to 1 (white); null when it isn't a #rgb / #rrggbb colour. */
export function lightness(hex: string): number | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map(c => c + c).join("") : m[1];
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** A full template draws its own shop (its own `themeStyle`); every other look recolours and retypes the standard one. */
export const isTemplate = (theme: LibraryTheme) => { const s = lookPreview(theme).style; return !!s && s !== "default"; };
export const isDarkLook = (theme: LibraryTheme) => (lightness(lookPreview(theme).bg) ?? 1) < 0.35;

/** How a look feels, the way a press would say it. Every look has exactly one, so the filters never overlap. */
export type LookFeel = "quiet" | "bold" | "warm" | "dark";
export const LOOK_FEELS: { id: LookFeel; label: string }[] = [
  { id: "quiet", label: "Quiet & classic" },
  { id: "bold", label: "Bold & loud" },
  { id: "warm", label: "Warm & friendly" },
  { id: "dark", label: "Dark & moody" },
];
const BOLD = new Set(["press-marquee", "press-mosaic", "press-market", "press-gutter", "press-cutout", "starter-warehouse", "starter-workshop"]);
const WARM = new Set(["press-shelf", "press-kiln", "press-picnic", "press-arch", "starter-larder", "starter-salon", "starter-commission"]);
/** Dark looks are told by their page colour; the rest are bold, warm or (by default) quiet. */
export const lookFeel = (theme: LibraryTheme): LookFeel => (isDarkLook(theme) ? "dark" : BOLD.has(theme.id) ? "bold" : WARM.has(theme.id) ? "warm" : "quiet");
export const feelLabel = (theme: LibraryTheme) => LOOK_FEELS.find(f => f.id === lookFeel(theme))!.label;

export type LookFilter = "all" | "websites" | LookFeel;
/** "Whole websites" keeps the starter websites (pages, sections and words, not only a look). */
export const LOOK_FILTERS: { id: LookFilter; label: string }[] = [{ id: "all", label: "All looks" }, { id: "websites", label: "Whole websites" }, ...LOOK_FEELS];

/** The looks a filter keeps, in the library's order. */
export function filterLooks(themes: LibraryTheme[], filter: LookFilter): LibraryTheme[] {
  if (filter === "websites") return themes.filter(t => STARTER_SITES.includes(t.id));
  return filter === "all" ? themes : themes.filter(t => lookFeel(t) === filter);
}

/** The faces a look draws with, for loading them before it is shown. */
export const lookFonts = (look: LookPreview) => [...new Set([look.headingFont, look.bodyFont])].filter(f => f && f !== "inherit");

/** What a sample product is, so the try-on draws it (a tee, a tote, a cover…) instead of a blank block. */
export type ProductKind = "book" | "print" | "tee" | "tote" | "sweatshirt" | "cap" | "ring" | "vinyl" | "mug" | "tape" | "towel";
export type PreviewProduct = { title: string; photo: string; maker?: string; price?: string; kind?: ProductKind };

/**
 * Sample products for the try-on when the shop has none yet: the sample set that suits what it sells (the sign-up
 * answer), with its own photos, neutral "Example …" names and example prices (`starterSamples.ts`). A services shop sees
 * its example services as the cards. `setId` shows another set instead (the try-on's "Show with" picker).
 */
export function sampleProducts(publishes?: string | null, setId?: SampleSetId | null): PreviewProduct[] {
  const set = SAMPLE_SETS[setId && SAMPLE_SETS[setId] ? setId : sampleSetFor(publishes)];
  const items = set.products.length
    ? set.products.map((p) => ({ title: p.title, photo: p.photo, price: p.price }))
    : set.services.map((s) => ({ title: s.name, photo: s.photo, price: s.price }));
  return items.map((p) => ({ title: p.title, photo: samplePhotoUrl(set.id, p.photo), maker: "Sample", price: samplePrice(p.price) }));
}

/**
 * The first book's photo, for the look previews (plan 17.8), so a press sees its own cover in each look. Only a secure
 * web address is used; a book with no photo, or a broken one, is skipped.
 */
export function firstBookPhoto(books: any[] | null | undefined): string {
  for (const book of books || []) {
    const url = String(book?.photos?.[0]?.url || book?.photoUrl || "");
    if (url.startsWith("https://")) return url;
  }
  return "";
}

/**
 * The email theme (emailTheme.ts) that goes with a shop look: Market stall and Index rows have their own email colours.
 * Any other look returns null, which leaves a plain "light"/"dark" choice alone but turns a leftover Market stall or
 * Index rows email theme back to "light", so a press that changes its mind is not left with the old colours.
 */
export function emailThemeFor(themeId: string, current?: string | null): "market" | "index" | "light" | null {
  if (themeId === "press-market") return "market";
  if (themeId === "press-rows") return "index";
  return current === "market" || current === "index" ? "light" : null;
}

/**
 * A product's price as the preview shows it, in the shop's own currency and the way the storefront writes it
 * ("CA$ 22.00", as CurrencyContext does: shop prices are kept in Canadian dollars), or "" when it has none. On sale,
 * the sale price.
 */
export function previewPrice(book: any): string {
  const sale = book?.isOnSale && Number(book?.salePrice) > 0 ? Number(book.salePrice) : NaN;
  const n = Number.isFinite(sale) ? sale : Number(book?.retailPrice ?? book?.price);
  if (!Number.isFinite(n) || n <= 0) return "";
  return `CA$ ${n.toFixed(2)}`;
}

/**
 * The press's own books for the look previews: up to `limit` of them, each with its title, its first secure photo and
 * its real price, so every look shows the press's real covers, names and prices. A book with neither a title nor a
 * photo is skipped.
 */
export function ownBooks(books: any[] | null | undefined, limit = 8): { title: string; photo: string; price?: string }[] {
  const out: { title: string; photo: string; price?: string }[] = [];
  for (const book of books || []) {
    if (out.length >= limit) break;
    const title = String(book?.title || "").trim().slice(0, 60);
    const url = String(book?.photos?.[0]?.url || book?.photoUrl || "");
    const photo = url.startsWith("https://") ? url : "";
    const price = previewPrice(book);
    if (title || photo) out.push(price ? { title, photo, price } : { title, photo });
  }
  return out;
}

/** The press's name for the preview header. */
export const pressNameOf = (settings: any) => String(settings?.info?.name || settings?.shopName || "Your press").slice(0, 60);
