// Section designs (plan "Editable starter websites", step 2, 23 November 2026). Like Squarespace's section picker,
// Add section lists ready-made designs grouped by what the section is for (an opening banner, products, words…), not by
// how it is built. A design is a section type plus some of that section's own settings, so adding one gives an ordinary
// section the owner edits like any other (`settingsWithoutControl` in themeCheck.ts, run on every design by
// sectionDesigns.test.ts). Every section type has its plain design (id = the type), so nothing that could be added
// before is missing; the extra designs follow it. Pure: the registry is passed in.

/** What Add a part groups by: what the part does for a shopper, the everyday ones first. */
export const SECTION_KINDS = [
  { id: "products", label: "Show what you sell", blurb: "Grids, carousels and single products from your shop." },
  { id: "words", label: "Tell your story", blurb: "Words, photos beside words, and columns." },
  { id: "questions", label: "Answer questions", blurb: "What people ask, with the answers folded away." },
  { id: "signups", label: "Stay in touch", blurb: "Email sign-up, contact form, your own forms and social links." },
  { id: "opening", label: "Open the page", blurb: "A big first look: a photo, a headline and a button." },
  { id: "pictures", label: "Show photos and video", blurb: "Photo grids, collages, video and a map." },
  { id: "trust", label: "Share kind words", blurb: "Quotes, reviews, logos and numbers." },
  { id: "offers", label: "Announce something", blurb: "Moving words, slim strips and countdowns." },
  { id: "bookings", label: "Take bookings", blurb: "Times, services, your team and opening hours." },
  { id: "apps", label: "Use an app", blurb: "Blocks from apps you added in Settings › Apps." },
  { id: "build", label: "Build your own", blurb: "Free layouts and your own code." },
] as const;
export type SectionKind = (typeof SECTION_KINDS)[number]["id"];

const KIND_OF: Record<string, SectionKind> = {
  HeroSection: "opening", ImageBannerSection: "opening", VideoHeroSection: "opening", SlideshowSection: "opening",
  ProductGridHeaderSection: "products", ProductShowcaseGridSection: "products", ProductCoverCarouselSection: "products",
  FeaturedProductSection: "products", FeaturedCollectionSection: "products", BookSpotlightSection: "products",
  CollectionListSection: "products", StaffNotesTableSection: "products", PricingTableSection: "products", StickyAddToBagSection: "products",
  ShoppablePhotoSection: "products", LookbookSection: "products", BuildBoxSection: "products",
  PageContentSection: "words", TextContentSection: "words", RichTextSection: "words", ImageWithTextSection: "words", SplitOpeningSection: "opening", PhotoOpeningSection: "opening", BigIntroSection: "words", FeatureDuoSection: "words", StoryOrbitSection: "words",
  MulticolumnSection: "words", FeatureGridSection: "words", FAQSection: "questions", CollapsibleSection: "questions", BlogPostsSection: "words",
  GallerySection: "pictures", ImageCollageSection: "pictures", VideoSection: "pictures", MapSection: "pictures",
  TestimonialsSection: "trust", PraiseQuotesSection: "trust", TeamSection: "trust", StockistsSection: "trust", ClientReviewsSection: "trust", LogoListSection: "trust", StatsCounterSection: "trust",
  MarqueeSection: "offers", PromoStripSection: "offers", CountdownSection: "offers", EphemeraRowSection: "offers",
  NewsletterSection: "signups", NewsletterPopupSection: "signups", ContactFormSection: "signups", FormSection: "signups", FollowUsSection: "signups",
  BookTimeSection: "bookings", ServiceMenuSection: "bookings", BookingTeamSection: "bookings", BookCallSection: "bookings", BookingHoursSection: "bookings",
  CompositionSection: "build", RowSection: "build", CustomHTMLSection: "build",
  AppBlockSection: "apps",
};

/** The kind a section type belongs to. A type missing here shows under Build your own (the test lists every type). */
export const kindOf = (type: string): SectionKind => KIND_OF[type] || "build";

