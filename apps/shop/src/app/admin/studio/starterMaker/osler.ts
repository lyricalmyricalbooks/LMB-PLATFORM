// Gallery: landscape photographs, printed and framed (sample brand Osler). Rebuilt on 23 December 2026: one photographer's own
// photographs of Iceland, laid into real empty frames on real walls. White, black words, and no colour except the pictures.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/osler/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, wide: boolean, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material: "Pigment ink on 310 g cotton paper", dimensions: wide ? "40 x 30 cm, 70 x 50 cm or 100 x 70 cm" : "30 x 40 cm, 50 x 70 cm or 70 x 100 cm", details: { "Shape": wide ? "Wide" : "Tall" },
  options: [{ name: "Size", values: ["Small", "Medium", "Large"] }, { name: "Frame", values: ["No frame", "Oak", "Black"] }], ...more,
});

export const OSLER: Recipe = {
  id: "starter-gallery", name: "Gallery", brand: "Osler",
  mood: "For art and prints: one photograph across the whole screen, framed pieces on a plain wall, and the sizes shown in real rooms",
  bestFor: ["Photographers and artists", "Prints and framed work", "Galleries"],
  colours: { paper: "#ffffff", ink: "#151515", soft: "#f0eeeb", muted: "#5c5a57", line: "#dad7d2", accent: "#151515", onAccent: "#ffffff", footer: "#f0eeeb", onFooter: "#151515", footerMuted: "#5c5a57" },
  fonts: { heading: "EB Garamond", headingWeight: 400, body: "Work Sans" },
  frame: { header: ["split"], product: ["quiet"], card: ["centred"], shop: [""], footer: ["line"], bag: ["full"] },
  shape: { corners: 0, photo: "1:1", columns: 3 },
  notice: "Printed by us, usually within five days", shopHeading: "All prints", shopIntro: "",
  products: [
    p("Kirkjufell in August", "kirkjufell", "Mountains", 60, true, "Ten in the evening, with the sun still up. The shutter was open for four seconds, which is what the water is doing."),
    p("Black church", "church", "Places", 60, false, "It has been painted with tar so many times that the boards have gone round at the edges."),
    p("Ice, from above", "ice", "Water", 60, false, "A glacier in the south. The black lines are ash from old eruptions."),
    p("Puffin, resting", "puffin", "Wildlife", 60, true, "Taken from a small boat with the engine off. It looked at us for about a minute."),
    p("The road north", "road", "Places", 60, false, "We waited for a car and none came. We like it better empty."),
    p("Waterfall after rain", "skogafoss", "Water", 60, false, "The spray reaches the car park. Every photo from closer up is just white."),
    p("Two peaks, early", "two-peaks", "Mountains", 60, true, "Five in the morning. If you look along the bottom there are three horses."),
    p("Basalt canyon", "canyon", "Water", 60, false, "The river was brown until they built a dam upstream. Now it's this colour from June to August."),
    p("Two seals", "seals", "Wildlife", 60, false, "Low tide on the west coast. The pale one snored."),
    p("Lava field", "lava", "Mountains", 60, false, "Nothing here is taller than your knee for eleven kilometres, apart from the mountain."),
    p("Gulls following a boat", "gulls", "Wildlife", 60, true, "There are 84 birds in it. Someone who bought one counted."),
    p("Gorge", "gorge", "Mountains", 60, false, "Forty minutes' walk from the road, then a rope. Prints dark, so hang it somewhere bright."),
    p("Meltwater", "meltwater", "Water", 60, true, "A piece of ice the size of a dinner table, washed up on a black beach."),
    p("Harbour in the north", "ship", "Places", 60, false, "An oak boat from the 1950s that now takes people to see whales."),
    p("Humpback", "whale", "Wildlife", 60, true, "The third one that morning. The other two are photos of splashes.", { soldOut: true }),
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "pair", eyebrow: "", title: "Photographs of Iceland, printed to order", body: "", ctaText: "See all 15 prints", ctaUrl: "/collections/all", secondaryCtaText: "Help with sizes", secondaryCtaUrl: "/page/contact", captionLeft: "", captionRight: "", imageUrl: at("opening"), imageAlt: "Three framed drawings of Iceland: a black church, a green mountain above a waterfall, and an empty road" } },
      plainRow("Most often bought", "All prints", "/collections/all", { headingSize: 32, productSource: "all", productLimit: 6, productLimitMobile: 6, columnsDesktop: 3, imageAspectRatio: "1:1" }),
      { type: "MulticolumnSection", settings: { title: "Which size?", cardStyle: "plain", photoShape: "4:5", columns: 3, align: "left", mobileColumns: 1, headingSize: 32, items: [
        { imageUrl: at("room-small"), imageAlt: "A drawing of a small framed print on a wall beside a chair", title: "Small, from $60", body: "30 by 40 cm. For a narrow wall, a shelf or a row of three." },
        { imageUrl: at("room-chair"), imageAlt: "A drawing of a framed print above a leather armchair", title: "Medium, from $120", body: "50 by 70 cm. Fits above a chair or a desk. Most people buy this one." },
        { imageUrl: at("room-desk"), imageAlt: "A drawing of a large framed print of a black church beside a wooden stool", title: "Large, from $210", body: "70 by 100 cm. Needs a wall to itself, and two people to hang it." } ] } },
      { type: "CollectionListSection", settings: { design: "wide", title: "By subject", headingSize: 32, columns: 4, photoShape: "4:5", align: "left", items: [
        { title: "Mountains", linkUrl: "/collections/mountains", imageUrl: at("lava-2") }, { title: "Water", linkUrl: "/collections/water", imageUrl: at("canyon-2") }, { title: "Wildlife", linkUrl: "/collections/wildlife", imageUrl: at("seals-2") }, { title: "Places", linkUrl: "/collections/places", imageUrl: at("ship-2") } ] } },
      plainRow("Birds, seals and one whale", "All wildlife", "/collections/wildlife", { headingSize: 32, productSource: "category", productCategory: "Wildlife", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "1:1" }),
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-left", eyebrow: "", title: "How they're made", body: "Each print is made when you order it, on cotton paper that won't yellow. We frame it by hand in oak or black ash, with a white border and glass that doesn't reflect the window.", fact1Title: "Five days", fact1Text: "To print and frame", fact2Title: "Flat, in a crate", fact2Text: "How framed prints travel", fact3Title: "30 days", fact3Text: "To send it back", ctaText: "About Osler", ctaUrl: "/page/about", imageUrl: at("held"), imageAlt: "Someone holding a framed print of a road winding over a brown hill" } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 32, title: "Paper, frames and delivery", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Are the prints numbered?", answer: "No. We print as many as people want, and sign the back in pencil." },
        { question: "Can I use my own frame?", answer: "Yes. Choose no frame. The sizes are standard, so a frame from any shop will fit." },
        { question: "Will it fade?", answer: "Not in your lifetime, unless it hangs in full sun all day." },
        { question: "What if the glass breaks on the way?", answer: "Send us a photo and we'll make you another. It has happened twice." } ] } },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 640, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("room-window"), alt: "A drawing of framed prints in a room with an arched window" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Five trips, mostly waiting for the rain to stop", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Ask about a print", subtitle: "Not sure about a size? Send a photo of the wall with something in it we can measure against. We'll send it back with the print drawn on.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "See them on the wall: 12 Mill Street, Thursday and Friday, 11 to 5.", imageUrl: at("room-chair"), imageAlt: "A drawing of a framed print above a leather armchair", photoInside: true } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("canyon-2"), imageAlt: "A drawing of a framed print on a wall above a bench", bodyRows: "lines", rowHeads: "plain", photoInside: true } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, pageTitleUppercase: false, hideNewsletter: false, footerSignup: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleFont: "Work Sans", cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "400", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "400", navLinkOpacity: 1, pdpTitleSize: 44, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 60, pageTitleSizePxMobile: 38, catalogHeadingSize: 60, catalogHeadingSizeMobile: 38, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.2, wordmarkWeight: "400", announcementBg: "#151515", announcementColor: "#ffffff",
    pageGridSide: 48, pageGridGap: 32, pageGridRow: 64, pageGridSpace: 128, cartDrawerDesign: "halves", checkoutLook: "halves", checkoutSlipBg: "#f0eeeb", bandColor1: "#f0eeeb", bandColor2: "#f0eeeb", bandColor3: "#f0eeeb", bandColor4: "#f0eeeb", utilityPagesDesign: "open", headerActionsAsWords: true },
};
