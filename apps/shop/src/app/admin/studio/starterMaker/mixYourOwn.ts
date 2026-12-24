// Mix your own (approved by the owner 22 December 2026, option A "Choose from three"): a shop owner picks a feel, some
// colours and what matters on the home page, and gets three finished websites with their own products to choose from.
// Free, and no AI: the same maker that builds our starters builds these, from the lists below, so every result is made
// of parts we have checked. Pure: the same answers always give the same websites. The screen is MixYourOwn.tsx.
import type { Parts, Recipe } from "./starterMaker";
import { themeFrom } from "./starterMaker";
import { paletteKeys, readableExtras } from "../brandKit";
import { getSections } from "../studioModel";
import { categoriesFromProducts } from "../shopMenu";
import { slugify } from "../../../features/site/storeMenu";

export type Colours = Recipe["colours"];
export const MIX_ID = "mix-your-own";
export const MIX_NAME = "Your own mix";

export type FeelId = "calm" | "soft" | "bold" | "crisp";
type Feel = { id: FeelId; name: string; line: string; heading: string; weight: number; body: string; corners: number; button: number; title: number; frames: Omit<Parts, "bag">[] };
/** Each feel: its letters, its corners and three ways to put the page together, one for each website in a set. */
export const FEELS: Feel[] = [
  { id: "calm", name: "Calm", line: "Quiet and roomy", heading: "Instrument Serif", weight: 400, body: "Inter", corners: 4, button: 4, title: 76, frames: [
    { header: "modern", product: "quiet", card: "", shop: "", footer: "line" }, { header: "centered", product: "open", card: "centred", shop: "staggered", footer: "" }, { header: "split", product: "hero", card: "", shop: "ruled", footer: "contact" }] },
  { id: "soft", name: "Soft", line: "Warm and rounded", heading: "DM Serif Display", weight: 400, body: "DM Sans", corners: 20, button: 999, title: 68, frames: [
    { header: "modern", product: "market", card: "market", shop: "", footer: "card" }, { header: "centered", product: "open", card: "framed", shop: "", footer: "centred" }, { header: "shelf", product: "split", card: "", shop: "staggered", footer: "card" }] },
  { id: "bold", name: "Bold", line: "Loud and graphic", heading: "Unbounded", weight: 700, body: "Inter", corners: 0, button: 0, title: 64, frames: [
    { header: "modern", product: "open", card: "framed", shop: "ruled", footer: "wordmark" }, { header: "split", product: "split", card: "caption", shop: "", footer: "contact" }, { header: "market", product: "editorial", card: "", shop: "ruled", footer: "wordmark" }] },
  { id: "crisp", name: "Crisp", line: "Clean and modern", heading: "Familjen Grotesk", weight: 600, body: "Schibsted Grotesk", corners: 8, button: 8, title: 72, frames: [
    { header: "market", product: "open", card: "", shop: "", footer: "" }, { header: "modern", product: "split", card: "caption", shop: "ruled", footer: "line" }, { header: "shelf", product: "open", card: "framed", shop: "", footer: "contact" }] },
];