/** What each kind shows first: the parts most shops want, in the order they are most often wanted. The rest follow. */
const FIRST = ["ProductShowcaseGridSection", "FeaturedProductSection", "ProductShowcaseGridSection~two", "ProductShowcaseGridSection~four", "CollectionListSection", "FeaturedCollectionSection", "ShoppablePhotoSection", "LookbookSection",
  "ProductShowcaseGridSection~newest", "ProductShowcaseGridSection~sale", "FeaturedCollectionSection~three", "BookSpotlightSection", "ProductShowcaseGridSection~quick",
  "ImageWithTextSection", "ImageWithTextSection~right", "TextContentSection", "FeatureGridSection", "ImageWithTextSection~colour", "BigIntroSection", "MulticolumnSection", "ImageWithTextSection~dark",
  "ImageBannerSection", "SplitOpeningSection", "SplitOpeningSection~top", "PhotoOpeningSection", "HeroSection~left", "SlideshowSection",
  "GallerySection", "ImageCollageSection", "ImageCollageSection~stagger", "GallerySection~two", "VideoSection",
  "TestimonialsSection", "PraiseQuotesSection~big", "PraiseQuotesSection~grid", "TeamSection"];
const LAST = ["ProductGridHeaderSection", "EphemeraRowSection", "PageContentSection", "StickyAddToBagSection"];
const rank = (id: string) => { const at = FIRST.indexOf(id); return at >= 0 ? at : LAST.includes(id) ? 1000 : 500; };
/** The designs as Add a part lists them. */
export const inWantedOrder = (designs: SectionDesign[]): SectionDesign[] => designs.map((d, i) => ({ d, i })).sort((a, b) => rank(a.d.id) - rank(b.d.id) || a.i - b.i).map(x => x.d);

export type SectionDesign = { id: string; type: string; kind: SectionKind; label: string; description: string; settings: Record<string, any> };
type Extra = Omit<SectionDesign, "kind" | "id"> & { key: string };

