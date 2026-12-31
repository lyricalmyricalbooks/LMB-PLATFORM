// Workshop: a pottery studio that runs classes and sells what's made there (sample brand Wabash Pottery). Rebuilt on
// 23 December 2026 with two real photo shoots: a class at the wheels and a studio's shelves. Classes come first, pots after.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/wabash/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, madeBy: string, description: string, dimensions: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, ...(dimensions ? { dimensions } : {}), ...(material ? { material } : {}), ...(madeBy ? { details: { "Made by": madeBy } } : {}), ...more,
});

export const WABASH: Recipe = {
  id: "starter-workshop", name: "Workshop", brand: "Wabash Pottery", shortShelf: true,
  mood: "For classes and workshops: one wide photo, the classes as big pictures with prices, yellow and blackboard green, and a shelf of things made there",
  bestFor: ["Classes and workshops", "Craft studios", "Teaching with a small shop"],
  colours: { paper: "#ffffff", ink: "#1c2523", soft: "#f3f1e8", muted: "#59605c", line: "#d8d8cf", accent: "#2a5f55", onAccent: "#ffffff", footer: "#24302d", onFooter: "#ffffff", footerMuted: "#c9d2cd" },
  fonts: { heading: "Work Sans", headingWeight: 700, body: "Work Sans" },
  frame: { header: ["split"], product: ["open"], card: ["caption"], shop: [""], footer: ["wordmark"], bag: ["left"] },
  shape: { corners: 0, photo: "1:1", columns: 4 },
  notice: "January classes are open for booking", shopHeading: "Pots for sale", shopIntro: "",
  products: [
    p("Ribbed mug", "mug", "Mugs", 38, "Peter", "Thrown thick enough to keep coffee warm for the length of a phone call. The ribs are made with a kidney tool as it turns.", "9 cm tall, 350 ml", "Stoneware, matte white glaze"),
    p("Terracotta mug", "red-mug", "Mugs", 34, "Dan", "Red clay, bare on the outside and glazed clear inside. It marks a little with use.", "10 cm tall, 300 ml", "Terracotta, clear glaze inside"),
    p("Speckled cup", "cups", "Mugs", 32, "Nora", "The one we drink from in the studio. No two have the same speckle.", "7 cm tall, 220 ml", "Speckled stoneware"),
    p("Breakfast bowl", "bowls", "Bowls", 30, "Nora", "Slightly wobbly on purpose, and they still stack.", "14 cm wide", "Porcelain, satin glaze"),
    p("Pinch bowl", "pinch", "Bowls", 28, "Students", "Made by hand in the Friday class, with a row of stamped squares. The money goes to the kiln fund.", "12 cm wide", "Stoneware"),
    p("Sun bowl", "fruit", "Bowls", 46, "Peter", "Pressed over a mould, with a sun stamped in the bottom. Good for fruit or for the things in your pockets.", "22 cm wide", "Grogged stoneware", { soldOut: true }),
    p("Dinner plate", "plates", "Plates and jugs", 36, "Dan", "Flat with a small lip, so sauce stays put. Ask us if you want eight that match.", "27 cm wide", "Porcelain, satin glaze"),
    p("Milk jug", "jug", "Plates and jugs", 44, "Peter", "Pours without dripping. We checked every one with water.", "14 cm tall, 500 ml", "Stoneware, matte white glaze"),
    p("Student tool set", "tools", "Kits and gifts", 29, "", "The eight tools on our class tables: two ribs, a wire, a needle, a sponge and three trimmers.", "", "Beech, steel and sponge"),
    p("Gift card, one class", "gift", "Kits and gifts", 65, "", "Good for any two-hour class. We email it straight away and it doesn't run out.", "", ""),
  ],
  pages: {
    heroPage: [
      { type: "SplitOpeningSection", settings: { layout: "image-top", linkStyle: "buttons", buttonShape: "site", phonePhotoFirst: true, eyebrow: "", accentWord: "", titleSizePx: 68, titleSizePxMobile: 40, title: "Pottery classes for people who've never done it", body: "Six wheels, eight people at most. Clay, tools and firing are in the price.", ctaText: "Pick a class", ctaUrl: "/book", secondaryCtaText: "Shop pots", secondaryCtaUrl: "/collections/all", captionText: "", imageUrl: at("opening"), imageAlt: "A drawing of a potter in an apron among a jar, a mug and a glazed pot" } },
      { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", title: "Classes", subtitle: "", buttonLabel: "See dates", maxServices: 4, showPrice: true, showDescription: true, showLength: true, showAll: true, align: "left" } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { title: "Clay, tools, an apron and two firings are included", caption: "Book a class", tileColor: "#f5cf4f", tileTextColor: "#1c2523", linkUrl: "/book", size: "big" },
        { imageUrl: at("shape"), alt: "A drawing of a round terracotta pot", title: "", linkUrl: "/book" },
        { imageUrl: at("red-mug"), alt: "A drawing of a red mug", title: "", linkUrl: "/collections/mugs" },
        { imageUrl: at("shelf"), alt: "A drawing of a shelf with a pot, a bowl, a mug and a jug", title: "", linkUrl: "/collections/all", size: "wide" } ] } },
      { type: "BookingTeamSection", settings: { design: "portraits", eyebrow: "", title: "Your teachers", showServices: false, align: "left" } },
      plainRow("Made here, for sale", "Shop all pots", "/collections/all", { headingSize: 40, productSource: "all", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "1:1" }),
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 40, title: "Before your first class", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Will I make something good?", answer: "You'll make something. Most people leave the first class with two small bowls, and at least one of them holds soup." },
        { question: "What should I wear?", answer: "Anything you can wash. Clay comes out of everything except suede. Short nails help on the wheel." },
        { question: "When do I get my pots?", answer: "About three weeks later. They dry for one, then go through the kiln twice. We email you when they're on the shelf." },
        { question: "Can we book the whole studio?", answer: "Yes, on Sundays, for six to eight people. Write to us with a date and we'll send a price." } ] } },
      { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", title: "Find the studio", address: "12 Mill Street", showMap: false, showCancelRule: false, note: "Come through the yard. The studio is the building with the blue door.", align: "left" } },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 560, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("shelf"), alt: "A drawing of a shelf with a pot, a bowl, a mug and a jug" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Six wheels in an old school", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: at("teacher"), alt: "A drawing of Peter in an apron", title: "", linkUrl: "/book" }, { imageUrl: at("pair"), alt: "A drawing of two people in aprons, one holding a mug", title: "", linkUrl: "/book" },
        { imageUrl: at("class"), alt: "A drawing of Nora", title: "", linkUrl: "/book" }, { imageUrl: at("handles"), alt: "A drawing of two mugs", title: "", linkUrl: "/book" } ] } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Send us a message", subtitle: "Write to us about a class, a gift or a group. We answer in the evening, once the wheels are clean.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "12 Mill Street. Weekdays 9 to 5, Thursday until 8, Saturday 10 to 4.", imageUrl: at("teacher"), imageAlt: "A drawing of a potter in an apron", fieldLook: "boxes" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("gift"), imageAlt: "A drawing of a boxed pot", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, cartDrawerDesign: "ticket", pageTitleUppercase: false, hideNewsletter: true, footerCardRadius: 0, footerBrandAlign: "start", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 56, pageTitleSizePxMobile: 38, catalogHeadingSize: 56, catalogHeadingSizeMobile: 38, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 1.9, wordmarkWeight: "700", pdpTitleSize: 44, footerGiantSize: 100, announcementBg: "#f5cf4f", announcementColor: "#1c2523", buttonRadius: 6, pdpChipRadius: 6,
    pageGridSide: 32, pageGridSpace: 104, footerNameFit: true, checkoutLook: "halves", checkoutSlipBg: "#f5cf4f" },
};
