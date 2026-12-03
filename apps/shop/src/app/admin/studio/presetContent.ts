// What a theme preset brings besides its look (plan 1.23): section lists for Studio's page templates and starter
// pages. Applying a preset still changes only the look; Studio then offers its content as a separate, undoable step
// that the owner confirms (StudioEditor › applyLibraryTheme).
//
// - Section lists replace the sections of the templates the preset names (the home page, a book page…) in the draft,
//   so nothing reaches shoppers before Publish, and Undo brings the old sections back.
// - Starter pages come from Studio › Pages' starters (pageStarters.ts). Each is added as a draft page, and only when
//   no page already uses its address, so a press's own pages are never replaced or doubled.
import { generalBannerText } from "../../features/site/promises";
import { HOME_LAYOUT_TEMPLATES } from "./homeLayouts";
import { PAGE_STARTERS, pageFromStarter, type PageStarter } from "./pageStarters";
import { isGroupSurface } from "../../features/site/sectionGroups";
import { getSections, makeSection, setSections, type SectionTarget } from "./studioModel";
import { optionCombinations, variantLabel, type ProductOption } from "../../../shared/productOptions";

export type PresetSectionSpec = { type: string; settings?: Record<string, any> };

export type PresetContent = {
  /** Section lists by Studio page template (heroPage = Home, productPage = book page…). */
  sections?: Record<string, PresetSectionSpec[]>;
  /** Studio › Pages starters this look comes with, by starter id (about, shipping, contact…). */
  starterPages?: string[];
  /** The book page's buy box, top to bottom (Page › Buy box blocks); built-in and custom block types only. */
  productBlocks?: { type: string; hidden?: boolean; settings?: Record<string, any> }[];
  /**
   * A starter's own sample shop: a made-up brand's products with their own photos, words and options, shown whenever
   * the starter is previewed. A new shop keeps its own name and products; these only show until it adds its own.
   */
  sampleProducts?: StarterSampleProduct[];
  /** The made-up brand a starter's sample shop belongs to: the name a demo shows when no shop name is given. */
  sampleBrand?: string;
  /** The starter's own words for its starter pages, by Studio › Pages starter id (starterPages.ts). */
  pageWords?: Partial<Record<string, string>>;
  /** A booking starter's own price list and team, shown in previews and demos in place of the general samples. */
  sampleServices?: { name: string; minutes: number; price: number; description: string; group: string; photo: string; places?: number; priceShown?: "from"; longer?: boolean }[];
  sampleTeam?: { name: string; bio: string }[];
  /** The starter's own Text & labels words (starterPages.ts `shopWords`), filled under the shop's own by `applyStarter`. */
  shopWords?: Record<string, string>;
};

export type StarterSampleProduct = {
  title: string; price: number; photo: string;
  /** More photos of the same product (a close-up, the product in use), shown after the first on its page. */
  morePhotos?: string[];
  /** The shelf it sits on (Bags, Bread…): the category shoppers filter by. */
  category?: string;
  /** Two plain sentences: what it is, what it is made of, one detail worth knowing. */
  description?: string;
  /** Only for products that really come with a maker's name, such as a book's author. */
  maker?: string;
  /** Up to three option lists (Size, Colour…); the product gets one variant for each combination. */
  options?: ProductOption[];
  /** Optional product kind ("other", "clothing", "book"…) and structured spec rows for Details. */
  kind?: string;
  material?: string;
  care?: string;
  dimensions?: string;
  specs?: { label: string; value: string }[];
  /** Sold out in the sample shop, so its sold-out page and back-in-stock sign-up can be seen (starter playbook part 2). */
  soldOut?: boolean;
  /**
   * Sizes and colours plan step 9: the shop owner's own dot for each value (`{ Colour: { Oat: "#cfc6b8" } }`), the photos
   * of each colour (`{ Oat: [url…] }`, every url also in photo / morePhotos) and combinations not made ("Navy / XL").
   */
  swatches?: Record<string, Record<string, string>>;
  choicePhotos?: Record<string, string[]>;
  notMade?: string[];
};

const sampleSlug = (title: string) => title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/**
 * A starter's sample products as the shop's pages read books, so previewing a starter shows its own finished sample
 * shop instead of the press's real products. Never saved anywhere. Empty for a look without samples.
 */