/** Ready-made designs beyond each section's plain one. Settings are only the section's own fields. */
const EXTRA: Extra[] = [
  { type: "HeroSection", key: "centred", label: "Centred headline", description: "Headline and button in the middle of a full photo.", settings: { align: "center" } },
  { type: "HeroSection", key: "left", label: "Headline on the left", description: "Words on the left, the photo filling the rest.", settings: { align: "left" } },
  { type: "HeroSection", key: "short", label: "Short banner", description: "A shorter opening, so products show sooner.", settings: { align: "left", height: "small" } },
  // Where the photo sits (page fills the screen, 23 December 2026): the first choice for the openings most starters use.
  { type: "SplitOpeningSection", key: "top", label: "Photo on top", description: "One wide photo, with the headline and words under it.", settings: { layout: "image-top" } },
  { type: "SplitOpeningSection", key: "right", label: "Photo on the right", description: "Big words beside a photo that runs to the edge.", settings: { layout: "image-right" } },
  { type: "SplitOpeningSection", key: "left", label: "Photo on the left", description: "A photo that runs to the edge, big words beside it.", settings: { layout: "image-left" } },
  { type: "ImageBannerSection", key: "full", label: "Full-screen photo", description: "The photo fills the screen, words in the lower corner.", settings: { height: "full", contentPosition: "bottom-left", textAlign: "left" } },
  { type: "ImageBannerSection", key: "strip", label: "Photo strip", description: "A slim photo band with a line of words.", settings: { height: "small", contentPosition: "center-center", textAlign: "center" } },
  { type: "ProductShowcaseGridSection", key: "four", label: "Four across", description: "A tight grid, four on computers and two on phones.", settings: { columnsDesktop: 4, columnsMobile: 2, imageAspectRatio: "3:4" } },
  { type: "ProductShowcaseGridSection", key: "two", label: "Two large", description: "Big photos, two at a time.", settings: { columnsDesktop: 2, columnsMobile: 1, imageAspectRatio: "4:5", productLimit: 4 } },
  { type: "ProductShowcaseGridSection", key: "newest", label: "New arrivals", description: "Your newest products, eight of them.", settings: { productSource: "newest", productLimit: 8 } },
  { type: "ProductShowcaseGridSection", key: "sale", label: "On sale", description: "Only products with a sale price.", settings: { productSource: "onSale" } },
  { type: "ImageWithTextSection", key: "left", label: "Picture on the left", description: "A picture with your words beside it.", settings: { layout: "image-left" } },
  { type: "ImageWithTextSection", key: "right", label: "Picture on the right", description: "Your words first, the picture after.", settings: { layout: "text-left" } },
  { type: "FeatureGridSection", key: "four", label: "Four points", description: "Four short points in a row.", settings: { columns: 4, align: "center" } },
  { type: "MulticolumnSection", key: "two", label: "Two columns", description: "Two side-by-side blocks of words.", settings: { columns: 2, align: "left" } },
  { type: "ShoppablePhotoSection", key: "words-left", label: "Words beside the photo", description: "Your words on the left, the shoppable photo on the right.", settings: { layout: "words-left", aspect: "portrait" } },
  { type: "ShoppablePhotoSection", key: "wide", label: "Wide photo", description: "One wide photo across the page, words above it.", settings: { layout: "words-above", aspect: "wide" } },
  { type: "LookbookSection", key: "slider", label: "Lookbook slider", description: "Looks side by side that shoppers swipe through.", settings: { layout: "slider" } },
  { type: "GallerySection", key: "four", label: "Four-photo rows", description: "Smaller photos, four to a row.", settings: { columns: 4 } },
  { type: "TestimonialsSection", key: "left", label: "Quotes on the left", description: "Reviews lined up on the left.", settings: { align: "left" } },
  { type: "PraiseQuotesSection", key: "grid", label: "Quote cards", description: "Press quotes as a grid of cards.", settings: { layout: "grid", align: "left" } },
  { type: "NewsletterSection", key: "left", label: "Sign-up on the left", description: "The sign-up box lined up with your text.", settings: { align: "left" } },
  // Second round (step 2, part 2): every kind gets real choices, including the parts the Juniper starters are made of
  // (big capitals, colour blocks, dark bands, a moving ticker, a staggered collage, quick add). Colours come from the
  // theme's own colour schemes (dark = Noir, bright = Flare), never a fixed colour, so they follow any look.
  { type: "HeroSection", key: "capitals", label: "Big capitals", description: "Huge capital letters over a full photo.", settings: { align: "left", textTransform: "uppercase", headingSize: 120, headingWeight: "800" } },
  { type: "VideoHeroSection", key: "full", label: "Full-screen video", description: "A moving picture that fills the screen.", settings: { minHeight: "100vh", textAlign: "left" } },
  { type: "SlideshowSection", key: "dark", label: "Dark slideshow", description: "Slides on a dark band, changing by themselves.", settings: { colorSchemeId: "scheme-inverse", autoplay: true } },
  { type: "ProductShowcaseGridSection", key: "quick", label: "Quick add", description: "Shoppers add to the bag straight from the grid.", settings: { columnsDesktop: 4, columnsMobile: 2, showQuickAdd: true, showCategoryTag: true } },
  { type: "ProductCoverCarouselSection", key: "tall", label: "Full-screen carousel", description: "One product at a time, filling the screen.", settings: { height: "full" } },
  { type: "FeaturedCollectionSection", key: "three", label: "Three across", description: "Six products from one category, three to a row.", settings: { columnsDesktop: 3, productLimit: 6, align: "left" } },
  { type: "BookSpotlightSection", key: "right", label: "Picture on the right", description: "The product's words first, its photo beside them.", settings: { imagePosition: "right" } },
  { type: "ImageWithTextSection", key: "dark", label: "Dark story band", description: "Your story on a dark band, words beside a picture.", settings: { layout: "text-left", colorSchemeId: "scheme-inverse" } },
  { type: "ImageWithTextSection", key: "colour", label: "Colour block", description: "A picture beside a block of your bright colour.", settings: { layout: "image-left", colorSchemeId: "scheme-accent" } },
  { type: "TextContentSection", key: "narrow", label: "Short note", description: "A few centred lines in a narrow column.", settings: { align: "center", maxWidth: "narrow" } },
  { type: "RichTextSection", key: "statement", label: "Big statement", description: "One large sentence that sets the tone.", settings: { align: "left", headingSize: 64 } },
  { type: "MulticolumnSection", key: "four", label: "Four columns", description: "Four short blocks side by side.", settings: { columns: 4, align: "center" } },
  { type: "FAQSection", key: "plain", label: "Simple questions", description: "Questions and answers without a search box.", settings: { showSearch: false } },
  { type: "BlogPostsSection", key: "two", label: "Two big stories", description: "Your news as two wide cards.", settings: { columns: 2 } },
  { type: "ImageCollageSection", key: "stagger", label: "Staggered photos", description: "Photos set at different heights.", settings: { layout: "stagger" } },
  // From the starters made with real photographs (23 December 2026).
  { type: "PhotoOpeningSection", key: "pair", label: "Two big photos", description: "Two photos side by side, with your headline and buttons under them.", settings: { layout: "pair" } },
  { type: "PhotoOpeningSection", key: "bottom", label: "Words along the bottom", description: "One wide photo with large words along its lower edge.", settings: { layout: "bottom" } },
  { type: "PhotoOpeningSection", key: "card", label: "Words on a coloured card", description: "One wide photo with your headline and buttons on a solid block in the corner.", settings: { layout: "card", linkStyle: "buttons" } },
  { type: "PhotoOpeningSection", key: "clear", label: "Words on a plain photo", description: "A photo that is plain on the right, with your headline straight on it.", settings: { layout: "clear", linkStyle: "buttons" } },
  { type: "CollectionListSection", key: "names", label: "Very large names", description: "Your categories as big words, with a photo that changes as shoppers point at them.", settings: { design: "names", align: "left" } },
  { type: "CollectionListSection", key: "wide", label: "Wide photo links", description: "Large photos with the name under each, for one or two categories.", settings: { design: "wide", columns: 2, photoShape: "4:5", align: "left" } },
  { type: "FAQSection", key: "ruled", label: "Questions beside a heading", description: "The heading on the left, questions between thin lines on the right.", settings: { layout: "ruled", showSearch: false } },
  { type: "ImageCollageSection", key: "tiles", label: "Photo and colour tiles", description: "A wall of photos and solid colour tiles, each with a link.", settings: { layout: "tiles", gap: 0 } },
  { type: "ImageCollageSection", key: "strip", label: "Photos edge to edge", description: "A row of photos with no gaps between them.", settings: { layout: "strip", gap: 0 } },
  { type: "GallerySection", key: "two", label: "Two large photos", description: "Big photos, two to a row.", settings: { columns: 2 } },
  { type: "PraiseQuotesSection", key: "big", label: "One big quote", description: "A single quote in large letters.", settings: { quoteSize: "lg", align: "center" } },
  { type: "TestimonialsSection", key: "dark", label: "Quotes on dark", description: "Reviews on a dark band.", settings: { colorSchemeId: "scheme-inverse" } },
  { type: "StatsCounterSection", key: "colour", label: "Numbers on colour", description: "Your numbers on a band of your bright colour.", settings: { colorSchemeId: "scheme-accent" } },
  { type: "MarqueeSection", key: "ticker", label: "Dark ticker", description: "A slim dark strip of small moving words.", settings: { colorSchemeId: "scheme-inverse", fontSize: 14, speed: 30, uppercase: true } },
  { type: "MarqueeSection", key: "still", label: "Still line of short notes", description: "Three short notes spread across one quiet row.", settings: { still: true, separator: "\u2726", fontSize: 10, bold: false, uppercase: true, letterSpacing: 0.12 } },
  { type: "MarqueeSection", key: "big", label: "Big moving words", description: "Large words gliding across the page.", settings: { fontSize: 72, speed: 40 } },
  { type: "PromoStripSection", key: "slim", label: "Slim strip", description: "A very small line, centred.", settings: { size: "xs", align: "center" } },
  { type: "CountdownSection", key: "colour", label: "Countdown on colour", description: "The timer on a band of your bright colour.", settings: { colorSchemeId: "scheme-accent", align: "center" } },
  { type: "NewsletterSection", key: "bright", label: "Bright sign-up band", description: "The sign-up box on a band of your bright colour.", settings: { align: "center", colorSchemeId: "scheme-accent" } },
  { type: "NewsletterSection", key: "dark", label: "Dark sign-up band", description: "The sign-up box on a dark band.", settings: { align: "center", colorSchemeId: "scheme-inverse" } },
  { type: "FollowUsSection", key: "names", label: "Icons with names", description: "Bigger icons with each account's name.", settings: { showNames: true, iconSize: 32 } },
  { type: "ContactFormSection", key: "full", label: "Full contact form", description: "Asks for a phone number and a subject too.", settings: { showPhone: true, showSubject: true } },
  { type: "FormSection", key: "order", label: "Custom order request", description: "What they'd like, how many, by when, and a budget.", settings: { title: "Ask for a custom order", subtitle: "Tell us what you have in mind and we'll reply with a price.", formName: "Custom order", items: [
    { id: "q-what", label: "What would you like?", kind: "long", required: "yes", options: "", hint: "Size, colours, words: anything that helps." },
    { id: "q-many", label: "How many?", kind: "number", required: "yes", options: "", hint: "" },
    { id: "q-when", label: "When do you need it by?", kind: "date", required: "no", options: "", hint: "" },
    { id: "q-budget", label: "Budget", kind: "choice", required: "no", options: "Under $100\n$100 to $300\nOver $300", hint: "" },
  ] } },
  { type: "FormSection", key: "signup", label: "Workshop or event sign-up", description: "Which date, how they heard of you, and a yes to the rules.", settings: { title: "Save your place", subtitle: "We'll confirm your place by email.", formName: "Workshop sign-up", items: [
    { id: "q-date", label: "Which date suits you?", kind: "choice", required: "yes", options: "Saturday morning\nSaturday afternoon\nSunday morning", hint: "" },
    { id: "q-heard", label: "How did you hear about us?", kind: "choices", required: "no", options: "A friend\nSocial media\nIn the shop", hint: "" },
    { id: "q-ok", label: "I've read the workshop details", kind: "tick", required: "yes", options: "", hint: "" },
  ] } },
  { type: "ServiceMenuSection", key: "left", label: "Price list on the left", description: "Your services lined up with your text.", settings: { align: "left" } },
  { type: "ServiceMenuSection", key: "columns", label: "Price list in columns", description: "Your services side by side by group, like a printed list.", settings: { design: "columns", align: "left" } },
  { type: "BookTimeSection", key: "photos", label: "Classes as large photos", description: "A big photo for each class, its price and length under it.", settings: { design: "photos", align: "left" } },
  { type: "BookingTeamSection", key: "portraits", label: "Team portraits", description: "A large photo of each person people can book.", settings: { design: "portraits", align: "left" } },
  { type: "BookingHoursSection", key: "map", label: "Hours with a map", description: "Opening hours beside a map to find you.", settings: { showMap: true } },
  { type: "ClientReviewsSection", key: "three", label: "Three reviews", description: "Your three newest client reviews.", settings: { maxReviews: 3 } },
  { type: "RowSection", key: "wide", label: "Wide and narrow", description: "Two columns, the first twice as wide.", settings: { layout: "67-33" } },
  { type: "RowSection", key: "thirds", label: "Three columns", description: "Three equal columns for your own blocks.", settings: { layout: "thirds" } },
];

