// Residence: furniture and things for the home, sold by the room (sample brand Halden Row).
import type { Recipe } from "./starterMaker";
import { row } from "./recipeParts";
const at = (n: string) => `/starters/halden-row/${n}.jpg`;
const COLOURS: Record<string, string> = { Oat: "#d8cfbf", Moss: "#66704f", Rust: "#a4512f", Charcoal: "#3a3b3d", Oak: "#c39a68", Walnut: "#6a4630", Black: "#1f2022", White: "#f1efe9" };
const p = (title: string, file: string, category: string, price: number, choice: string, colours: string[], ready: string, description: string, material: string, dimensions: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Ready": ready },
  options: [{ name: choice, values: colours }], swatches: { [choice]: Object.fromEntries(colours.map((c) => [c, COLOURS[c]])) }, ...more,
});
const WEEK = "Leaves within a week", MADE = "Made for you in 6 weeks";

export const HALDEN_ROW: Recipe = {
  id: "starter-residence", name: "Residence", brand: "Halden Row",
  mood: "For furniture and home: a whole room to open with, shopping by room and photos you can buy from",
  bestFor: ["Furniture and home", "Larger pieces", "Shops with a showroom"],
  colours: { paper: "#f5f6f3", ink: "#1d221c", soft: "#e4e8df", muted: "#535c50", line: "#cdd4c7", accent: "#44603a", onAccent: "#ffffff", footer: "#dfe5d8", onFooter: "#1d221c", footerMuted: "#4c5748" },
  fonts: { heading: "Gantari", headingWeight: 500, body: "Gantari" },
  frame: { header: ["split", "shelf", "centered"], product: ["quiet", "open"], card: ["caption", "", "framed"], shop: ["staggered", ""], footer: ["contact", "wordmark", "centred"], bag: ["right", "full"] },
  shape: { corners: 2, photo: "1:1", columns: 3 },
  notice: "Delivered to the room you want it in", shopHeading: "Everything for the house", shopIntro: "Sofas, tables, lights and the smaller things that finish a room. All of it is on show in our two showrooms.",
  products: [
    p("Low three-seat sofa", "sofa", "Seating", 2480, "Fabric", ["Oat", "Moss", "Rust"], MADE, "Deep enough to lie on and low enough to see over. The covers zip off and go to the cleaner.", "Solid ash frame, wool blend covers, feather-wrapped foam", "228 x 98 x 72 cm"),
    p("Round dining table", "dining-table", "Tables", 1650, "Wood", ["Oak", "Walnut"], MADE, "Seats four every day and six when it has to. One wide pedestal means no legs in the way.", "Solid wood top, hardwax oil finish", "130 cm across, 74 cm high"),
    p("Paper floor lamp", "floor-lamp", "Lighting", 320, "Base", ["Oak", "Black"], WEEK, "A tall paper shade that glows like a lantern. It comes folded flat and takes five minutes to put together.", "Handmade paper, solid wood base", "38 cm across, 142 cm high"),
    p("Wool throw", "throw", "Textiles", 145, "Colour", ["Oat", "Rust", "Moss"], WEEK, "A heavy, soft throw for the end of the sofa. It's woven from undyed and naturally dyed wool.", "100% lambswool", "140 x 190 cm"),
    p("Curved lounge chair", "lounge-chair", "Seating", 1180, "Fabric", ["Moss", "Oat"], MADE, "A chair that wraps around you, for the corner with the good light. It turns on its base.", "Ash frame, wool blend cover", "78 x 80 x 74 cm"),
    p("Stone side table", "side-table", "Tables", 420, "Colour", ["White", "Charcoal"], WEEK, "A solid little table that never tips. No two pieces of stone are marked the same.", "Honed limestone", "36 cm across, 45 cm high"),
    p("Linen cushion", "cushion", "Textiles", 68, "Colour", ["Rust", "Oat", "Moss"], WEEK, "Washed linen with a feather inside. The cover comes off for washing.", "Washed linen, duck feather", "50 x 50 cm"),
    p("Dome pendant light", "pendant", "Lighting", 265, "Colour", ["Black", "White", "Moss"], WEEK, "A wide metal shade that throws light down on the table and not in your eyes.", "Spun steel, powder-coated", "45 cm across, 26 cm high"),
    p("Oak dining chair", "dining-chair", "Seating", 380, "Wood", ["Oak", "Black"], WEEK, "A light chair with a curved back that you can sit in all evening. Four of them stack.", "Solid oak, woven paper cord seat", "52 x 50 x 78 cm"),
    p("Bedside lamp", "bedside-lamp", "Lighting", 175, "Colour", ["White", "Rust"], WEEK, "A small ceramic lamp with a dimmer on the cord, where you can find it in the dark.", "Glazed stoneware, linen shade", "24 cm across, 36 cm high"),
    p("Long bench", "bench", "Tables", 590, "Wood", ["Oak", "Walnut"], MADE, "A bench for the hall, the table or the end of the bed. The joints are cut, not screwed.", "Solid wood, hardwax oil finish", "140 x 35 x 45 cm"),
    p("Flatweave rug", "rug", "Textiles", 740, "Colour", ["Oat", "Charcoal"], WEEK, "A flat, hard-wearing rug that chairs slide over. Turn it once a year and it wears evenly.", "Wool on a cotton warp", "170 x 240 cm", { soldOut: true }),
  ],
  pages: {
    heroPage: [
      { type: "ImageBannerSection", settings: { wordsOnCard: true, height: "large", contentPosition: "bottom-left", textAlign: "left", overlayOpacity: 0, eyebrow: "The living room", title: "Made to be lived in.", body: "Sofas, tables and lights made to be used every evening, for a very long time.", ctaText: "Shop seating", ctaUrl: "/collections/seating", secondaryCtaText: "See everything", secondaryCtaUrl: "/collections/all", imageUrl: at("opening"), imageAlt: "A living room with a low oat sofa, a paper floor lamp and a round stone table" } },
      { type: "CollectionListSection", settings: { design: "cards", title: "Start with what you need", columns: 4, align: "left", countLabel: "{count} piece|{count} pieces", items: [
        { title: "Seating", linkUrl: "/collections/seating", imageUrl: at("lounge-chair") }, { title: "Tables", linkUrl: "/collections/tables", imageUrl: at("dining-table") },
        { title: "Lighting", linkUrl: "/collections/lighting", imageUrl: at("pendant") }, { title: "Textiles", linkUrl: "/collections/textiles", imageUrl: at("throw") } ] } },
      { type: "ShoppablePhotoSection", settings: { title: "The dining room", body: "Tap a dot to see the piece and its price.", layout: "words-above", aspect: "landscape", imageUrl: at("dining-room"), imageAlt: "A round oak table with four chairs under a black dome light", items: [{ productSlug: "round-dining-table", x: 50, y: 64 }, { productSlug: "oak-dining-chair", x: 27, y: 57 }, { productSlug: "dome-pendant-light", x: 50, y: 13 }] } },
      row("Chairs and sofas", "Seating", 3, "1:1"),
      { type: "ImageWithTextSection", settings: { design: "panel", layout: "text-left", eyebrow: "Free samples", title: "See the fabric at home first.", body: "Choose up to five fabrics or woods and we'll post them to you. Look at them in the morning and again at night before you decide.", ctaText: "Ask for samples", ctaUrl: "/page/contact", imageUrl: at("samples"), imageAlt: "Fabric and wood samples laid out on a table" } },
      row("Lights for every corner", "Lighting", 3, "1:1"),
      { type: "MulticolumnSection", settings: { title: "", cardStyle: "ruled", numbered: false, columns: 3, align: "left", items: [
        { title: "Carried in", body: "Two people bring it to the room you want and take the packaging away." },
        { title: "60 nights to decide", body: "Live with it. If it isn't right, we'll come and collect it." },
        { title: "Ten-year frames", body: "If a frame or a joint gives way in ten years, we mend or replace it." } ] } },
      { type: "FAQSection", settings: { title: "Before you order", subtitle: "Sizes, stairs and waiting times.", showSearch: false, imageUrl: at("showroom"), imageAlt: "A bright showroom with furniture in small groups", contactText: "Talk to the showroom", contactUrl: "/page/contact", items: [
        { question: "Will it fit through my door?", answer: "Every page lists the full size. Measure your narrowest door and any turn on the stairs, and send us the numbers if you're unsure. We'll tell you honestly." },
        { question: "How long will I wait?", answer: "Pieces in stock leave within a week. Sofas, tables and anything made for you takes about six weeks, and the page says which it is." },
        { question: "How does delivery work?", answer: "We call to agree a day, then two people carry it in, put it together and take the packaging away." },
        { question: "Can I see it first?", answer: "Yes. Everything we sell is on show in our Toronto and Montréal showrooms, and you don't need an appointment." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ImageWithTextSection", settings: { design: "panel", layout: "image-left", eyebrow: "The showrooms", title: "Come and sit on it.", body: "Two showrooms, open every day. Bring your measurements and stay as long as you like.", imageUrl: at("showroom"), imageAlt: "A bright showroom with furniture in small groups", ctaText: "Find a showroom", ctaUrl: "/page/contact" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { buttonRadius: 999, hideNewsletter: true, showCollectionMeta: false, showCardSwatches: true, showQuickView: false, pdpTitleSize: 42, pdpPriceSize: 24, pdpDescSize: 16, pdpSwatchSize: 34, cardTitleSize: 20, cardPriceSize: 15, cardPriceWeight: "500", navLinkSize: 15, navLinkWeight: "500", contentWidthMode: "margins", contentSideMargin: 3, productImageLayout: "grid" },
};