export function starterSampleBooks(preset: any): any[] {
  const list: StarterSampleProduct[] = preset?.content?.sampleProducts || [];
  // A starter that sells clothes brings one size guide (plan "Starters on par", step 6), shown on every product that
  // comes in sizes, as a finished shop's product editor would have it.
  const sizeGuide = typeof preset?.content?.sizeGuide === "string" ? preset.content.sizeGuide : "";
  return list.map((p, i) => {
    const options = (p.options || []).filter((o) => o.values.length > 0);
    const notMade = new Set(p.notMade || []);
    const variants = optionCombinations(options).map((picks, v) => {
      const name = variantLabel(options, picks);
      return { id: `v${v + 1}`, name, options: picks, price: p.price, stockLevel: p.soldOut ? 0 : 8, ...(notMade.has(name) ? { notMade: true } : {}) };
    });
    const choiceOf = (url: string) => Object.keys(p.choicePhotos || {}).find((value) => p.choicePhotos![value].includes(url)) || "";
    const swatches = p.swatches ? Object.fromEntries(Object.entries(p.swatches).map(([option, dots]) =>
      [option, Object.fromEntries(Object.entries(dots).map(([value, color]) => [value, { color }]))])) : null;
    return {
      id: `starter-sample-${i + 1}`, slug: sampleSlug(p.title), title: p.title, authorName: p.maker || "", author: p.maker || "",
      // Only a sold-out sample counts its stock: the others stay "not tracked", so no stock line appears on their pages.
      ...(p.soldOut ? { trackInventory: true } : {}),
      retailPrice: p.price, stockLevel: p.soldOut ? 0 : 8, status: "published", isFeatured: i < 4, featured: i < 4,
      categories: [p.category || "Featured"], photos: [p.photo, ...(p.morePhotos || [])].map((url, n) => {
        const choice = choiceOf(url);
        return { id: n ? `s${i + 1}-${n + 1}` : `s${i + 1}`, url, alt: choice ? `${p.title}, ${choice}` : p.title, ...(choice ? { choice } : {}) };
      }),
      description: p.description || "A sample product. Your own products take its place once you add them.",
      ...(p.kind ? { kind: p.kind } : {}),
      ...(p.material ? { material: p.material } : {}),
      ...(p.care ? { care: p.care } : {}),
      ...(p.dimensions ? { dimensions: p.dimensions } : {}),
      ...(Array.isArray(p.specs) && p.specs.length ? { extraDetails: p.specs } : {}),
      ...(options.length ? { options, variants } : {}),
      ...(options.length && swatches ? { swatches } : {}),
      ...(sizeGuide && options.some((o) => /^size$/i.test(o.name)) ? { sizeChart: sizeGuide } : {}),
      createdAt: new Date(Date.UTC(2026, 10, 20 - i)).toISOString(), sample: true,
    };
  });
}

/** The page templates a preset may hold sections for, with the name the owner sees. */
export const PRESET_SECTION_TEMPLATES: Record<string, string> = {
  heroPage: "Home",
  storefront: "Shop page",
  productPage: "Book pages",
  collectionPage: "Category pages",
  cartPage: "Bag page",
  page404: "Missing-page page",
  wishlistPage: "Wishlist",
  accountPage: "Customer account",
  trackingPage: "Order tracking",
  bookingsPage: "Book a time",
  eventsPage: "Events",
  classesPage: "Classes",
  supportPage: "Support",
  membershipPage: "Membership",
  rentalsPage: "Rentals",
  // Every-page section groups (starter websites step 3): what sits under the header and above the footer on every page.
  headerSections: "Under the header (every page)",
  globalSections: "Above the footer (every page)",
  overlaySections: "Pop-up (every page)",
  // A starter's own About and Contact pages (plan "Starters on par", step 2): shown when the page with that address exists.
  "page:about": "About page",
  "page:contact": "Contact page",
  "page:build-a-box": "Build a box page",
};

/** Where a preset's section list goes: a section group is a root list, any other id is a page template. */
const targetOf = (id: string): SectionTarget =>
  isGroupSurface(id) ? { kind: "global", group: id } : { kind: "template", id };

type PresetLike = { homeLayoutTemplate?: string; content?: PresetContent };

/** Every section list the preset holds: its own, plus its home layout (homeLayoutTemplate) for Home unless it gives one. */
export function presetSections(preset: PresetLike): Record<string, PresetSectionSpec[]> {
  const out: Record<string, PresetSectionSpec[]> = {};
  const home = HOME_LAYOUT_TEMPLATES.find(t => t.id === preset?.homeLayoutTemplate);
  if (home) out.heroPage = home.sections;
  for (const [id, list] of Object.entries(preset?.content?.sections || {})) {
    if (id in PRESET_SECTION_TEMPLATES && Array.isArray(list) && list.length) out[id] = list;
  }
  return out;
}

/** The starter pages the preset comes with (unknown ids and the blank page are ignored). */
export function presetStarterPages(preset: PresetLike): PageStarter[] {
  const ids = new Set(preset?.content?.starterPages || []);
  return PAGE_STARTERS.filter(s => s.id !== "blank" && ids.has(s.id));
}