/** One plain design per section type (in registry order), each followed by its extra designs. */
export function sectionDesigns(registry: { type: string; label: string; description: string }[]): SectionDesign[] {
  const out: SectionDesign[] = [];
  for (const meta of registry) {
    const kind = kindOf(meta.type);
    out.push({ id: meta.type, type: meta.type, kind, label: meta.label, description: meta.description, settings: {} });
    for (const extra of EXTRA.filter(e => e.type === meta.type)) {
      out.push({ id: `${meta.type}~${extra.key}`, type: meta.type, kind, label: extra.label, description: extra.description, settings: extra.settings });
    }
  }
  return out;
}

/**
 * Add section's own list: the app block's plain design gives way to one card per app block the shop has (Settings ›
 * Apps, plan phase 4.5), and goes when it has none, so the Apps kind lists only what can be placed.
 */
export function withAppDesigns(designs: SectionDesign[], apps: { appId: string; appName: string; name: string }[]): SectionDesign[] {
  const out = designs.filter(d => d.type !== "AppBlockSection");
  for (const app of apps) {
    out.push({ id: `AppBlockSection~${app.appId}`, type: "AppBlockSection", kind: "apps", label: app.name, description: `From ${app.appName}. Shows the app's own block on your page.`, settings: { appId: app.appId } });
  }
  return out;
}

