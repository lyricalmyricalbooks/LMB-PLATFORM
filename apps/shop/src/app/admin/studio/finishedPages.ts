// Pages that arrive finished (every page as good as home, 24 December 2026): All pages › Add a page shows them as pictures.
// Each is the page's own words at the top, then ordinary parts in the shop's own look. The words say what to write and are
// marked as samples, and the page is a draft, so shoppers never see them by accident. Pure; drawn by StudioAddPage.tsx.
import { PAGE_STARTERS, pageFromStarter, type PageStarter } from "./pageStarters";
import { readyPart, type ReadyShop } from "./readyPart";
import type { SamplePhoto } from "./presetContent";
import type { Section } from "./studioModel";

type Part = [designId: string, settings?: Record<string, any>];
export type FinishedPage = {
  id: string; label: string; summary: string; title: string; slug: string;
  /** The words under the page's title. */
  body: string;
  showInNav: boolean; showInFooter?: boolean; listsPosts?: boolean;
  /** Only for shops that sell books. */
  books?: boolean;
  parts: Part[];
};

const p = (...lines: string[]) => lines.map(t => `<p>${t}</p>`).join("");
/** Every part starts where the page's own words do. */
const IN_LINE = { containerWidth: "page" };
const top = (design: string, more: Record<string, any> = {}): Part => [design, { showEyebrow: false, ...more }];

export const FINISHED_PAGES: FinishedPage[] = [
  { id: "about", label: "About", summary: "Who you are and how you work", title: "About", slug: "about", showInNav: true,
    body: p("Say who you are and what you make, in two or three sentences.", "Then say why you started. One true detail is worth more than ten fine words."),
    parts: [top("PageContentSection~story"), ["MulticolumnSection", { ...IN_LINE, cardStyle: "plain", align: "left" }],
      ["ImageWithTextSection~right", { ...IN_LINE, title: "Where we work", body: "Describe the place your things are made or chosen, and who you would meet there.", ctaText: "See everything", ctaUrl: "/collections/all" }]] },
  { id: "contact", label: "Contact", summary: "A photo, your details and a form", title: "Contact", slug: "contact", showInNav: true,
    body: p("Say how to reach you and how soon you reply.", "Add your address and opening hours if people can visit."),
    parts: [top("PageContentSection~half"), ["ContactFormSection", { layout: "left", title: "Write to us", subtitle: "Your message comes straight to our inbox." }]] },
  { id: "faq", label: "Questions", summary: "Answers people can open and close", title: "Questions", slug: "faq", showInNav: false, showInFooter: true,
    body: p("The answers people ask for most. Can't find yours? Write to us below."),
    parts: [top("PageContentSection"), ["FAQSection~ruled", { ...IN_LINE, title: "Before you ask", items: [
      { question: "How long does delivery take?", answer: "Say how long an order usually takes to arrive.", group: "Delivery" },
      { question: "Where do you send to?", answer: "List the countries you send to.", group: "Delivery" },
      { question: "Can I send something back?", answer: "Say how many days people have, and who pays for the postage.", group: "Returns" },
      { question: "What if it arrives damaged?", answer: "Say what to send you, and what you do about it.", group: "Returns" },
      { question: "Can I change my order?", answer: "Say how long an order can still be changed.", group: "Orders" },
      { question: "Do you wrap gifts?", answer: "Say yes or no, and what it costs.", group: "Orders" }] }],
      ["ContactFormSection", { layout: "left", title: "Still have a question?", subtitle: "Write to us and we'll help." }]] },
  { id: "shipping", label: "Shipping and returns", summary: "Times, costs and how returns work", title: "Shipping and returns", slug: "shipping-returns", showInNav: false, showInFooter: true,
    body: p("Say in one or two lines how you send orders, and what happens if something isn't right."),
    parts: [top("PageContentSection"),
      ["TableSection~beside", { ...IN_LINE, title: "Delivery times", columns: 3, h1: "Where", h2: "How long", h3: "Cost", h4: "", note: "", items: [
        { c1: "In our country", c2: "0 to 0 days", c3: "$0" }, { c1: "Nearby countries", c2: "0 to 0 days", c3: "$0" }, { c1: "Everywhere else", c2: "0 to 0 days", c3: "$0" }] }],
      ["FAQSection~ruled", { ...IN_LINE, title: "Returns", items: [
        { question: "How long you have", answer: "Say how many days people have to send something back." },
        { question: "How to send it back", answer: "Say where to send it, and who pays for the postage." },
        { question: "When you get your money back", answer: "Say how soon you refund, and how." },
        { question: "Damaged or lost parcels", answer: "Say what to send you, and what you do about it." }] }]] },
  { id: "stockists", label: "Where to find us", summary: "Shops and markets, by region", title: "Where to find us", slug: "stockists", showInNav: false, showInFooter: true,
    body: p("Say where people can see your things in person."),
    parts: [top("PageContentSection"), ["StockistsSection", { ...IN_LINE, title: "", align: "left", items: [
      { name: "Name of the shop", address: "Street address", town: "Town", region: "First region" }, { name: "Name of the shop", address: "Street address", town: "Town", region: "First region" },
      { name: "Name of the shop", address: "Street address", town: "Town", region: "First region" }, { name: "Name of the shop", address: "Street address", town: "Town", region: "Second region" },
      { name: "Name of the shop", address: "Street address", town: "Town", region: "Second region" }] }],
      ["ImageWithTextSection", { ...IN_LINE, title: "Sell our things in your shop", body: "Say who you like to work with, the smallest order, and how to start.", ctaText: "Write to us", ctaUrl: "/page/contact" }]] },
  { id: "sizes", label: "Size guide", summary: "A table and how to measure", title: "Size guide", slug: "size-guide", showInNav: false, showInFooter: true,
    body: p("Say how your things fit, and what to do between two sizes."),
    parts: [top("PageContentSection"), ["TableSection~beside", { ...IN_LINE, title: "Your size", note: "Say whether these are the body's measurements or the garment's, and in which unit." }],
      ["MulticolumnSection~notes", { ...IN_LINE, title: "How to measure", items: [
        { title: "Chest", body: "Say where to hold the tape.", imageUrl: "" }, { title: "Waist", body: "Say where to hold the tape.", imageUrl: "" }, { title: "Length", body: "Say where to start and stop.", imageUrl: "" }] }]] },
  { id: "submissions", label: "Submissions", summary: "What you look for and how to send it", title: "Submissions", slug: "submissions", showInNav: true, books: true,
    body: p("Say what kind of work you publish, and what you don't take."),
    parts: [top("PageContentSection~half"), ["MulticolumnSection~notes", { title: "How it works", items: [
      { title: "Send it", body: "Say what to send, in which format, and where.", imageUrl: "" }, { title: "We read it", body: "Say who reads it and how long that takes.", imageUrl: "" }, { title: "You hear from us", body: "Say whether you reply to everyone.", imageUrl: "" }] }]] },
  { id: "journal", label: "Blog", summary: "Your posts, newest first", title: "Journal", slug: "journal", showInNav: true, listsPosts: true,
    body: p("Say in one line what you write about."), parts: [top("PageContentSection")] },
];