export function hasPresetContent(preset: PresetLike): boolean {
  return Object.keys(presetSections(preset)).length > 0 || presetStarterPages(preset).length > 0 || !!preset?.content?.productBlocks?.length;
}

// Settings that hold an address, a picture or an id, never words: the shop's words leave them alone, so a link such as
// /collections/books keeps working.
const NOT_WORDS = /url|href|link|image|src|slug|handle|collection|icon|video|(?:^|[a-z])Id$|^id$/i;

/**
 * A section's starter settings in the shop's words (code plan 12.18): a shop that doesn't sell books gets "New products"
 * instead of "New books" in the layouts it picks. Only the words change; addresses, pictures and ids are kept.
 */
export function wordedSettings(settings: Record<string, any>, w: (text: string) => string): Record<string, any> {
  const word = (key: string, value: any): any => {
    if (typeof value === "string") return NOT_WORDS.test(key) || /^(?:\/|https?:|#)/.test(value) ? value : w(value);
    if (Array.isArray(value)) return value.map((v) => word(key, v));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, word(k, v)]));
    return value;
  };
  return word("", settings);
}

/** Sections whose words are already a services shop's (Book a time, price list, team, hours, reviews). */
const SERVICES_WORDED = new Set(["BookTimeSection", "ServiceMenuSection", "BookingTeamSection", "BookCallSection", "BookingHoursSection", "ClientReviewsSection"]);

/** A sample photo for a starter's empty picture spots (starterSamples.ts `samplePhotosFor`). */
export type SamplePhoto = { url: string; alt: string };
/** The sample photos and, per section type, the picture fields they may fill (`starterPhotos.ts`). */
export type StarterPhotos = { photos: SamplePhoto[]; imageKeys: (type: string) => string[] };

/**
 * Fills a new section's empty pictures with the shop's sample photos, in turn (24 November 2026, rethink step 2): the
 * section type's own picture fields (`imageKeys`) and the `imageUrl` of each item in its lists (columns, slides,
 * cards). A picture the starter brings is kept, and alt text is set only where it is empty. No photos = unchanged.
 */
export function samplePhotoFiller(samples?: StarterPhotos): (type: string, settings: Record<string, any>) => Record<string, any> {
  const photos = samples?.photos || [];
  let turn = 0;
  const next = () => photos[turn++ % photos.length];
  const fillKey = (item: Record<string, any>, key: string) => {
    if (item[key]) return item;
    const photo = next();
    const alt = key.replace(/Url$/, "Alt");
    return { ...item, [key]: photo.url, ...(alt !== key && !item[alt] ? { [alt]: photo.alt } : {}) };
  };
  return (type, settings) => {
    if (!photos.length || !settings || typeof settings !== "object") return settings;
    let out: Record<string, any> = settings;
    for (const key of samples!.imageKeys(type)) out = fillKey(out, key);
    for (const [key, value] of Object.entries(out)) {
      if (Array.isArray(value) && value.some(v => v && typeof v === "object" && "imageUrl" in v)) {
        out = { ...out, [key]: value.map(v => (v && typeof v === "object" && "imageUrl" in v ? fillKey(v, "imageUrl") : v)) };
      }
    }
    return out;
  };
}

/**
 * A section's settings as a real shop gets them (plan "Starters on a real shop", part 2): a banner keeps only the lines
 * the shop can stand behind, its free-shipping amount taken from the shop's own shipping settings (promises.ts).
 * null leaves the section out (every line was a promise).
 */
function generalSettings(type: string, settings: any): any | null {
  if (type !== "MarqueeSection" || typeof settings.text !== "string") return settings;
  const text = generalBannerText(settings.text, settings.separator || "·");
  return text ? { ...settings, text } : null;
}

/**
 * The draft with the preset's section lists in place of those templates' sections. Everything else is kept. `w` is the
 * shop's words (useShopWords): a books shop's layouts come in exactly as written.
 */
export function applyPresetSections(design: any, preset: PresetLike, meta: (type: string) => any, w: (text: string) => string = (t) => t, samples?: StarterPhotos, opts: { general?: boolean } = {}): any {
  let next = design;
  const fill = samplePhotoFiller(samples);
  for (const [id, specs] of Object.entries(presetSections(preset))) {
    // Marked as the starter's sample until the owner edits it (Studio's Sample badge).
    // Booking sections are written in services words already ("Book" is the verb there), so they are never re-worded.
    const sections = specs.flatMap(s => {
      const settings = { ...(meta(s.type)?.defaults || {}), ...(s.settings || {}) };
      const own = opts.general ? generalSettings(s.type, settings) : settings;
      if (!own) return [];
      return [{ ...makeSection(s.type, fill(s.type, SERVICES_WORDED.has(s.type) ? own : wordedSettings(own, w))), sample: true }];
    });
    next = setSections(next, targetOf(id), sections);
  }
  const blocks = preset?.content?.productBlocks;
  if (Array.isArray(blocks) && blocks.length) {
    const listed = blocks.map((b, i) => ({ id: `${b.type}-${i}`, type: b.type, ...(b.hidden ? { hidden: true } : {}), ...(b.settings ? { settings: wordedSettings(b.settings, w) } : {}) }));
    const productInfoBlocks = withNeededBlocks(listed);
    next = { ...next, productPage: { ...(next.productPage || {}), productInfoBlocks } };
  }
  return next;
}