/** The type and settings a design adds. An id that is a plain type (older links, tests) is that type's plain design. */
export function designParts(id: string): { type: string; settings: Record<string, any> } {
  const [type, key] = id.split("~");
  if (type === "AppBlockSection" && key && /^app_[a-f0-9]{12,32}$/.test(key)) return { type, settings: { appId: key } };
  const extra = key ? EXTRA.find(e => e.type === type && e.key === key) : undefined;
  return { type, settings: extra?.settings || {} };
}

/** Designs matching a search, grouped by kind in SECTION_KINDS order, optionally one kind only. */
export function designGroups(designs: SectionDesign[], query: string, only?: SectionKind | null, extraText: (d: SectionDesign) => string = () => "") {
  const q = query.trim().toLowerCase();
  const hits = designs.filter(d => (!only || d.kind === only) && (!q || `${d.label} ${d.description} ${kindLabel(d.kind)} ${extraText(d)}`.toLowerCase().includes(q)));
  return SECTION_KINDS.map(k => ({ kind: k.id, label: k.label, blurb: k.blurb, items: hits.filter(d => d.kind === k.id) })).filter(g => g.items.length);
}

export const kindLabel = (kind: SectionKind) => SECTION_KINDS.find(k => k.id === kind)?.label || "";

// ── Try another design (starters rethink, step 6) ──
// Like Squarespace's layout switcher: a section flips to another design of its kind and keeps the owner's words,
// photos, links and chosen products. Different section types name the same thing differently (one says title, another
// headline), so each piece of content has a role and the names that hold it.
const ROLES: Record<string, string[]> = {
  eyebrow: ["eyebrow", "kicker"],
  title: ["title", "headline", "sectionTitle"],
  body: ["body", "subtitle", "subheadline", "description", "content", "tagline"],
  buttonText: ["ctaText", "buttonLabel", "buttonText", "linkText"],
  buttonLink: ["ctaUrl", "ctaLink", "buttonUrl", "linkUrl"],
  image: ["imageUrl", "image", "posterUrl"],
  imageAlt: ["imageAlt"],
  video: ["videoUrl"],
};
/** Content kept under its own name when the new design has a setting of the same name. */
const SAME_NAME = ["mobileImageUrl", "secondaryCtaText", "secondaryCtaUrl", "accentWord", "address", "quote", "quoteSource",
  "productSource", "manualSlugs", "productCategory", "productSort", "productSlug", "collectionSlug"];