export type ColourId = "forest" | "berry" | "ink" | "night" | "clay" | "sand" | "logo";
export const MIX_COLOURS: { id: Exclude<ColourId, "logo">; name: string; colours: Colours }[] = [
  { id: "forest", name: "Forest", colours: { paper: "#fbfaf6", ink: "#1d2a24", soft: "#e9ece3", muted: "#55625a", line: "#d5dad0", accent: "#2f5d48", onAccent: "#ffffff", footer: "#1f3a2e", onFooter: "#f4f7f2", footerMuted: "#adc2b5" } },
  { id: "berry", name: "Berry", colours: { paper: "#fffaf8", ink: "#2b161c", soft: "#f8e3e0", muted: "#71535a", line: "#ecd5d1", accent: "#9b2f4a", onAccent: "#ffffff", footer: "#7d2540", onFooter: "#fff5f3", footerMuted: "#f0c4cb" } },
  { id: "ink", name: "Ink", colours: { paper: "#ffffff", ink: "#12151c", soft: "#eef0f4", muted: "#555c6b", line: "#d9dde5", accent: "#2346c9", onAccent: "#ffffff", footer: "#12151c", onFooter: "#f4f6fa", footerMuted: "#a9b1c2" } },
  { id: "night", name: "Night", colours: { paper: "#17181a", ink: "#f4f1ea", soft: "#232527", muted: "#b1aea6", line: "#393b3e", accent: "#e0a458", onAccent: "#17181a", footer: "#0f1011", onFooter: "#f4f1ea", footerMuted: "#a5a29a" } },
  { id: "clay", name: "Clay", colours: { paper: "#fbf3ec", ink: "#33201a", soft: "#f3e0d3", muted: "#735449", line: "#e6cfc0", accent: "#b04a26", onAccent: "#ffffff", footer: "#3d241c", onFooter: "#fdf4ee", footerMuted: "#d8b8a8" } },
  { id: "sand", name: "Sand", colours: { paper: "#f6f1e4", ink: "#27231a", soft: "#e9e1cd", muted: "#5f5745", line: "#d8cfb8", accent: "#77591c", onAccent: "#ffffff", footer: "#27231a", onFooter: "#f8f3e6", footerMuted: "#c2b797" } },
];
/** The plain page a logo's colour is put on (guidedStart `withLogoColours` does the rest). */
const LOGO_BASE: Colours = { paper: "#ffffff", ink: "#17181a", soft: "#f1f1ef", muted: "#5a5b5d", line: "#dcdcd8", accent: "#3a3b3d", onAccent: "#ffffff", footer: "#17181a", onFooter: "#f6f6f4", footerMuted: "#b3b3af" };
const coloursOf = (id: ColourId) => MIX_COLOURS.find((c) => c.id === id)?.colours || LOGO_BASE;

export type MatterId = "new" | "categories" | "story" | "questions" | "signup" | "other";
export const MATTERS: { id: MatterId; name: string; goodsOnly?: boolean }[] = [
  { id: "new", name: "New products" }, { id: "categories", name: "Categories", goodsOnly: true }, { id: "story", name: "Our story" },
  { id: "questions", name: "Questions" }, { id: "signup", name: "Email sign-up" }, { id: "other", name: "Something else" },
];

export type MixAnswers = { feel: FeelId; colour: ColourId; matters: MatterId[]; other?: string };
export const FIRST_ANSWERS: MixAnswers = { feel: "calm", colour: "forest", matters: ["new", "categories", "story"] };
/** `covers`: a book shop. A cover stands tall and fills a wide photo badly, so wide openings start from our own photo. */
export type MixShop = { name: string; design?: any; books: any[]; covers?: boolean };
/** `own`: the owner wrote these words, so they are never marked as a sample. */
type Spec = { type: string; settings: Record<string, unknown>; own?: boolean };
type Photo = { url: string; alt: string };

const isOurs = (url: unknown) => typeof url !== "string" || !url || /\/starters\/|\/samples?\//.test(url);
/** The shop's own product photos, one per product, in the order the shop lists them. */
export const photosOf = (books: any[]): Photo[] => (books || []).flatMap((b) => {
  const url = String(b?.photos?.[0]?.url || b?.photoUrl || "");
  return url ? [{ url, alt: String(b.photos?.[0]?.alt || b.title || "").trim() }] : [];
});

