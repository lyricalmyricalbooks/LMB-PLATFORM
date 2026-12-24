// A part as it arrives on the page (designer step 3, 23 December 2026): "ready to fill in". A section type's own defaults
// are what a bare part falls back to (starters lean on them, so they stay); what the owner adds gets words that say what to
// write, the shop's own look in place of a fixed colour, its own categories, and photos in every picture spot. A part whose
// words or pictures aren't the shop's yet is marked `sample`, so the publish check names it until the owner edits it.
import { getBlockFields, getBlocksKey, getSectionMeta } from "../ThemeEditorExtensions";
import { slugify } from "../../features/site/storeMenu";
import { samplePhotoFiller, type SamplePhoto, type StarterPhotos } from "./presetContent";
import { designParts } from "./sectionDesigns";
import { makeSection, type Section } from "./studioModel";

export type ReadyShop = {
  /** What fills empty picture spots (starterPhotos). */
  samples?: StarterPhotos;
  /** Photos already on the website, used before the samples. */
  photos?: SamplePhoto[];
  /** The names of the shop's categories. */
  categories?: string[];
  /** The page's own colours, for the one part that needs a colour of its own. */
  look?: { bg?: string; fg?: string };
  /** A shop that sells its time: buttons book instead of shop, and the words ask about visits, not parcels. */
  services?: boolean;
};

const SHOP = "/collections/all";
/** Enough over a photo we don't know yet for the words on it to be read. */
const VEIL = 0.6;
const three = (key: string, value: string) => [1, 2, 3].map(() => ({ [key]: value }));