const ONE_PHOTO = new Set(["PageContentSection", "ImageWithTextSection"]);

/** The finished pages this shop can add: no second blog, and submissions only where books are sold. */
export const finishedPagesFor = (shop: { books: boolean; pages: { listsPosts?: boolean; kind?: string }[] }): FinishedPage[] =>
  FINISHED_PAGES.filter(f => (!f.books || shop.books) && !(f.listsPosts && shop.pages.some(x => x.listsPosts && x.kind !== "post")));

/** The page itself (a draft with a web address no other page has) and its parts. */
export function finishedPage(page: FinishedPage, shop: ReadyShop, pages: { slug?: string }[]) {
  const starter: PageStarter = { ...PAGE_STARTERS[0], ...page, outline: [] };
  // Each part with one photo takes the next one, so the same photo never shows twice on a page.
  const own = shop.photos || [], photos: SamplePhoto[] = [...own, ...(shop.samples?.photos || []).filter(x => !own.some(o => o.url === x.url))];
  // Each kind of page starts at another photo, so two pages side by side don't look the same.
  let next = Math.max(0, FINISHED_PAGES.filter(f => f.parts.some(([id]) => id.includes("~half") || id.includes("~story"))).indexOf(page));
  const parts: Section[] = page.parts.map(([id, settings]) => {
    const part = readyPart(id, shop), one = ONE_PHOTO.has(part.type) && (part.type !== "PageContentSection" || part.settings.design) && photos.length > 0;
    const at = one ? next++ % photos.length : -1, photo = photos[at];
    return { ...part, settings: { ...part.settings, ...settings, ...(photo ? { imageUrl: photo.url, imageAlt: photo.alt || "" } : {}) },
      // The page's own words are marked on the page; its photo is a sample unless it is already on the website.
      ...(part.type === "PageContentSection" && photo && at >= own.length ? { sample: true } : {}) };
  });
  return { page: { ...pageFromStarter({ ...starter, id: page.id }, pages), sample: true }, parts };
}