/** What the owner already wrote on their home page (never a starter's sample words): kept in every mix. */
function ownParts(design: any) {
  const mine = getSections(design || {}, { kind: "template", id: "heroPage" }).filter((s: any) => s && !s.sample);
  const set = (test: RegExp) => mine.find((s: any) => test.test(s.type))?.settings as any;
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const top = set(/Opening|Hero|Banner/), story = set(/^ImageWithText/), faq = set(/^FAQ/);
  return {
    title: text(top?.title), body: text(top?.body || top?.subtitle), photo: isOurs(top?.imageUrl) ? null : { url: top.imageUrl as string, alt: text(top.imageAlt) },
    story: story && text(story.title) ? { eyebrow: text(story.eyebrow), title: text(story.title), body: text(story.body), ...(isOurs(story.imageUrl) ? {} : { imageUrl: story.imageUrl, imageAlt: text(story.imageAlt) }), ...(text(story.ctaText) ? { ctaText: text(story.ctaText), ctaUrl: text(story.ctaUrl) || "/page/about" } : {}) } : null,
    questions: Array.isArray(faq?.items) && faq.items.length ? { title: text(faq.title) || "Questions", items: faq.items } : null,
  };
}

/**
 * How many live products have no photo, when it is enough to spoil the picture: too few photos for a row of four, or a
 * quarter of the shop. A big shop with a stray gap isn't bothered.
 */
export function photosMissing(books: any[]): number {
  const missing = books.length - photosOf(books).length;
  return missing && (books.length - missing < 4 || missing >= books.length / 4) ? missing : 0;
}

/** What a kept mix is called: "Big photo, Calm, Forest". */
export const mixLabel = (m: { name: string }, a: MixAnswers) =>
  [m.name, FEELS.find((f) => f.id === a.feel)?.name, a.colour === "logo" ? "My logo's colours" : MIX_COLOURS.find((c) => c.id === a.colour)?.name].filter(Boolean).join(", ");
/** The same answers and the same card always give the same key, so a mix is kept once. */
export const mixKey = (m: { id: string }, a: MixAnswers) =>
  `mix_${[a.feel, a.colour, [...a.matters].sort().join("."), a.matters.includes("other") ? a.other || "" : "", m.id].join("_").toLowerCase().replace(/[^a-z0-9._-]+/g, "-")}`.slice(0, 180);

/** The ways a website can open. One that needs four photos waits until the shop has them. */
const OPENINGS: { id: string; name: string; line: string; photos: number; lead: "new" | "categories" }[] = [
  { id: "photo", name: "Big photo", line: "One wide photo across the top, with your headline on it.", photos: 0, lead: "categories" },
  { id: "four", name: "Four photos", line: "Four of your photos beside the headline, on a band of colour.", photos: 4, lead: "new" },
  { id: "beside", name: "Side by side", line: "Your headline on one side and a photo on the other.", photos: 0, lead: "new" },
  { id: "row", name: "Headline first", line: "A big centred headline over a row of your photos.", photos: 4, lead: "categories" },
  { id: "card", name: "Words on a card", line: "A wide photo with your headline on a card in the corner.", photos: 0, lead: "new" },
  { id: "top", name: "Photo on top", line: "A photo first, then your headline and a few words under it.", photos: 0, lead: "categories" },
];

function openingFor(id: string, words: Record<string, unknown>, photos: Photo[], hero: Photo | null, title: number, covers = false): Spec {
  const at = (n: number) => photos[n % Math.max(photos.length, 1)] || { url: "", alt: "" };
  const one = hero || (covers && id !== "beside" ? { url: "", alt: "" } : at(0));
  // An empty picture is filled with our sample photo for the kind of shop, marked as a sample (presetContent samplePhotoFiller).
  const photo = { imageUrl: one.url, imageAlt: one.alt };
  const split = { ...words, accentWord: "", linkStyle: "buttons", buttonShape: "site", titleSizePx: title, titleSizePxMobile: 40 };
  if (id === "photo") return { type: "PhotoOpeningSection", settings: { ...words, ...photo, linkStyle: "buttons", showScrollCue: false, shadeOpacity: 0.75, captionLeft: "", captionRight: "" } };
  if (id === "four") return { type: "SplitOpeningSection", settings: { ...split, layout: "image-left", phonePhotoFirst: true, panel: "button", linkStyle: "buttons", buttonShape: "", imageUrl: at(0).url, imageAlt: at(0).alt, photo2Url: at(1).url, photo2Alt: at(1).alt, photo3Url: at(2).url, photo3Alt: at(2).alt, photo4Url: at(3).url, photo4Alt: at(3).alt } };
  if (id === "row") return { type: "ImageCollageSection", settings: { ...words, layout: "opening", gap: 12, showCaptions: false, items: [0, 1, 2, 3].map((n) => ({ imageUrl: at(n).url, alt: at(n).alt, linkUrl: "/collections/all" })) } };
  if (id === "card") return { type: "ImageBannerSection", settings: { ...words, ...photo, wordsOnCard: true, height: "large", contentPosition: "bottom-left", textAlign: "left", overlayOpacity: 0 } };
  return { type: "SplitOpeningSection", settings: { ...split, ...photo, layout: id === "top" ? "image-top" : "image-right", phonePhotoFirst: true } };
}

