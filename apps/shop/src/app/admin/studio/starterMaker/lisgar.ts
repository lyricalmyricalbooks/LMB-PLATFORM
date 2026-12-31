// Residence: sofas, chairs and tables (sample brand Lisgar). Rebuilt on 23 December 2026 with one photographer's pictures of a
// real furnished house. White, navy words and the pink of the living room wall. It opens with that room, and every piece in it
// has a dot.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/lisgar/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, room: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Room": room }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const LIVING = "Living room", DINING = "Dining room", BEDROOM = "Bedroom", STUDY = "Study";

export const LISGAR: Recipe = {
  id: "starter-residence", name: "Residence", brand: "Lisgar",
  mood: "For furniture and home: a whole room to open with where every piece can be bought, then sofas shown large",
  bestFor: ["Furniture and home", "Larger pieces", "Shops with a showroom"],
  colours: { paper: "#ffffff", ink: "#1b2436", soft: "#f2f3f5", muted: "#586173", line: "#d6dae1", accent: "#27497a", onAccent: "#ffffff", footer: "#1b2436", onFooter: "#ffffff", footerMuted: "#b9c3d4" },
  fonts: { heading: "DM Sans", headingWeight: 600, body: "DM Sans" },
  frame: { header: ["open"], product: ["hero"], card: ["line"], shop: [""], footer: ["sides"], bag: ["right"] },
  shape: { corners: 4, photo: "4:3", columns: 3 },
  notice: "Delivery to any room, $90", shopHeading: "All furniture", shopIntro: "",
  products: [
    p("Hollis sofa, green velvet", "green-sofa", "Sofas", 2890, LIVING, "Three seats and a back low enough to sit under a window. The velvet is cotton, so it creases a little and that's normal.", "Cotton velvet, beech frame", "228 x 95 x 78 cm"),
    p("Harbord sofa, blue linen", "blue-sofa", "Sofas", 2640, LIVING, "Deep enough to lie on with someone else. All the covers come off and go in the wash at 30 degrees.", "Linen and cotton, pine frame", "236 x 104 x 80 cm", ["Size", ["Two seats", "Three seats"]]),
    p("Corner sofa, grey wool", "corner-sofa", "Sofas", 4350, LIVING, "Five separate pieces, so it goes round either corner and up a narrow staircase.", "Wool blend, plywood frame", "310 x 250 x 70 cm"),
    p("Perth sofa, pale grey", "grey-sofa", "Sofas", 2190, BEDROOM, "Slim arms and thin legs, for a room that can't take a big sofa. The seat is firm.", "Polyester weave, ash legs", "204 x 86 x 76 cm", ["Size", ["Two seats", "Three seats"]]),
    p("Velvet armchair, coral", "coral-chair", "Chairs", 890, LIVING, "It looks small and seats a tall person well. We've sold more of this colour than all the others together.", "Cotton velvet, ash legs", "72 x 74 x 76 cm"),
    p("Oak armchair, oatmeal", "oak-chair", "Chairs", 1340, LIVING, "The cushions rest on straps, so there's nothing to sag. Replacement straps cost $20.", "Solid oak, linen blend", "80 x 88 x 82 cm"),
    p("Wing chair, rust", "tub-chair", "Chairs", 1120, STUDY, "The sides keep a draught off your neck. It turns, so you can face the room or the window.", "Wool blend, steel base", "78 x 80 x 98 cm"),
    p("Low armchair, slate", "winged-chair", "Chairs", 980, BEDROOM, "Wide and low, with a loose back cushion. It's the one people fall asleep in at the shop.", "Wool blend, steel legs", "92 x 84 x 74 cm"),
    p("Leather dining chair, tan", "tan-chair", "Chairs", 420, DINING, "The leather gets darker where your hands go. Wipe it with a damp cloth and leave it at that.", "Cow leather, oak legs", "47 x 54 x 80 cm"),
    p("Dining chair, navy", "navy-chair", "Chairs", 290, DINING, "Padded, but only just, so four of them still fit round a small table.", "Wool blend, ash legs", "46 x 52 x 80 cm"),
    p("Round marble table", "marble-table", "Tables", 1980, DINING, "Seats four, or five who like each other. Marble stains, so wipe up wine and lemon quickly.", "Carrara marble, oak base", "110 cm wide, 74 cm tall", ["Width", ["110 cm", "130 cm"]]),
    p("Marble coffee table", "coffee-table", "Tables", 860, LIVING, "The top lifts off for moving. It weighs 34 kg, so ask someone to help.", "Marble, painted steel", "90 cm wide, 36 cm tall"),
    p("Tray table, dark green", "tray-table", "Tables", 240, LIVING, "The top is a tray, so you can carry the cups out on it.", "Powder-coated steel", "50 cm wide, 48 cm tall"),
    p("Trestle desk", "desk", "Tables", 640, STUDY, "Folds flat against a wall. Big enough for a computer and a plant, not much else.", "Solid acacia", "110 x 45 x 75 cm"),
    p("Cane sideboard", "sideboard", "Storage", 1460, DINING, "Two sliding doors with woven cane, and a hole at the back for cables.", "Walnut, natural cane", "150 x 42 x 70 cm", undefined, { soldOut: true }),
    p("Open shelves, oak and steel", "shelves", "Storage", 1190, STUDY, "Five shelves that each hold 30 kg. It comes with a strap to fix it to the wall. Please use it.", "Oak, painted steel", "180 x 36 x 190 cm"),
    p("Bedside table", "bedside", "Storage", 310, BEDROOM, "One drawer, deep enough for a paperback standing up.", "Oak, painted steel", "45 x 38 x 55 cm"),
    p("Clay pendant lamp", "pendant", "Lamps", 180, DINING, "Hang two or three at different heights over a table. An electrician will need half an hour.", "Fired clay", "20 cm wide, 2 m cord"),
    p("Oak floor lamp", "floor-lamp", "Lamps", 460, LIVING, "The arm swings over the sofa, so you can read without the big light on.", "Oak, cotton shade", "165 cm tall"),
  ],
  pages: {
    heroPage: [
      { type: "ShoppablePhotoSection", settings: { containerWidth: "full", title: "Sofas, chairs and tables from our workshop", body: "Pick a dot to see the price.", layout: "words-above", aspect: "wide", imageUrl: at("room"), imageAlt: "A drawing of a blue sofa against a pink wall, with two framed pictures above it, a marble coffee table in front and an oak floor lamp beside it", items: [{ productSlug: "harbord-sofa-blue-linen", x: 40, y: 62 }, { productSlug: "marble-coffee-table", x: 50, y: 88 }, { productSlug: "oak-floor-lamp", x: 80, y: 22 }] } },
      plainRow("Sofas", "All sofas", "/collections/sofas", { headingSize: 32, productSource: "category", productCategory: "Sofas", productLimit: 4, columnsDesktop: 2, columnsMobile: 1, imageAspectRatio: "4:3" }),
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: at("cushion"), alt: "A drawing of a striped linen cushion", title: "", linkUrl: "/page/contact", size: "wide" },
        { title: "We'll post you fabric before you decide", caption: "Ask for samples, they're free", linkUrl: "/page/contact", size: "wide" } ] } },
      plainRow("Chairs", "All chairs", "/collections/chairs", { headingSize: 32, productSource: "category", productCategory: "Chairs", productLimit: 6, productLimitMobile: 6, columnsDesktop: 3, imageAspectRatio: "4:3" }),
      { type: "CollectionListSection", settings: { design: "wide", title: "See it in a room", headingSize: 32, columns: 4, photoShape: "4:5", align: "left", items: [
        { title: "Living room", linkUrl: "/collections/sofas", imageUrl: at("living") }, { title: "Dining room", linkUrl: "/collections/tables", imageUrl: at("dining") }, { title: "Bedroom", linkUrl: "/collections/storage", imageUrl: at("bedroom") }, { title: "Study", linkUrl: "/collections/tables", imageUrl: at("study") } ] } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 32, title: "Before it arrives", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Will it fit through my door?", answer: "Send us the width of the door and any tight corner. We check it against the box before we take your money." },
        { question: "How long does a sofa take?", answer: "Six to eight weeks, because we make it after you order. Chairs, tables and lamps leave within a week." },
        { question: "Do you take the old one away?", answer: "Yes, for $60. It goes to a local charity if it's clean, and to the recycling yard if it isn't." },
        { question: "Can I send it back?", answer: "You have 30 days. We come and get it for $90, and refund the rest." } ] } },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 680, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("strip"), alt: "A drawing of a grey corner sofa, a lamp and a tray table in a blue room" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Eleven people and a lot of beech", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Tell us about the room", subtitle: "Send a photo and the width of your front door. We'll tell you what fits, even when the answer is nothing.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "Showroom: 12 Mill Street, Tuesday to Saturday, 10 to 6. Please sit on everything.", imageUrl: at("living"), imageAlt: "A drawing of a coral chair, a lamp and a picture in a living room" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("bedroom"), imageAlt: "A drawing of a chair and a bedside table in a green room", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, cartDrawerDesign: "total", pageTitleUppercase: false, blockColor: "#f3c9b8", linkColorHover: "#1b2436", hideNewsletter: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 17, cardTitleWeight: "500", cardPriceSize: 16, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, pdpTitleSize: 40, pdpPriceSize: 22, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 60, pageTitleSizePxMobile: 36, catalogHeadingSize: 60, catalogHeadingSizeMobile: 36, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.1, wordmarkWeight: "700", announcementBg: "#f3c9b8", announcementColor: "#1b2436", buttonRadius: 4,
    pageGridSide: 40, pageGridGap: 20, pageGridSpace: 112, checkoutLook: "halves", checkoutSlipBg: "#f3c9b8", utilityPagesDesign: "open" },
};