const READY: Record<string, Record<string, any>> = {
  HeroSection: { title: "Your headline", subtitle: "One line about what you make", ctaText: "Shop now", ctaUrl: SHOP, overlayOpacity: VEIL },
  ImageBannerSection: { eyebrow: "", title: "Your headline", body: "One or two lines about what is new, and why it is worth a look.", ctaUrl: SHOP, ctaText: "Shop now", secondaryCtaText: "", secondaryCtaUrl: "", overlayOpacity: VEIL },
  VideoHeroSection: { headline: "Your headline", subheadline: "One line about what you make", ctaText: "Shop now" },
  SlideshowSection: { slides: [
    { title: "Your first headline", subtitle: "One line about what is new", ctaText: "Shop now", ctaUrl: SHOP, imageUrl: "", overlayOpacity: VEIL },
    { title: "Your second headline", subtitle: "One line about something else", ctaText: "Take a look", ctaUrl: SHOP, imageUrl: "", overlayOpacity: VEIL }] },
  SplitOpeningSection: { eyebrow: "", title: "Your big", accentWord: "headline.", body: "One or two lines about what makes your shop worth a visit.", ctaText: "Shop now" },
  PhotoOpeningSection: { eyebrow: "", body: "One or two lines about what makes your shop worth a visit.", ctaText: "Shop now", captionLeft: "", captionRight: "" },
  FeatureGridSection: { title: "Good to know", items: [
    { title: "How it is made", description: "Say what goes into it, in one line." },
    { title: "How it arrives", description: "Say how you send orders, in one line." },
    { title: "If it isn't right", description: "Say how returns work, in one line." }] },
  MulticolumnSection: { title: "How we work", items: [
    { title: "The start", body: "Say where an idea comes from.", imageUrl: "" },
    { title: "The making", body: "Say how it is made, and by whom.", imageUrl: "" },
    { title: "The finish", body: "Say what happens before it leaves you.", imageUrl: "" }] },
  TextContentSection: { title: "Our story", content: "Write two or three sentences here: who you are, what you make and why you started." },
  RichTextSection: { html: "<h2>Say it in one line</h2><p>Then a sentence or two that explains it.</p>" },
  ImageWithTextSection: { eyebrow: "", title: "Our story", body: "Write two or three sentences here: who you are, what you make and why you started.", ctaText: "Read more", ctaUrl: "/page/about" },
  BigIntroSection: { eyebrow: "", title: "Your\nheadline", body: "Introduce what you make in a few lines." },
  FAQSection: { title: "Questions", items: [
    { question: "How long does delivery take?", answer: "Say how long an order usually takes to arrive.", group: "" },
    { question: "Can I send something back?", answer: "Say how returns work and who pays for the postage.", group: "" },
    { question: "How do I reach you?", answer: "Say how to get in touch and how soon you reply.", group: "" }] },
  CollapsibleSection: { title: "The details", items: [
    { heading: "What it is made of", content: "<p>Say what it is made of.</p>" },
    { heading: "How to look after it", content: "<p>Say how to care for it.</p>" },
    { heading: "Delivery and returns", content: "<p>Say how you send orders and how returns work.</p>" }] },
  TestimonialsSection: { title: "Kind words", items: [
    { quote: "Paste something a customer wrote to you.", author: "Their name", role: "" },
    { quote: "And one more. Short ones read best.", author: "Their name", role: "" },
    { quote: "Three is a good number.", author: "Their name", role: "" }] },
  PraiseQuotesSection: { title: "", items: [
    { quote: "Paste a line from a review or an article here.", source: "Who said it", publication: "" },
    { quote: "Add another when you have one.", source: "Who said it", publication: "" }] },
  LogoListSection: { title: "As seen in", items: ["One", "Two", "Three", "Four"].map(n => ({ logoUrl: "", alt: `Name ${n.toLowerCase()}` })) },
  StatsCounterSection: { sectionTitle: "In numbers", items: [
    { value: "10", label: "Years open", prefix: "", suffix: "", description: "" },
    { value: "3", label: "People", prefix: "", suffix: "", description: "" },
    { value: "120", label: "Things made", prefix: "", suffix: "", description: "" }] },
  TeamSection: { items: [
    { name: "Name", role: "What they do", imageUrl: "" }, { name: "Name", role: "What they do", imageUrl: "" }, { name: "Name", role: "What they do", imageUrl: "" }] },
  TableSection: { title: "Sizes", columns: 4, h1: "Size", h2: "Chest", h3: "Waist", h4: "Length", note: "Say how to measure, and what to do between two sizes.", items: [
    { c1: "Small", c2: "00 cm", c3: "00 cm", c4: "00 cm" }, { c1: "Medium", c2: "00 cm", c3: "00 cm", c4: "00 cm" }, { c1: "Large", c2: "00 cm", c3: "00 cm", c4: "00 cm" }] },
  StockistsSection: { items: [{ name: "Name of the shop", town: "Town" }, { name: "Name of the shop", town: "Town" }, { name: "Name of the shop", town: "Town" }] },
  PricingTableSection: { sectionTitle: "Prices", sectionSubtitle: "", highlightPlan: "Standard", items: [
    { planName: "Small", price: "$20", period: "", description: "Who it is for", features: "What is included\nAnd one more thing", ctaText: "Choose this", ctaLink: SHOP, isHighlighted: false },
    { planName: "Standard", price: "$40", period: "", description: "Who it is for", features: "What is included\nAnd one more thing\nAnd another", ctaText: "Choose this", ctaLink: SHOP, isHighlighted: true },
    { planName: "Large", price: "$80", period: "", description: "Who it is for", features: "What is included\nAnd one more thing\nAnd another", ctaText: "Choose this", ctaLink: SHOP, isHighlighted: false }] },
  MarqueeSection: { text: "A short note · Another short note · One more" },
  PromoStripSection: { text: "One line of news", linkText: "Take a look", linkUrl: SHOP },
  CountdownSection: { eyebrow: "", title: "What happens on the day", ctaText: "Take a look", ctaUrl: SHOP, accentColor: "" },
  LaunchSection: {},
  NewsletterSection: { title: "Stay in touch", description: "New things and the occasional note. No more than twice a month.", buttonLabel: "Sign up" },
  NewsletterPopupSection: { description: "New things and the occasional note." },
  FollowUsSection: {},
  GallerySection: { title: "", items: Array.from({ length: 6 }, () => ({ imageUrl: "", linkUrl: "" })) },
  ImageCollageSection: { items: three("imageUrl", "") },
  LookbookSection: { title: "Three ways to use it" },
  RowSection: { items: [{ kind: "text", title: "Your headline", body: "Write a few lines here. Add photos, buttons or video beside them.", buttonText: "", buttonUrl: "#" }, { kind: "image", imageUrl: "" }] },
  CompositionSection: { title: "", items: [{ id: "composition-group", type: "group", title: "Group", grid: { desktop: { column: 1, span: 8 } }, children: [
    { id: "composition-heading", type: "text", title: "Your headline", body: "Write a few lines here, then add what you like around them." },
    { id: "composition-button", type: "button", text: "Take a look", url: SHOP }] }] },
  CollectionListSection: { items: ["First", "Second", "Third"].map(n => ({ title: `${n} category`, subtitle: "", imageUrl: "", linkUrl: SHOP })) },
  FeatureDuoSection: { number: "", kicker: "", detail: "One line about this product" },
  FeaturedProductSection: { eyebrow: "", accentColor: "" },
  BookSpotlightSection: { eyebrow: "", ctaText: "Take a look" },
  ProductShowcaseGridSection: { title: "New in", productLimit: 6, overlayOpacity: 0, grainOpacity: 0, showCategoryTag: false },
  ProductCoverCarouselSection: { tagline: "", titleItalic: false, colorOverlayOpacity: 0, grainOpacity: 0 },
  ProductGridHeaderSection: { navText: "", cartLabel: "", cartTotalText: "" },
  StaffNotesTableSection: { title: "Our notes" },
  EphemeraRowSection: {},
  BookTimeSection: { eyebrow: "" }, ServiceMenuSection: { eyebrow: "" }, BookingTeamSection: { eyebrow: "" }, BookingHoursSection: { eyebrow: "" },
  BookCallSection: { eyebrow: "", design: "plain" },
};