/** The shop's categories with the first photo in each; fewer than two is no choice, so the row is left out. */
function categoryTiles(books: any[], design: any) {
  const listed = (Array.isArray(design?.categories) && design.categories.length ? design.categories : categoriesFromProducts(books)).filter((c: any) => c?.name && c.showInNav !== false);
  return listed.flatMap((c: any) => {
    const inIt = books.filter((b) => (b.categories || []).includes(c.name));
    const photo = photosOf(inIt)[0];
    return inIt.length && photo ? [{ title: String(c.name), imageUrl: photo.url, linkUrl: `/collections/${slugify(c.name)}` }] : [];
  }).slice(0, 4);
}

const QUESTIONS = [
  { question: "What does delivery cost?", answer: "You see the delivery price and how long it takes at checkout, before you pay." },
  { question: "Can I return something?", answer: "See Shipping & returns for how it works, or write to us and we'll help." },
  { question: "How do I reach you?", answer: "Use the contact page. We read every message." },
];

/** `ours`: one of our sample photos stands in the opening until the owner adds their own. */
export type Mix = { id: string; name: string; line: string; ours: boolean; theme: any };

/** Every colour a shop can have, from one set: the shop's name, menu links, prices, stock words and raised cards too, so
 *  nothing keeps the colour of the website before (a dark name on the Night page). */
function rolesFrom(c: Colours): Record<string, string> {
  const page = { id: MIX_ID, label: MIX_NAME, bg: c.paper, text: c.ink, accent: c.accent };
  return { ...paletteKeys(page), ...readableExtras({}, page), cartDrawerMuted: c.muted, navLinkColor: c.ink, productTitleColor: c.ink, productPriceColor: c.ink };
}

/** How many different sets of three there are before they come round again. */
export const MIX_SETS = 6;

