// The rules behind Online store's website picker (plan "One website picker: starters and their colours", 26 November 2026). Online store is the one
// place a shop chooses its website. It lists the whole-website starters, each with its colour versions, shown in the shop's
// own kind (products, services or both), and keeps the design from before a change for 30 days so the owner can switch
// back. The pictures are real screenshots of each starter (public/starters/thumbs, scripts/starter-thumbs.mjs), never a
// drawing. Nothing here publishes: a new website goes into Studio's draft, and the shop changes when the owner publishes.

import { libraryLook, offeredStarters, offeredStyles, STARTER_SITES, type StarterChoice } from "./lookGallery";
import { stylesFor, withStyle } from "./studio/starterStyles";
import type { LeadSide, StarterKind } from "./studio/starterDesign";
import type { SavedTheme } from "./studio/savedThemes";
import { suitsAnySize } from "./studio/starterStrengths";

/** One line per starter, what it is like and who it suits, in plain words. */
export const STARTER_BLURB: Record<string, string> = {
  "aurel-editorial": "Bright photos, shopping by colour and clean rows of products. Made for bags, clothing and homeware.",
  "juniper-slow-season": "Two big photos that send shoppers two ways, then products and how to use them. Made for makers and crafts.",
  "juniper-catalogue": "A headline on a bright photo, then a wall of products on colour. Made for stationery, books and small things.",
  "starter-gallery": "One photo across the screen, prints in threes, sizes shown in real rooms. Made for art and prints.",
  "starter-warehouse": "Your name in huge letters over one wide photo, then rows of products. Made for sportswear and a big range.",
  "starter-larder": "Your categories in very large words, then plain rows of food and what's made when. Made for food and drink.",
  "starter-salon": "A big opening in your colour, your full price list and your team. Made for appointments.",
  "starter-workshop": "One wide photo, then your classes with prices. Made for classes and workshops.",
  "starter-expedition": "A dark page with one bright colour and your categories in very large words. Made for outdoor and sports gear.",
  "starter-ritual": "A wall of photos and bright colour blocks, and products you pick from a photo. Made for make-up and beauty.",
  "starter-residence": "A whole room where every piece can be bought, then sofas shown large. Made for furniture and home.",
  "starter-wardrobe": "Two big photos side by side, then six pieces across. Made for fashion labels.",
  "starter-toolroom": "A coloured card on a wide photo and a workbench you can shop from. Made for garden and hardware shops.",
  "starter-riso": "A black page, one hot red and heavy capitals, with boxed products. Made for prints and posters.",
  "starter-mural": "Your products from edge to edge, in one wall of joined photos, with big narrow letters.",
  "starter-spectrum": "One colour at a time, from edge to edge, with a huge word behind a few products.",
  "starter-roster": "Your whole shop as one big list, each name in very large letters across the page.",
  "starter-tableau": "One wide picture at a time that people can shop from, and products standing on one floor.",
  "starter-duo": "Every page in two halves: a photo on one side, a plain list on the other.",
  "starter-photobooks": "A quiet white page with every book at its true size, and a bright footer. Made for books, zines and prints.",
  "starter-denim": "One wide photo, clothes worn four across and your own cloth behind the footer. Made for jeans and workwear.",
  "starter-homeware": "One large photo with your headline beside it, four products across and lots of white. Made for homeware.",
  "starter-commission": "Products on one plain background, how an order works and an enquiry form. Made for work made to order.",
};

/** Which kinds of shop each starter was made for, best first. The rest suit products and both. */
const MADE_FOR: Record<string, StarterKind[]> = {
  "starter-salon": ["services", "both"],
  "starter-workshop": ["services", "both"],
  "starter-commission": ["both", "services", "products"],
};
const suits = (id: string, kind: StarterKind) => (MADE_FOR[id] || ["products", "both"]).includes(kind);

/** The starters a shop is offered, those made for its kind first, otherwise in the control room's order. */
export function startersForKind(kind: StarterKind, choice?: StarterChoice): string[] {
  const offered = offeredStarters(choice);
  return [...offered.filter((id) => suits(id, kind)), ...offered.filter((id) => !suits(id, kind))];
}

/** What an owner can narrow the websites by (Online store › Made for), and which websites were made with it in mind. */
export const MADE_WITH_IN_MIND: { id: string; name: string; starters: string[] }[] = [
  { id: "clothing", name: "Clothing and bags", starters: ["aurel-editorial", "starter-warehouse", "starter-wardrobe", "starter-denim", "starter-mural", "starter-spectrum"] },
  { id: "food", name: "Food and drink", starters: ["starter-larder", "starter-roster"] },
  { id: "home", name: "Home and garden", starters: ["starter-residence", "starter-homeware", "starter-toolroom", "aurel-editorial", "starter-tableau", "starter-duo", "starter-spectrum"] },
  { id: "art", name: "Art, books and prints", starters: ["starter-gallery", "starter-photobooks", "starter-riso", "juniper-catalogue"] },
  { id: "beauty", name: "Beauty and care", starters: ["starter-ritual", "starter-salon"] },
  { id: "time", name: "Appointments and classes", starters: ["starter-salon", "starter-workshop"] },
  { id: "crafts", name: "Crafts and made to order", starters: ["juniper-slow-season", "starter-commission", "starter-workshop"] },
  { id: "sport", name: "Sports and outdoors", starters: ["starter-expedition", "starter-warehouse"] },
];
/** Every website in `ids` that suits `want`: "" is all of them, "other" the ones that suit a small shop or a big one. */
export function madeFor(ids: string[], want: string): string[] {
  if (!want) return ids;
  if (want === "other") return ids.filter((id) => suitsAnySize(id));
  const starters = MADE_WITH_IN_MIND.find((m) => m.id === want)?.starters ?? [];
  return ids.filter((id) => starters.includes(id));
}

