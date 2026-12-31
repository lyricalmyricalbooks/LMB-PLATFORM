// Catalogue: small things of any kind, listed on colour (sample brand Brunton). Rebuilt on 23 December 2026 with one real shoot on orange
// and navy paper. The headline sits straight on the photo, then a wall of products on their own colours, and a shop page in rows.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/brunton/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, use: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Good for": use }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const DESK = "Your desk", BAG = "A bag or pocket", DRAWING = "Drawing and lettering";

export const BRUNTON: Recipe = {
  id: "juniper-catalogue", name: "Catalogue", brand: "Brunton",
  mood: "A headline straight on bright orange, then a wall of pictures on colour and a shop page in rows",
  bestFor: ["A wall of colour", "Prices in view", "A list to read through"],
  colours: { paper: "#ffffff", ink: "#12203c", soft: "#f1f3f7", muted: "#525d74", line: "#d3d9e4", accent: "#1d4c96", onAccent: "#ffffff", footer: "#12203c", onFooter: "#ffffff", footerMuted: "#b4c0d8" },
  fonts: { heading: "IBM Plex Sans", headingWeight: 700, body: "IBM Plex Sans" },
  frame: { header: ["tabs"], product: ["split"], card: ["quiet"], shop: ["list"], footer: ["boxes"], bag: ["page"] },
  shape: { corners: 0, photo: "1:1", columns: 4 },
  notice: "Order before 2 and it's posted today", shopHeading: "Everything, in one list", shopIntro: "",
  products: [
    p("Large notebook, blue", "blue", "Notebooks", 24, DESK, "192 pages, sewn so it lies flat. The loop on the side takes a normal pen, not a fat one.", "Cloth cover, 90 g paper", "19 x 25 cm", ["Pages", ["Lined", "Dots", "Plain"]]),
    p("Pocket notebook", "pocket-black", "Notebooks", 9, BAG, "Thin enough to forget it's there. The corners are round so they don't fold over.", "Card cover, 80 g paper", "9 x 14 cm", ["Colour", ["Black", "Kraft"]], { morePhotos: [at("pocket-kraft")], choicePhotos: { Black: [at("pocket-black")], Kraft: [at("pocket-kraft")] }, swatches: { Colour: { Black: "#1a1a1a", Kraft: "#dcc094" } } }),
    p("Sketchbook, green", "green", "Notebooks", 19, DRAWING, "Thick paper that takes ink on both sides. It will take a light wash if you're quick.", "Suede paper cover, 140 g paper", "15 x 21 cm"),
    p("Address book, orange", "red", "Notebooks", 22, DESK, "For people whose phone has died before. Letters down the side and room to cross things out.", "Leather cover, 100 g paper", "12 x 18 cm"),
    p("Felt pen, 0.5 mm", "pen", "Pens and pencils", 4, BAG, "Dries before your hand gets there. Black only. We tried blue and nobody bought it.", "Recycled plastic", "14 cm long"),
    p("Pencils, pack of 6", "pencils", "Pens and pencils", 8, DESK, "HB, dark grey, with a white rubber on the end that actually rubs out.", "Cedar", "19 cm long"),
    p("Dip pen", "nibs-2", "Pens and pencils", 16, DRAWING, "One holder and one nib. Slow, scratchy and very satisfying.", "Lacquered beech, steel", "17 cm long", undefined, { morePhotos: [at("ink-2")] }),
    p("Pen nibs, pack of 5", "nibs", "Pens and pencils", 12, DRAWING, "Five shapes, from a hair to a wide edge. Lick a new one first. Really.", "Steel", "3.5 cm long", undefined, { morePhotos: [at("nibs-2")] }),
    p("Black ink, 30 ml", "ink", "Pens and pencils", 11, DRAWING, "Waterproof once it's dry, on paper and on shirts.", "Water, carbon, gum", "30 ml"),
    p("Clipboard", "clipboard", "Paper", 17, DESK, "Stiff enough to write on standing up. Comes with one pad.", "Birch board, steel clip", "15 x 22 cm"),
    p("Lined pads, pack of 3", "pad", "Paper", 9, DESK, "Fits our clipboard. Fifty sheets each, and they tear off cleanly.", "Recycled paper", "13 x 20 cm"),
    p("Paper clips, box of 50", "clips", "Desk things", 6, DESK, "White, 5 cm long, and they don't leave a mark.", "Coated steel", "5 cm long"),
    p("Wooden ruler", "ruler", "Desk things", 7, DESK, "Centimetres on one side and millimetres where you need them. The zero is at the very edge.", "Bamboo", "20 cm long"),
    p("Stapler, white", "stapler", "Desk things", 26, DESK, "Goes through 20 sheets. One box of staples is in the drawer underneath.", "Steel, plastic", "15 cm long"),
    p("Magnifying glass", "magnifier", "Desk things", 18, DESK, "Three times bigger, for maps, stamps and the back of medicine boxes.", "Glass, plastic handle", "9 cm wide"),
    p("Plain rubber", "eraser", "Desk things", 3, BAG, "Soft and white. Leaves crumbs, not smudges.", "PVC-free rubber", "6 cm long"),
    p("Desk tray, six parts", "tray", "Desk things", 34, DESK, "For the small things that end up in a mug. Fits most drawers.", "Bamboo", "30 x 22 x 5 cm", undefined, { soldOut: true }),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["juniper-catalogue", "Large notebook, blue", "Desk"], ["juniper-catalogue", "Felt pen, 0.5 mm", "Desk"], ["juniper-catalogue", "Paper clips, box of 50", "Desk"], ["juniper-catalogue", "Wooden ruler", "Desk"], ["juniper-catalogue", "Desk tray, six parts", "Desk"],
    ["starter-workshop", "Terracotta mug", "Home"], ["starter-toolroom", "Enamel jug, green", "Home"], ["starter-homeware", "Round board", "Home"], ["starter-residence", "Clay pendant lamp", "Home"],
    ["juniper-catalogue", "Pocket notebook", "Carry"], ["aurel-editorial", "Mini bag, orange", "Carry"], ["starter-expedition", "Day pack, 25 litres", "Carry"], ["starter-warehouse", "Steel bottle, 750 ml", "Carry"], ["starter-expedition", "Steel flask, 1 litre", "Carry"],
    ["juniper-catalogue", "Magnifying glass", "Gifts"], ["starter-photobooks", "Swan", "Gifts"], ["starter-riso", "Six postcards", "Gifts"], ["starter-riso", "Orange", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: {"layout": "clear", "bgColor": "#ffaf45", "textColor": "#12203c", "eyebrow": "", "title": "Small things,\nwell chosen", "body": "For the desk, the bag, the kitchen and for giving.", "linkStyle": "buttons", "ctaText": "See the whole list", "ctaUrl": "/collections/all", "secondaryCtaText": "Just the gifts", "secondaryCtaUrl": "/collections/gifts", "captionLeft": "", "captionRight": "", "showScrollCue": false, "phoneImageUrl": "/starters/brunton/clear/opening-phone.webp", "imageUrl": "/starters/brunton/clear/opening.webp", "imageAlt": "A drawing of a blue notebook, a pocket notebook, a red pen, paper clips and a rubber"} },
      { type: "ImageCollageSection", settings: {"layout": "tiles", "gap": 0, "showCaptions": false, "title": "", "items": [{"imageUrl": "/starters/brunton/clear/clips.webp", "alt": "A drawing of three white paper clips", "title": "Paper clips, $6", "linkUrl": "/books/paper-clips-box-of-50"}, {"imageUrl": "/starters/wabash/clear/red-mug.webp", "alt": "A drawing of a terracotta mug", "title": "Terracotta mug, $34", "linkUrl": "/books/terracotta-mug"}, {"imageUrl": "/starters/brunton/clear/pocket-kraft.webp", "alt": "A drawing of a kraft paper pocket notebook", "title": "Pocket notebook, $9", "linkUrl": "/books/pocket-notebook"}, {"imageUrl": "/starters/tobin/clear/mini-bag.webp", "alt": "A drawing of a small orange bag", "title": "Mini bag, $148", "linkUrl": "/books/mini-bag-orange"}, {"imageUrl": "/starters/brunton/clear/magnifier.webp", "alt": "A drawing of a black magnifying glass", "title": "Magnifying glass, $18", "linkUrl": "/books/magnifying-glass"}, {"title": "Something to give", "caption": "See the gifts", "linkUrl": "/collections/gifts", "tileColor": "#1d4c96", "tileTextColor": "#ffffff"}, {"imageUrl": "/starters/pellerin/flask.jpg", "alt": "A drawing of a steel flask", "title": "Steel flask, $48", "linkUrl": "/books/steel-flask-1-litre"}, {"imageUrl": "/starters/brunton/clear/ruler.webp", "alt": "A drawing of a ruler", "title": "Wooden ruler, $7", "linkUrl": "/books/wooden-ruler"}], "joinAbove": true} },
      plainRow("For the desk", "All for the desk", "/collections/desk", {"productSource": "category", "productCategory": "Desk", "productLimit": 4, "columnsDesktop": 4, "imageAspectRatio": "1:1", "headingSize": 34}),
      plainRow("To carry", "All to carry", "/collections/carry", {"productSource": "category", "productCategory": "Carry", "productLimit": 5, "columnsDesktop": 5, "imageAspectRatio": "1:1", "headingSize": 34, "productLimitMobile": 4}),
      { type: "ImageWithTextSection", settings: {"design": "wide", "layout": "image-left", "eyebrow": "", "title": "Buying for a group?", "body": "10% off from twenty of anything, and we'll put it all on one invoice.", "ctaText": "Ask for a price", "ctaUrl": "/page/contact", "imageUrl": "/starters/brunton/clear/navy.webp", "imageAlt": "A drawing of four notebooks, pencils, paper clips and a rubber", "linkStyle": "button"} },
      { type: "FAQSection", settings: {"layout": "ruled", "title": "Before you order", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "How much is delivery?", "answer": "$4 for something small and $11 for everything else. Over $60 it's free."}, {"question": "Can I collect?", "answer": "Yes. Order online and pick it up from the shop the same day."}, {"question": "Can you get more of something?", "answer": "Ask us. We can usually tell you how long it takes."}, {"question": "Do you wrap things?", "answer": "Brown paper and string, for $2 a parcel."}], "headingSize": 34} },
    ],
    "page:about": [
      { type: "PageContentSection", settings: {"design": "half", "titleOverride": "A short list, chosen slowly", "showTitle": true, "showBody": true, "imageUrl": "/starters/brunton/clear/navy.webp", "imageAlt": "A drawing of four notebooks, pencils, paper clips and a rubber"} },
    ],
    "page:contact": [
      { type: "PageContentSection", settings: {"design": "story", "titleOverride": "Contact", "showTitle": true, "showBody": true, "titleBeside": true} },
      { type: "ContactFormSection", settings: {"layout": "card", "eyebrow": "", "title": "Send us a message", "subtitle": "", "buttonLabel": "Send message", "showPhone": false, "showSubject": false, "visitTitle": "Visit the shop", "visitAddress": "12 Mill Street", "visitHours": "Thursday to Saturday | 10 to 5"} },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: {"design": "half", "titleOverride": "Delivery and returns", "showTitle": true, "showBody": true, "imageUrl": "/starters/brunton/clear/clips-2.webp", "imageAlt": "A drawing of paper clips", "bodyRows": "lines", "rowHeads": "plain"} },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: {"layout": "clear", "bgColor": "#ffaf45", "textColor": "#12203c", "eyebrow": "", "title": "Book a time\nthat suits you", "body": "See what's open and pick it in a minute.", "linkStyle": "buttons", "ctaText": "Book a time", "ctaUrl": "/book", "secondaryCtaText": "Ask a question", "secondaryCtaUrl": "/page/contact", "captionLeft": "", "captionRight": "", "showScrollCue": false, "phoneImageUrl": "/starters/brunton/clear/opening-phone.webp", "imageUrl": "/starters/brunton/clear/opening.webp", "imageAlt": "A drawing of a blue notebook, a pocket notebook, a red pen, paper clips and a rubber"} },
        { type: "ImageCollageSection", settings: {"layout": "tiles", "gap": 0, "showCaptions": false, "title": "", "items": [{"imageUrl": "/starters/wabash/clear/class.webp", "alt": "A drawing of someone teaching beside a blackboard", "title": "A lesson", "linkUrl": "/book"}, {"imageUrl": "/starters/wabash/clear/pair.webp", "alt": "A drawing of two people in aprons", "title": "For two", "linkUrl": "/book"}, {"imageUrl": "/starters/rushton/clear/measure.webp", "alt": "A drawing of a person holding a tape measure", "title": "A fitting", "linkUrl": "/book"}, {"title": "First time here?", "caption": "Book a first visit", "linkUrl": "/book", "tileColor": "#1d4c96", "tileTextColor": "#ffffff"}], "joinAbove": true} },
        { type: "ServiceMenuSection", settings: {"design": "left", "eyebrow": "", "align": "left", "title": "The whole list"} },
        { type: "BookTimeSection", settings: {"design": "photos", "eyebrow": "", "align": "left"} },
        { type: "ImageWithTextSection", settings: {"design": "wide", "layout": "image-left", "eyebrow": "", "title": "Booking for a group?", "body": "Tell us how many are coming and we'll find a time for all of you.", "ctaText": "Ask us", "ctaUrl": "/page/contact", "imageUrl": "/starters/merrin/teachers.webp", "imageAlt": "A drawing of two people in aprons on a green background", "linkStyle": "button"} },
        { type: "BookingHoursSection", settings: {"design": "plain", "eyebrow": "", "align": "left"} },
        { type: "FAQSection", settings: {"layout": "ruled", "title": "Before you book", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Can I change my time?", "answer": "Yes. Use the link in your confirmation, up to a day before."}, {"question": "How long should I allow?", "answer": "Each listing says how long it takes."}, {"question": "Do I pay now or later?", "answer": "You'll see that before you confirm."}, {"question": "Is it all right to book for someone else?", "answer": "Yes. Put their name in the notes."}], "headingSize": 34} },
      ],
      "page:about": [
        { type: "PageContentSection", settings: {"design": "half", "titleOverride": "A few people who like doing this", "showTitle": true, "showBody": true, "imageUrl": "/starters/wabash/clear/pair.webp", "imageAlt": "A drawing of two people in aprons"} },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "table", pageTitleUppercase: false, blockColor: "#ffaf45", linkColorHover: "#12203c", hideNewsletter: true, footerGiantSize: 100, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: true, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "600", cardPriceSize: 16, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, pdpTitleSize: 40, pdpPriceSize: 22, pdpDescSize: 17, pdpSwatchSize: 32, pageTitleSizePx: 60, pageTitleSizePxMobile: 38, catalogHeadingSize: 60, catalogHeadingSizeMobile: 38, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2, wordmarkWeight: "700", announcementBg: "#1d4c96", announcementColor: "#ffffff", buttonRadius: 0,
    pageGridSide: 32, pageGridSpace: 88, productImageLayout: "stack", checkoutLook: "rows", checkoutSlipNumbers: false, bandColor1: "#d3d9e4", bandColor2: "#ffaf45", bandColor3: "#dcc094", bandColor4: "#b4c0d8" },
};