/** What a shop that sells its time is asked to write instead. */
const VISITS: Record<string, Record<string, any>> = {
  HeroSection: { subtitle: "One line about what you do" },
  VideoHeroSection: { subheadline: "One line about what you do" },
  FeatureGridSection: { items: [
    { title: "Before you come", description: "Say what to bring or do first, in one line." },
    { title: "While you're here", description: "Say how a visit goes, in one line." },
    { title: "If you need to move it", description: "Say how to change a time, in one line." }] },
  MulticolumnSection: { items: [
    { title: "We talk first", body: "Say what you ask, and how long it takes.", imageUrl: "" },
    { title: "The visit", body: "Say what happens, and who does it.", imageUrl: "" },
    { title: "Afterwards", body: "Say what people take home or do next.", imageUrl: "" }] },
  TextContentSection: { content: "Write two or three sentences here: who you are, what you do and why you started." },
  ImageWithTextSection: { body: "Write two or three sentences here: who you are, what you do and why you started." },
  BigIntroSection: { body: "Introduce what you do in a few lines." },
  FAQSection: { items: [
    { question: "How do I change my time?", answer: "Say how, and how much notice you need.", group: "" },
    { question: "What should I bring?", answer: "Say what to bring, or that there is nothing to bring.", group: "" },
    { question: "How do I reach you?", answer: "Say how to get in touch and how soon you reply.", group: "" }] },
  CollapsibleSection: { items: [
    { heading: "Before your visit", content: "<p>Say how to get ready.</p>" },
    { heading: "Changing your time", content: "<p>Say how, and how much notice you need.</p>" },
    { heading: "Getting here", content: "<p>Say where you are and where to park.</p>" }] },
};
/** "Shop now" books a time in a shop that sells its time, in every button of a part. */
const booking = (v: any): any => Array.isArray(v) ? v.map(booking)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, booking(x)]))
  : v === "Shop now" || v === "Take a look" || v === "Choose this" ? "Book a time" : v === SHOP ? "/book" : v;