export const KIND_WORDS: Record<StarterKind, string> = { products: "Products", services: "Services", both: "Products and services" };

/** The website a design is built on: a starter (with its colour version) or an older look kept as it is. */
export type CurrentWebsite = { id: string | null; style: string | null; name: string };
export function currentWebsite(design: any): CurrentWebsite {
  const base = design?.themeBase;
  const id = typeof base?.id === "string" && STARTER_SITES.includes(base.id) ? base.id : null;
  if (!id) {
    const name = typeof base?.name === "string" && base.name.trim() ? base.name.trim() : "Your own design";
    return { id: null, style: null, name };
  }
  const styles = stylesFor(id);
  const style = styles.some((s) => s.id === base.style) ? base.style : styles[0]?.id || null;
  return { id, style, name: libraryLook(id)?.name || id };
}

/** The starter with one of its colour versions applied (its own colours when the version is unknown). */
export function starterTheme(id: string, style?: string | null): any {
  const theme = libraryLook(id);
  return theme ? withStyle(theme, style) : null;
}

/** The colour versions a shop is offered for a starter (the control room can hide some; the starter's own always shows). */
export const coloursOf = (id: string, choice?: StarterChoice) => offeredStyles(id, choice);

/** A real screenshot of the starter in that colour version: its home page on a computer (720 × 900) or a phone (450 × 800). */
export function thumbUrl(id: string, style: string | null | undefined, base: string = import.meta.env.BASE_URL || "/", screen: "computer" | "phone" = "computer"): string {
  const s = style || stylesFor(id)[0]?.id || "";
  // A colour theme every starter comes in has the computer's picture only.
  const phone = screen === "phone" && !stylesFor(id).find((x) => x.id === s)?.shared;
  return `${base.replace(/\/?$/, "/")}starters/thumbs/${id}-${s}${phone ? "-phone" : ""}.jpg`;
}

/** "Slow Season in Terracotta": the website and its colour version, as a title. */
export function websiteTitle({ id, style, name }: CurrentWebsite): string {
  const colour = id ? stylesFor(id).find((s) => s.id === style)?.name : null;
  return colour ? `${name} in ${colour}` : name;
}

/** Whether two designs are different websites (or the same one in other colours), from their own records. */
export const sameWebsite = (a: CurrentWebsite, b: CurrentWebsite) => a.id === b.id && a.style === b.style && (!!a.id || a.name === b.name);

/** The sample shop on Colophon's own site, for a new tab: the same shop the pictures are taken of. */
export const sampleShopUrl = (id: string, style: string | null | undefined, site = "https://lmb-platform-prod.web.app") =>
  `${site}/demo/?${new URLSearchParams({ starter: id, style: style || stylesFor(id)[0]?.id || "", frame: "1" })}`;

/** The kind a Preview shows the starter as, and which half of a Both shop comes first. */
export type ShowAs = { kind: StarterKind; lead?: LeadSide };

// ---- Switch back ------------------------------------------------------------------------------------------------------

/** The design from before the last website change sits with the saved designs under this id, for 30 days. */
export const SWITCH_BACK_ID = "switch-back";
export const SWITCH_BACK_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export type SwitchBack = SavedTheme & { from: string; to: string };

/** Keeps `design` (the website called `from`) so the owner can come back to it after changing to `to`. */
export function switchBackEntry(design: any, from: string, to: string, now = new Date()): SwitchBack {
  return { id: SWITCH_BACK_ID, name: `Your website before ${to}`, savedAt: now.toISOString(), design: JSON.parse(JSON.stringify(design ?? {})), from, to };
}

/** The saved designs with `entry` as the one design to switch back to (an older one is replaced, never added to). */
export const withSwitchBack = (list: SavedTheme[] | undefined, entry: SwitchBack): SavedTheme[] => [entry, ...(list || []).filter((t) => t.id !== SWITCH_BACK_ID)];

/** The design to switch back to, while it is younger than 30 days. */
export function switchBackOffer(list: SavedTheme[] | undefined, now = new Date()): SwitchBack | null {
  const entry = (list || []).find((t) => t.id === SWITCH_BACK_ID) as SwitchBack | undefined;
  if (!entry?.design || !entry.savedAt) return null;
  const age = now.getTime() - new Date(entry.savedAt).getTime();
  return age >= 0 && age <= SWITCH_BACK_DAYS * DAY ? entry : null;
}

/** "until 26 December": the last day the owner can switch back. */
export function switchBackUntil(entry: SwitchBack): string {
  const end = new Date(new Date(entry.savedAt).getTime() + SWITCH_BACK_DAYS * DAY);
  return end.toLocaleDateString("en-CA", { month: "long", day: "numeric" });
}

/** The designs the owner saved themselves (never the switch-back copy). */
export const ownSavedDesigns = (list: SavedTheme[] | undefined) => (list || []).filter((t) => t.id !== SWITCH_BACK_ID && !(t as KeptMix).mix);

/** A website kept in Mix your own: a saved design that also remembers its mix, so using it later keeps newer words. */
export type KeptMix = SavedTheme & { mix: { theme: any } };
export const MAX_KEPT_MIXES = 6;
export const keptMixes = (list: SavedTheme[] | undefined): KeptMix[] => (list || []).filter((t): t is KeptMix => !!(t as KeptMix).mix?.theme);