type Meta = { type: string; label: string; description: string; defaults?: Record<string, any>; blockType?: string; bestIn?: { group?: string } };
type AnySection = { id: string; type: string; settings: Record<string, any>; [k: string]: any };

const filled = (v: unknown) => v !== undefined && v !== null && !(typeof v === "string" && !v.trim()) && !(Array.isArray(v) && !v.length);

/** The design a section is now: the extra design whose settings it still has, else its type's plain design. */
export function currentDesignId(section: AnySection): string {
  const match = EXTRA.filter(e => e.type === section.type && Object.entries(e.settings).every(([k, v]) => JSON.stringify(section.settings?.[k]) === JSON.stringify(v)));
  return match.length ? `${section.type}~${match[match.length - 1].key}` : section.type;
}

/** Designs a section can switch to: the same kind, shown in the same place (never a pop-up for a page band). */
export function designsToTry(section: AnySection, registry: Meta[]): SectionDesign[] {
  const meta = registry.find(m => m.type === section.type);
  const kind = kindOf(section.type);
  if (!meta || kind === "build" || section.type === "PageContentSection") return [];
  const group = meta.bestIn?.group || "";
  const okType = new Set(registry.filter(m => (m.bestIn?.group || "") === group && m.type !== "PageContentSection").map(m => m.type));
  // This part's own layouts first: they change the least. A plain design that is the same as one of its named layouts is
  // left out, so no picture shows twice.
  const twin = (d: SectionDesign) => !d.id.includes("~") && EXTRA.some(e => e.type === d.type
    && Object.entries(e.settings).every(([k, v]) => JSON.stringify(registry.find(m => m.type === d.type)?.defaults?.[k]) === JSON.stringify(v)));
  const own = currentDesignId(section);
  const list = sectionDesigns(registry).filter(d => d.kind === kind && okType.has(d.type) && (d.id === own || !twin(d)));
  return [...list.filter(d => d.type === section.type), ...list.filter(d => d.type !== section.type)];
}