/** Parts that show what is really in the shop (products, bookings, sign-ups): nothing in them is a sample. */
const REAL = new Set(["ProductShowcaseGridSection", "ProductGridHeaderSection", "ProductCoverCarouselSection", "FeaturedProductSection", "FeaturedCollectionSection", "BookSpotlightSection", "LaunchSection",
  "BuildBoxSection", "StickyAddToBagSection", "NewsletterSection", "NewsletterPopupSection", "FollowUsSection", "ContactFormSection", "FormSection", "PageContentSection", "BlogPostsSection",
  "BookTimeSection", "ServiceMenuSection", "BookingTeamSection", "BookCallSection", "BookingHoursSection", "ClientReviewsSection", "CustomHTMLSection", "AppBlockSection", "StaffNotesTableSection", "EphemeraRowSection"]);
/** People: a picture of something else in their place would only be in the way. */
const NO_SAMPLE_PHOTO = new Set(["TeamSection"]);

/** Photos on the shop's own home page, in order, for the parts it adds next. */
export function websitePhotos(sections: Section[]): SamplePhoto[] {
  const out: SamplePhoto[] = [];
  const take = (record: any) => {
    const url = typeof record?.imageUrl === "string" ? record.imageUrl.trim() : "";
    if (url && !out.some(p => p.url === url)) out.push({ url, alt: String(record.imageAlt || record.alt || "") });
  };
  for (const s of sections) { take(s.settings); (s.settings?.[getBlocksKey(s.type)] || []).forEach?.(take); }
  return out.slice(0, 12);
}

/** The part a design (sectionDesigns.ts) adds. The same design always brings the same photos, so its picture is honest. */
export function readyPart(designId: string, shop: ReadyShop = {}): Section {
  const { type, settings } = designParts(designId);
  let next: Record<string, any> = { ...(getSectionMeta(type)?.defaults || {}), ...(READY[type] || {}), ...(shop.services ? VISITS[type] : {}), ...settings };
  if (shop.services && !REAL.has(type)) next = booking(next);
  if (type === "CollectionListSection" && shop.categories?.length) {
    next = { ...next, items: shop.categories.slice(0, 3).map(title => ({ title, subtitle: "", imageUrl: "", linkUrl: `/collections/${slugify(title)}` })) };
  }
  if (designId === "PraiseQuotesSection~big" || designId === "TestimonialsSection~huge") next = { ...next, items: next.items.slice(0, 1) };
  if (type === "ProductGridHeaderSection" && shop.look?.bg && shop.look.fg) next = { ...next, backgroundColor: shop.look.bg, textColor: shop.look.fg, ruleColor: shop.look.fg };
  const own = shop.photos || [], all = [...own, ...(shop.samples?.photos || [])];
  if (all.length && !REAL.has(type) && !NO_SAMPLE_PHOTO.has(type)) {
    const start = [...designId].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % all.length;
    const photos = [...all.slice(start), ...all.slice(0, start)];
    next = samplePhotoFiller({ photos, imageKeys: shop.samples?.imageKeys || (() => []) })(type, next);
    // A photo's description goes in the field this part reads it from.
    const key = getBlocksKey(type), named = getBlockFields(type).some(f => f.key === "alt");
    if (named && Array.isArray(next[key])) next = { ...next, [key]: next[key].map((item: any) => item?.imageAlt && !item.alt ? (({ imageAlt, ...rest }) => ({ ...rest, alt: imageAlt }))(item) : item) };
  }
  // One quote that large needs no heading over it.
  if (designId === "TestimonialsSection~huge") next = { ...next, title: "" };
  const section = makeSection(type, next);
  return REAL.has(type) ? section : { ...section, sample: true };
}
