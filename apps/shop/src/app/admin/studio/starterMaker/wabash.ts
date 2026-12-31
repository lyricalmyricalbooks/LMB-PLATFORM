// Workshop: a pottery studio that runs classes and sells what's made there (sample brand Wabash Pottery). Rebuilt on
// 23 December 2026 with two real photo shoots: a class at the wheels and a studio's shelves. Classes come first, pots after.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/wabash/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, madeBy: string, description: string, dimensions: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, ...(dimensions ? { dimensions } : {}), ...(material ? { material } : {}), ...(madeBy ? { details: { "Made by": madeBy } } : {}), ...more,
});
const any = (n: string) => `/starters/${n}.webp`;

export const WABASH: Recipe = {
  id: "starter-workshop", name: "Workshop", brand: "Wabash", shortShelf: true,
  mood: "One wide picture, big picture tiles and cards with prices, in yellow and deep green, with a short shelf underneath",
  bestFor: ["Bookings and a small shop", "A few favourite things", "Big square pictures"],
  colours: { paper: "#ffffff", ink: "#1c2523", soft: "#f3f1e8", muted: "#59605c", line: "#d8d8cf", accent: "#2a5f55", onAccent: "#ffffff", footer: "#24302d", onFooter: "#ffffff", footerMuted: "#c9d2cd" },
  fonts: { heading: "Work Sans", headingWeight: 700, body: "Work Sans" },
  frame: { header: ["split"], product: ["open"], card: ["caption"], shop: [""], footer: ["wordmark"], bag: ["left"] },
  shape: { corners: 0, photo: "1:1", columns: 4 },
  notice: "January bookings are open", shopHeading: "Everything to take home", shopIntro: "",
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
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-workshop", "Terracotta mug", "At the table"], ["starter-workshop", "Breakfast bowl", "At the table"], ["starter-workshop", "Milk jug", "At the table"], ["starter-workshop", "Sun bowl", "At the table"],
    ["juniper-catalogue", "Large notebook, blue", "On the desk"], ["juniper-catalogue", "Pencils, pack of 6", "On the desk"], ["juniper-catalogue", "Clipboard", "On the desk"], ["juniper-catalogue", "Wooden ruler", "On the desk"],
    ["starter-toolroom", "Wide sun hat, mustard", "Outdoors"], ["starter-toolroom", "Long wicker basket", "Outdoors"], ["starter-toolroom", "Garden snips", "Outdoors"], ["starter-toolroom", "Cotton gloves", "Outdoors"], ["starter-toolroom", "Terracotta pot", "Outdoors"],
    ["starter-salon", "Gift card, $50", "Gifts"], ["juniper-slow-season", "Glazed cup candle", "Gifts"], ["starter-salon", "Fig room diffuser", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "SplitOpeningSection", settings: { layout: "image-top", linkStyle: "buttons", buttonShape: "site", phonePhotoFirst: true, eyebrow: "", accentWord: "", titleSizePx: 68, titleSizePxMobile: 40, title: "Come and try something new, whatever your level", body: "Small groups, plenty of time, and everything you need is included.", ctaText: "Book a time", ctaUrl: "/book", secondaryCtaText: "See the shop", secondaryCtaUrl: "/collections/all", captionText: "", imageUrl: at("opening"), imageAlt: "A drawing of a person in an apron among a jar, a mug and a pot" } },
      { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", title: "What you can book", subtitle: "", buttonLabel: "See dates", maxServices: 4, showPrice: true, showDescription: true, showLength: true, showAll: true, align: "left" } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { title: "Everything you need is in the price", caption: "Book a time", tileColor: "#f5cf4f", tileTextColor: "#1c2523", linkUrl: "/book", size: "big" },
        { imageUrl: at("pair"), alt: "A drawing of two people in aprons", title: "", linkUrl: "/book" },
        { imageUrl: at("red-mug"), alt: "A drawing of a red mug", title: "", linkUrl: "/collections/at-the-table" },
        { imageUrl: at("shelf"), alt: "A drawing of a shelf with a pot, a bowl, a mug and a jug", title: "", linkUrl: "/collections/all", size: "wide" } ] } },
      { type: "BookingTeamSection", settings: { design: "portraits", eyebrow: "", title: "Who you'll meet", showServices: false, align: "left" } },
      plainRow("To take home", "See everything", "/collections/all", { headingSize: 40, productSource: "all", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "1:1" }),
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 40, title: "Before you visit", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Do I need to have done this before?", answer: "No. We show you everything as we go, and most people are new." },
        { question: "What should I wear?", answer: "Anything comfortable that you don't mind getting a mark on." },
        { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to two days before." },
        { question: "Can we book for a group?", answer: "Yes, for six to eight people. Write to us with a date and we'll send a price." } ] } },
      { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", title: "Find us", address: "12 Mill Street", showMap: false, showCancelRule: false, note: "Come through the yard. Look for the blue door.", align: "left" } },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 560, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("shelf"), alt: "A drawing of a shelf with a pot, a bowl, a mug and a jug" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "A few people in an old school", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: at("teacher"), alt: "A drawing of a person in an apron holding a pot", title: "", linkUrl: "/book" }, { imageUrl: at("pair"), alt: "A drawing of two people in aprons, one holding a mug", title: "", linkUrl: "/book" },
        { imageUrl: at("teacher-3"), alt: "A drawing of a person in a green apron", title: "", linkUrl: "/book" }, { imageUrl: at("teacher-4"), alt: "A drawing of a person in a brown apron", title: "", linkUrl: "/book" } ] } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Send us a message", subtitle: "Write to us about a booking, a gift or a group. We answer the same day when we can.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "12 Mill Street. Weekdays 9 to 5, Thursday until 8, Saturday 10 to 4.", imageUrl: at("teacher"), imageAlt: "A drawing of a person in an apron holding a pot", fieldLook: "boxes" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("jug"), imageAlt: "A drawing of a jug with a blue stripe", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "January bookings are open",
    pages: {
      heroPage: [
        { type: "SplitOpeningSection", settings: { layout: "image-top", linkStyle: "buttons", buttonShape: "site", phonePhotoFirst: true, eyebrow: "", accentWord: "", titleSizePx: 68, titleSizePxMobile: 40, title: "Book a time that suits you", body: "Small groups, plenty of time, and everything you need is included.", ctaText: "Book a time", ctaUrl: "/book", captionText: "", imageUrl: at("opening"), imageAlt: "A drawing of a person in an apron among a jar, a mug and a pot" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", title: "What you can book", subtitle: "", buttonLabel: "See dates", maxServices: 4, showPrice: true, showDescription: true, showLength: true, showAll: true, align: "left" } },
        { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { title: "Everything you need is in the price", caption: "Book a time", tileColor: "#f5cf4f", tileTextColor: "#1c2523", linkUrl: "/book", size: "big" },
        { imageUrl: at("teacher-3"), alt: "A drawing of a person in an apron", title: "", linkUrl: "/book" },
        { imageUrl: at("teacher-4"), alt: "A drawing of a person in a brown apron", title: "", linkUrl: "/book" },
        { imageUrl: any("palmerston/clear/room"), alt: "A drawing of two armchairs with a small table and a lamp", title: "", linkUrl: "/book", size: "wide" } ] } },
        { type: "BookingTeamSection", settings: { design: "portraits", eyebrow: "", title: "Who you'll meet", showServices: false, align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", headingSize: 40, title: "Before you visit", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Do I need to have done this before?", answer: "No. We show you everything as we go, and most people are new." },
        { question: "What should I wear?", answer: "Anything comfortable that you don't mind getting a mark on." },
        { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to two days before." },
        { question: "Can we book for a group?", answer: "Yes, for six to eight people. Write to us with a date and we'll send a price." } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", title: "Find us", address: "12 Mill Street", showMap: false, showCancelRule: false, note: "Come through the yard. Look for the blue door.", align: "left" } },
      ],
      "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 560, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("shelf"), alt: "A drawing of a shelf with a pot, a bowl, a mug and a jug" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "A few people in an old school", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: at("teacher"), alt: "A drawing of a person in an apron holding a pot", title: "", linkUrl: "/book" }, { imageUrl: at("pair"), alt: "A drawing of two people in aprons, one holding a mug", title: "", linkUrl: "/book" },
        { imageUrl: at("teacher-3"), alt: "A drawing of a person in a green apron", title: "", linkUrl: "/book" }, { imageUrl: at("teacher-4"), alt: "A drawing of a person in a brown apron", title: "", linkUrl: "/book" } ] } },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "ticket", pageTitleUppercase: false, hideNewsletter: true, footerCardRadius: 0, footerBrandAlign: "start", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 56, pageTitleSizePxMobile: 38, catalogHeadingSize: 56, catalogHeadingSizeMobile: 38, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 1.9, wordmarkWeight: "700", pdpTitleSize: 44, footerGiantSize: 100, announcementBg: "#f5cf4f", announcementColor: "#1c2523", buttonRadius: 6, pdpChipRadius: 6,
    pageGridSide: 32, pageGridSpace: 104, footerNameFit: true, checkoutLook: "halves", checkoutSlipBg: "#f5cf4f" },
};