/**
 * The section as another design. The same type keeps everything and takes the design's own settings; another type
 * starts from its defaults and takes over the owner's content by role. Values still equal to the old type's defaults
 * are placeholders, so the new design shows its own. Blocks stay when both types use the same kind of block.
 */
/** What a card's field does, so cards keep their words, photo and link when a design changes the kind of card. */
const CARD_ROLES: string[][] = [
  ["title", "heading", "question", "planName", "label"],
  ["body", "description", "answer", "excerpt", "subtitle", "caption", "quote"],
  ["imageUrl", "logoUrl"],
  ["imageAlt", "alt"],
  ["linkText", "text", "ctaText", "buttonText"],
  ["linkUrl", "url", "ctaUrl", "ctaLink", "buttonUrl"],
];

/** Cards moved into another kind of card, field by role; null when the new kind can't hold their words. */
function carryCards(oldCards: any[], fromKeys: string[], toKeys: string[], toDefaults: any[]): any[] | null {
  const pairs = CARD_ROLES.map(names => [names.find(n => fromKeys.includes(n)), names.find(n => toKeys.includes(n))] as const)
    .filter((pair): pair is readonly [string, string] => !!pair[0] && !!pair[1]);
  if (!pairs.some(([, to]) => CARD_ROLES[0].includes(to) || CARD_ROLES[1].includes(to))) return null;
  const roleKeys = new Set(CARD_ROLES.flat());
  const cards = oldCards.map((card, i) => {
    const base = toDefaults.length ? toDefaults[i % toDefaults.length] || {} : {};
    // Keep the new kind's own extras (an icon, a number, a switch), never its sample words.
    const next: Record<string, any> = Object.fromEntries(Object.entries(base)
      .filter(([k, v]) => !roleKeys.has(k) && k !== "id" && (k === "icon" || typeof v !== "string")));
    if (card?.id) next.id = card.id;
    for (const [from, to] of pairs) if (filled(card?.[from])) next[to] = card[from];
    return next;
  });
  return cards.some(c => pairs.some(([, to]) => filled(c[to]))) ? cards : null;
}

export function withDesign(section: AnySection, designId: string, registry: Meta[], blocksKey: (type: string) => string = () => "items", blockFields: (type: string) => string[] = () => []): AnySection {
  const { type, settings } = designParts(designId);
  const { sample: _sample, ...rest } = section as AnySection & { sample?: boolean };
  if (type === section.type) {
    const plainReset = Object.fromEntries(EXTRA.filter(e => e.type === type).flatMap(e => Object.keys(e.settings))
      .map(k => [k, registry.find(m => m.type === type)?.defaults?.[k]]));
    return { ...rest, settings: { ...section.settings, ...plainReset, ...settings } };
  }
  const from = registry.find(m => m.type === section.type);
  const to = registry.find(m => m.type === type);
  const toDefaults = to?.defaults || {};
  const own = (key: string) => {
    const v = section.settings?.[key];
    return filled(v) && JSON.stringify(v) !== JSON.stringify(from?.defaults?.[key]) ? v : undefined;
  };
  const next: Record<string, any> = { ...JSON.parse(JSON.stringify(toDefaults)), ...settings };
  for (const names of Object.values(ROLES)) {
    const value = names.map(own).find(v => v !== undefined);
    const target = names.find(n => n in toDefaults);
    if (value !== undefined && target) next[target] = value;
  }
  for (const key of SAME_NAME) { const v = own(key); if (v !== undefined && key in toDefaults) next[key] = v; }
  const oldBlocks = section.settings?.[blocksKey(section.type)];
  if (from?.blockType && from.blockType === to?.blockType && Array.isArray(oldBlocks)) next[blocksKey(type)] = oldBlocks;
  else if (to?.blockType && Array.isArray(oldBlocks) && oldBlocks.length) {
    const defaults = toDefaults[blocksKey(type)];
    const carried = carryCards(oldBlocks, blockFields(section.type), blockFields(type), Array.isArray(defaults) ? defaults : []);
    if (carried) next[blocksKey(type)] = carried;
  }
  const { label: _label, ...base } = rest;
  return { ...base, type, settings: next };
}
