// Wardrobe: a fashion label with small, dated collections (sample brand Maren Voss).
import type { Recipe } from "./starterMaker";
import { row } from "./recipeParts";
const at = (n: string) => `/starters/maren-voss/${n}.jpg`;
const COLOURS: Record<string, string> = { Black: "#17171a", Ivory: "#ece8de", Camel: "#b48a5c", Navy: "#232c44", Grey: "#8c8d90", Ecru: "#d9d0bd" };
const p = (title: string, file: string, category: string, price: number, colours: string[], sizes: string[], fit: string, description: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, details: { "Fit": fit },
  options: [{ name: "Colour", values: colours }, { name: "Size", values: sizes }], swatches: { Colour: Object.fromEntries(colours.map((c) => [c, COLOURS[c]])) }, ...more,
});
const SIZES = ["XS", "S", "M", "L", "XL"], TROUSERS = ["34", "36", "38", "40", "42", "44"], ONE = ["One size"];

export const MAREN_VOSS: Recipe = {
  id: "starter-wardrobe", name: "Wardrobe", brand: "Maren Voss",
  mood: "For a fashion label: a full-height photo to open with, black and white, and clothes shown large",
  bestFor: ["Clothing labels", "Small collections", "Shops with their own photography"],
  colours: { paper: "#ffffff", ink: "#101012", soft: "#f0f0ef", muted: "#5b5b5f", line: "#d8d8d8", accent: "#101012", onAccent: "#ffffff", footer: "#101012", onFooter: "#ffffff", footerMuted: "#b4b4b8" },
  fonts: { heading: "Bodoni Moda", headingWeight: 400, body: "Figtree" },
  frame: { header: ["rail", "minimal"], product: ["quiet", "open"], card: ["caption", "centred"], shop: [""], footer: ["wordmark", "centred", "line"], bag: ["left", "full", "right"] },
  shape: { corners: 0, photo: "3:4", columns: 4 },
  notice: "Free returns within 30 days", shopHeading: "The collection", shopIntro: "Twelve pieces for the season, cut to be worn together. We make each one once and don't repeat it.",
  products: [
    p("Long wool coat", "coat", "Coats", 690, ["Black", "Camel"], SIZES, "Relaxed", "A long, straight coat with room for a thick knit underneath. It falls below the knee and closes with three horn buttons.", "Double-faced wool, unlined"),
    p("Ribbed roll neck", "roll-neck", "Knitwear", 240, ["Ivory", "Black", "Grey"], SIZES, "Close", "A fine ribbed knit that sits close under a jacket. The neck stands up without itching.", "Extra-fine merino wool"),
    p("Wide pleated trousers", "trousers", "Trousers", 280, ["Black", "Navy"], TROUSERS, "Relaxed", "High at the waist and wide to the floor, with two deep pleats at the front. The hem is left long so you can set it yourself.", "Wool twill"),
    p("Poplin shirt", "shirt", "Shirts", 190, ["Ivory", "Navy"], SIZES, "Relaxed", "A crisp shirt cut a little large, with a long back. Wear it tucked in, or open over a roll neck.", "Organic cotton poplin"),
    p("Cropped wool jacket", "jacket", "Coats", 460, ["Navy", "Ecru"], SIZES, "Regular", "A short, square jacket that ends at the waist. Two hidden pockets keep the front clean.", "Boiled wool, cotton lining"),
    p("Cashmere crew neck", "crew-neck", "Knitwear", 360, ["Camel", "Grey", "Black"], SIZES, "Regular", "The jumper you'll reach for every morning. It's knitted in one piece, so there are no seams at the side.", "100% cashmere"),
    p("Silk column skirt", "skirt", "Trousers", 260, ["Black", "Ivory"], TROUSERS, "Close", "A narrow skirt cut on the bias so it moves when you walk. It has a soft waistband and no zip.", "Washed silk satin"),
    p("Band-collar shirt", "band-collar", "Shirts", 175, ["Ecru", "Black"], SIZES, "Regular", "A plain shirt with no collar to press. The buttons are hidden behind a placket.", "Washed linen and cotton"),
    p("Belted trench", "trench", "Coats", 580, ["Camel", "Black"], SIZES, "Relaxed", "A light coat for spring rain, with a wide belt and deep pockets. The back vent closes with a button.", "Water-resistant cotton"),
    p("Brushed wool scarf", "scarf", "Knitwear", 120, ["Grey", "Camel", "Ivory"], ONE, "Regular", "A wide, soft scarf long enough to wrap twice. It's brushed by hand after weaving.", "Lambswool"),
    p("Tapered wool trousers", "tapered", "Trousers", 250, ["Grey", "Black"], TROUSERS, "Close", "Slim through the leg and cropped at the ankle. They hold their crease all day.", "Wool with a little stretch"),
    p("Silk evening shirt", "silk-shirt", "Shirts", 310, ["Black", "Ivory"], SIZES, "Relaxed", "Heavy silk with a soft collar and long cuffs. It looks as good with denim as it does with a suit.", "Sandwashed silk", { soldOut: true }),
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { eyebrow: "Winter collection", title: "Cut once.", body: "Twelve pieces, made in small numbers and never repeated.", ctaText: "See the collection", ctaUrl: "/collections/all", secondaryCtaText: "", secondaryCtaUrl: "", linkStyle: "buttons", showScrollCue: false, shadeOpacity: 0.65, captionLeft: "", captionRight: "", imageUrl: at("opening"), imageUrl__focalX: 72, imageUrl__focalY: 100, imageAlt: "A woman in a long black coat leaning against a white wall" } },
      row("Coats", "Coats", 3, "3:4"),
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-left", eyebrow: "The look", title: "One coat, one knit, one good trouser.", body: "Every piece is cut to go with the others, so getting dressed takes a minute.", ctaText: "Shop knitwear", ctaUrl: "/collections/knitwear", imageUrl: at("look"), imageUrl__focalY: 12, imageAlt: "A woman in a white roll neck and dark trousers" } },
      row("Knitwear", "Knitwear", 3, "3:4"),
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "text-left", eyebrow: "The workroom", title: "Forty of each, then we stop.", body: "We cut in one workroom, a few days for each style. When a piece sells out, the pattern goes in the archive.", ctaText: "How we work", ctaUrl: "/page/about", imageUrl: at("workroom"), imageAlt: "Paper patterns and shears on a cutting table" } },
      { type: "CollectionListSection", settings: { design: "bar", title: "", columns: 4, align: "left", items: [
        { title: "Coats", linkUrl: "/collections/coats", imageUrl: at("trench") }, { title: "Knitwear", linkUrl: "/collections/knitwear", imageUrl: at("crew-neck") },
        { title: "Trousers", linkUrl: "/collections/trousers", imageUrl: at("trousers") }, { title: "Shirts", linkUrl: "/collections/shirts", imageUrl: at("shirt") } ] } },
      { type: "FAQSection", settings: { title: "Fit and returns", subtitle: "", showSearch: false, contactText: "Ask about a size", contactUrl: "/page/contact", items: [
        { question: "Which size should I take?", answer: "Each page says if a piece is close, regular or relaxed. Take your usual size, or send us your measurements and we'll suggest one." },
        { question: "Can I return something?", answer: "Yes, within 30 days, unworn and with its label. Sending it back is free." },
        { question: "Will a sold-out piece come back?", answer: "No. We make each style once. Write to us and we'll tell you what's closest in the next collection." },
        { question: "How do I look after wool?", answer: "Air it overnight instead of washing it. Once a season, wash it by hand in cool water and dry it flat." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-right", eyebrow: "The workroom", title: "Made where we can see it.", body: "The patterns are drawn, cut and sewn on one floor. You're welcome to visit by appointment.", imageUrl: at("workroom"), imageAlt: "Paper patterns and shears on a cutting table", ctaText: "Arrange a visit", ctaUrl: "/page/contact" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { hideNewsletter: true, showCollectionMeta: false, showCardSwatches: true, showQuickView: false, pdpTitleSize: 40, pdpPriceSize: 18, pdpDescSize: 16, pdpSwatchSize: 28, cardTitleSize: 16, cardPriceSize: 14, cardPriceWeight: "400", navLinkSize: 14, navLinkWeight: "400", contentWidthMode: "margins", contentSideMargin: 2, productImageLayout: "grid" },
};