/**
 * Blocks that show only when a product needs them (a box set's books, add-ons, a gift card's amounts, the back-in-stock
 * sign-up on a sold-out product). A starter lists the blocks of its own sample products; the shop's products may need
 * the others, and a saved list brings missing ones back hidden (productBlocks), which left a real shop's gift cards with
 * no amounts and its sold-out products with no sign-up (found by the starter screen check, 1 December 2026). So the
 * ones a starter leaves out go in beside Add to bag, shown.
 */
const NEEDED_BEFORE_BUY = ["boxSet", "addOns", "giftCard"];
const NEEDED_AFTER_BUY = ["backInStock"];
export function withNeededBlocks<T extends { id: string; type: string }>(blocks: T[]): (T | { id: string; type: string })[] {
  const has = new Set(blocks.map((b) => b.type));
  const before = NEEDED_BEFORE_BUY.filter((t) => !has.has(t)).map((type) => ({ id: type, type }));
  const after = NEEDED_AFTER_BUY.filter((t) => !has.has(t)).map((type) => ({ id: type, type }));
  const buy = blocks.findIndex((b) => b.type === "buy");
  if (buy < 0) return [...blocks, ...before, ...after];
  return [...blocks.slice(0, buy), ...before, blocks[buy], ...after, ...blocks.slice(buy + 1)];
}

/** The draft pages to add for the preset's starters: one per starter whose address no page uses yet. */
export function presetPagesToAdd(preset: PresetLike, pages: { slug?: string }[]) {
  const used = new Set(pages.map(p => p.slug));
  const added: ReturnType<typeof pageFromStarter>[] = [];
  for (const starter of presetStarterPages(preset)) {
    if (used.has(starter.slug)) continue;
    // The starter's own words take the prompts' place and arrive marked Sample until the owner saves the page.
    const words = preset?.content?.pageWords?.[starter.id];
    const page = { ...pageFromStarter(starter, [...pages, ...added]), status: "draft" as const, ...(words ? { body: words, sample: true } : {}) };
    added.push(page);
    used.add(page.slug);
  }
  return added;
}

/** Plain lines for the confirm step: what would be replaced and added. */
export function presetContentSummary(design: any, preset: PresetLike, pages: { slug?: string; title?: string }[]): string[] {
  const lines = Object.entries(presetSections(preset)).map(([id, specs]) => {
    const now = getSections(design, targetOf(id)).length;
    return `${PRESET_SECTION_TEMPLATES[id]}: its ${specs.length} sections replace ${now ? `your ${now} current section${now === 1 ? "" : "s"}` : "the default ones"}`;
  });
  if (preset?.content?.productBlocks?.length) lines.push("Book pages: its buy box layout replaces yours");
  const adding = presetPagesToAdd(preset, pages);
  const kept = presetStarterPages(preset).filter(s => pages.some(p => p.slug === s.slug));
  if (adding.length) lines.push(`Pages added as drafts (not shown to shoppers until you publish them): ${adding.map(p => p.title).join(", ")}`);
  if (kept.length) lines.push(`Kept as they are: your own ${kept.map(s => s.title).join(", ")} page${kept.length === 1 ? "" : "s"}`);
  return lines;
}

/**
 * How many sections in the draft still carry a starter's sample words and pictures (`sample: true`, dropped on the
 * owner's first edit). Publish warns about them so a shop never goes live with sample content by accident.
 */
export function sampleSectionsLeft(design: unknown): number {
  return sampleSectionList(design).length;
}

/** Every section still as a starter wrote it, in the order Studio's pages hold them (id, type and its settings). */
export function sampleSectionList(design: unknown): { id: string; type: string; settings: Record<string, unknown> }[] {
  const found: { id: string; type: string; settings: Record<string, unknown> }[] = [];
  const seen = new Set<unknown>();
  const walk = (value: unknown) => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) { value.forEach(walk); return; }
    const item = value as Record<string, unknown>;
    if (item.sample === true && typeof item.type === "string" && item.settings && typeof item.settings === "object") {
      found.push({ id: String(item.id ?? ""), type: item.type, settings: item.settings as Record<string, unknown> });
      return;
    }
    Object.values(item).forEach(walk);
  };
  walk(design);
  return found;
}