/** Three finished websites for these answers. `set` is how many times the owner asked for three more. */
export function mixThree(answers: MixAnswers, shop: MixShop, set = 0): Mix[] {
  const feel = FEELS.find((f) => f.id === answers.feel) || FEELS[0];
  const colours = coloursOf(answers.colour);
  const books = shop.books || [];
  const photos = photosOf(books);
  const own = ownParts(shop.design);
  const words = { eyebrow: "", title: own.title || shop.name || "Welcome", body: own.body || "Have a look around. New things are added often.", ctaText: "Shop everything", ctaUrl: "/collections/all", secondaryCtaText: "", secondaryCtaUrl: "" };
  const usable = OPENINGS.filter((o) => photos.length >= o.photos);
  // Books: the openings made of whole covers come first.
  const wide = (o: { id: string }) => ["photo", "card", "top"].includes(o.id);
  const openings = shop.covers ? [...usable.filter((o) => !wide(o)), ...usable.filter(wide)] : usable;
  const tiles = categoryTiles(books, shop.design);
  const wants = (id: MatterId) => answers.matters.includes(id);

  return [0, 1, 2].map((n) => {
    const turn = set * 3 + n;
    const opening = openings[turn % openings.length];
    // After every opening has been seen once, the same openings come back with another header, cards and footer.
    const frame = feel.frames[(n + Math.floor((set * 3) / openings.length)) % feel.frames.length];
    // Each website in the set starts on its own photo, so three of them never open on the same mug.
    const from = photos.length ? turn % photos.length : 0;
    const turned = [...photos.slice(from), ...photos.slice(0, from)];
    // Three products stand three across; a shop with one or two leaves the row to fill as it adds more.
    const across = n === 1 || books.length < 4 ? 3 : 4;
    // Whole rows only: six products four across would leave a gap that reads as something missing.
    const limit = books.length < across ? across : Math.min(2, Math.floor(books.length / across)) * across;
    const row: Spec = { type: "ProductShowcaseGridSection", settings: { overlayOpacity: 0, grainOpacity: 0, eyebrow: "", title: "New in", linkText: "See everything", linkUrl: "/collections/all", productLimit: limit, productLimitMobile: 4, columnsDesktop: across, columnsMobile: 2, imageAspectRatio: "4:5", showCategoryTag: false, showQuickAdd: false, showFormatLine: false } };
    const categories: Spec | null = tiles.length < 2 ? null : { type: "CollectionListSection", settings: { design: n === 2 ? "bar" : "cards", title: "Shop by category", columns: tiles.length, align: "left", items: tiles } };
    const storyPhoto = turned[1] || turned[0];
    const story: Spec = { type: "ImageWithTextSection", settings: { design: ["edge", "", "panel"][n], layout: n === 1 ? "text-left" : "image-left", eyebrow: "Our story", title: "About us", body: "Say who you are, what you make and why you started.", ctaText: "Read more", ctaUrl: "/page/about", imageUrl: storyPhoto?.url || "", imageAlt: storyPhoto?.alt || "", ...(own.story || {}) }, own: !!own.story };
    const shelves = (opening.lead === "categories" ? [wants("categories") && categories, wants("new") && row] : [wants("new") && row, wants("categories") && categories]);
    const other = (answers.other || "").trim().slice(0, 80);
    const top = openingFor(opening.id, words, turned, own.photo, feel.title, shop.covers);
    const sections = [
      { ...top, own: !!own.title },
      ...shelves,
      wants("story") && story,
      wants("other") && other && { type: "RichTextSection", settings: { align: "left", html: `<h2>${escapeHtml(other)}</h2><p>Add your words here in the designer.</p>` } },
      wants("questions") && { type: "FAQSection", settings: { subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", ...(own.questions || { title: "Questions", items: QUESTIONS }) }, own: !!own.questions },
      wants("signup") && { type: "NewsletterSection", settings: {} },
    ].filter(Boolean) as Spec[];
    const recipe: Recipe = {
      id: MIX_ID, name: MIX_NAME, brand: "", mood: opening.line, bestFor: [],
      colours, fonts: { heading: feel.heading, headingWeight: feel.weight, body: feel.body },
      frame: { header: [], product: [], card: [], shop: [], footer: [], bag: [] }, shape: { corners: feel.corners, photo: "4:5", columns: across },
      // Only a stand-in: a real shop gets its own banner in its place (sells.ts withOwnBanner).
      notice: "Your announcement", shopHeading: "All products", shopIntro: "", products: [],
      pages: { heroPage: sections, "page:about": [{ type: "PageContentSection", settings: { showTitle: true, showBody: true } }] },
      starterPages: ["about", "shipping", "contact"],
      extra: { pageTitleUppercase: false, sentenceWords: true, buttonRadius: feel.button, showCollectionMeta: false, showCardSwatches: true, showQuickView: false, cardPriceWeight: "500", navLinkWeight: "500" },
    };
    // What was picked travels with the design (themeBase.mix), so the control room can say which feels and colours shops choose.
    const theme = { ...themeFrom(recipe, { ...frame, bag: "right" }, rolesFrom(colours)), mix: { feel: feel.id, colour: answers.colour, opening: opening.id } };
    return { id: `${set}-${n}-${opening.id}`, name: opening.name, line: opening.line, ours: top.settings.imageUrl === "", theme };
  });
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
