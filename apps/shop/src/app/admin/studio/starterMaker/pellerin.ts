// Expedition: camping gear (sample brand Pellerin). Rebuilt on 23 December 2026 with one real shoot in one forest. A dark
// green website lit by the tent's own yellow: a tent at night, then the categories as very large words on yellow.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/pellerin/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, weight: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Carried weight": weight }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const SIZES = ["XS", "S", "M", "L", "XL"], LIGHT = "Under 500 g", MID = "500 g to 1.5 kg", HEAVY = "Over 1.5 kg";

export const PELLERIN: Recipe = {
  id: "starter-expedition", name: "Expedition", brand: "Pellerin",
  mood: "A dark green page with one bright colour, categories as very large words and one picture shoppers can tap",
  bestFor: ["Bold, dark pages", "Things people compare", "Picture-led shelves"],
  colours: { paper: "#15211c", ink: "#f3f4ef", soft: "#22312a", muted: "#b4c0b8", line: "#3b4c43", accent: "#f7ab26", onAccent: "#15211c", footer: "#f7ab26", onFooter: "#15211c", footerMuted: "#46330a" },
  fonts: { heading: "Archivo Black", headingWeight: 400, body: "Inter" },
  frame: { header: ["split"], product: ["gallery"], card: ["quiet"], shop: [""], footer: ["wordmark"], bag: ["full"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Free delivery over $150", shopHeading: "Everything", shopIntro: "",
  sizeGuide: "Clothing, chest measured round the fullest part: XS 84 cm, S 91 cm, M 98 cm, L 106 cm, XL 114 cm.\nFor anything on your feet, pick your usual size. If you're between two, choose the larger.",
  products: [
    p("Two-person tent, yellow", "tent-two", "Tents", 389, HEAVY, "Two doors, so nobody climbs over anybody. The inner is mesh and stands up on its own.", "Ripstop nylon, aluminium poles", "Packs to 45 x 16 cm, 1.9 kg"),
    p("Three-person tent with porch", "tent-three", "Tents", 498, HEAVY, "The green cover makes a porch at each end, big enough for boots and a pack. Pitches in about eight minutes.", "Ripstop polyester, aluminium poles", "Packs to 52 x 19 cm, 2.8 kg"),
    p("Spare pole set", "poles", "Tents", 64, LIGHT, "For the two-person or three-person tent. If you've only bent one section, write to us and we'll post you that.", "7001 aluminium", "Packs to 42 cm, 420 g", ["Fits", ["Two-person", "Three-person"]]),
    p("Guy lines, set of six", "guy-lines", "Tents", 18, LIGHT, "Orange, so you see them before you trip. Each has a slider and three metres of line.", "2.5 mm nylon", "3 m each, 90 g"),
    p("Sleeping bag, green", "green-bag", "Sleeping", 229, MID, "Warm down to minus 2. The zip runs right round, so it opens into a quilt.", "Recycled polyester fill, nylon shell", "Packs to 32 x 18 cm, 1.3 kg", ["Length", ["Regular", "Long"]]),
    p("Summer sleeping bag, blue", "blue-bag", "Sleeping", 149, MID, "For nights above 8 degrees. Two of them zip together.", "Recycled polyester fill, nylon shell", "Packs to 26 x 15 cm, 780 g"),
    p("Roll mat", "mat", "Sleeping", 32, LIGHT, "Closed foam, so it can't go flat. Comes with two straps.", "EVA foam", "185 x 55 cm, 390 g"),
    p("Day pack, 25 litres", "day-pack", "Packs", 118, MID, "A top pocket for what you want often, and one big space for everything else. The pale cloth does get dirty. It washes.", "Recycled nylon", "48 x 30 x 18 cm, 720 g"),
    p("Black pack, 40 litres", "big-pack", "Packs", 168, MID, "Loops underneath hold a mat or a tent. The hip belt comes off for the train.", "Recycled nylon", "62 x 34 x 22 cm, 1.2 kg", ["Back length", ["Short", "Regular"]]),
    p("Duffel, 45 litres", "duffel", "Packs", 96, MID, "Waterproof bottom, a clear pocket for a list, and handles you can wear as straps.", "Coated polyester", "58 x 32 x 28 cm, 850 g"),
    p("Steel flask, 1 litre", "flask", "Kitchen", 48, MID, "Tea made at seven is still hot at four. The lid is the cup.", "Stainless steel, double wall", "31 cm tall, 610 g"),
    p("Steel cup", "cup", "Kitchen", 16, LIGHT, "Holds 300 ml and goes straight on a stove. The handle folds.", "Stainless steel", "8 cm tall, 95 g"),
    p("Padded vest, red", "red-vest", "Clothing", 138, LIGHT, "Warm where you need it, with your arms free to put a tent up. Two pockets that zip.", "Recycled down, nylon shell", "340 g in M", ["Size", SIZES]),
    p("Padded vest, navy", "navy-vest", "Clothing", 138, LIGHT, "The same vest in navy, cut longer at the back.", "Recycled down, nylon shell", "360 g in M", ["Size", SIZES.slice(1)]),
    p("Wool beanie, black", "beanie", "Clothing", 34, LIGHT, "Thick merino with a deep fold. Itchy for the first hour, then not.", "100% merino wool", "One size, 70 g"),
    p("Camp boots", "boots", "Clothing", 179, MID, "Pull them on in the dark without finding laces. Half sizes: go down.", "Oiled leather, rubber sole", "1.1 kg a pair", ["Size", ["38", "39", "40", "41", "42", "43", "44"]], { soldOut: true }),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-expedition", "Roll mat", "Outdoors"], ["starter-toolroom", "Long wicker basket", "Outdoors"], ["starter-toolroom", "Terracotta pot", "Outdoors"], ["starter-toolroom", "Hand tools, set of three", "Outdoors"],
    ["starter-expedition", "Day pack, 25 litres", "Everyday"], ["starter-expedition", "Duffel, 45 litres", "Everyday"], ["juniper-catalogue", "Large notebook, blue", "Everyday"], ["juniper-catalogue", "Pencils, pack of 6", "Everyday"],
    ["starter-expedition", "Steel flask, 1 litre", "At the table"], ["starter-expedition", "Steel cup", "At the table"], ["juniper-slow-season", "Log trivet", "At the table"], ["starter-workshop", "Dinner plate", "At the table"],
    ["starter-expedition", "Padded vest, red", "To wear"], ["starter-expedition", "Padded vest, navy", "To wear"], ["starter-expedition", "Wool beanie, black", "To wear"], ["starter-expedition", "Camp boots", "To wear"], ["starter-toolroom", "Straw hat", "To wear"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "clear", wordsLeft: 2, wordsTop: 8, wordsWidth: 52, textColor: "#15211c", eyebrow: "", title: "Good things for wherever you're going", body: "", linkStyle: "buttons", ctaText: "See what's new", ctaUrl: "/collections/everyday", secondaryCtaText: "Shop everything", secondaryCtaUrl: "/collections/all", captionLeft: "", captionRight: "", showScrollCue: false, shadeOpacity: 0, imageUrl: at("opening"), phoneImageUrl: at("opening-phone"), imageAlt: "A drawing of two people beside a red tent in green hills" } },
      { type: "CollectionListSection", settings: { design: "names", title: "", subtitle: "", align: "left", items: [
        { title: "Outdoors", linkUrl: "/collections/outdoors", imageUrl: at("mat") }, { title: "Everyday", linkUrl: "/collections/everyday", imageUrl: at("day-pack") }, { title: "At the table", linkUrl: "/collections/at-the-table", imageUrl: at("cup") }, { title: "To wear", linkUrl: "/collections/to-wear", imageUrl: at("red-vest") } ] } },
      plainRow("Outdoors", "All outdoors", "/collections/outdoors", { headingSize: 34, productSource: "category", productCategory: "Outdoors", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ShoppablePhotoSection", settings: { containerWidth: "full", headingSize: 52, title: "What we take on a day out", body: "Pick a dot to see what it is and what it costs.", layout: "words-left", aspect: "portrait", imageUrl: at("two"), imageAlt: "A drawing of two people in bright jackets with packs in the hills", items: [{ productSlug: "padded-vest-red", x: 30, y: 46 }, { productSlug: "day-pack-25-litres", x: 72, y: 46 }, { productSlug: "camp-boots", x: 30, y: 91 }] } },
      plainRow("To wear", "Everything to wear", "/collections/to-wear", { headingSize: 34, productSource: "category", productCategory: "To wear", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ImageWithTextSection", settings: { design: "band", layout: "image-left", eyebrow: "", title: "Come in,\nand ask us anything", body: "Or send a photo and we'll tell you what we think.", ctaText: "Ask us something", ctaUrl: "/page/contact", imageUrl: at("cup"), imageAlt: "A drawing of a mug of tea in green hills", bandWords: "apart" } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 34, title: "Before you order", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Can I see it first?", answer: "Yes. Come in and try anything before you buy it." },
        { question: "How do I choose a size?", answer: "Each product page has a size guide. If you're between two, take the larger." },
        { question: "Can I return something I've used?", answer: "Once, within 60 days, if it's clean." },
        { question: "How long does delivery take?", answer: "Two to five working days. It's free over $150 and $11 below that." } ] } },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 640, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("handover"), alt: "A drawing of two people holding a green bag between them" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "It started with one good bag", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Ask us something", subtitle: "About a size, an order or a visit. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "12 Mill Street. Monday to Saturday, 10 to 6. Come and see us.", imageUrl: at("two"), imageAlt: "A drawing of two people with packs in the hills", fieldLook: "boxes" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("duffel"), imageAlt: "A drawing of a green duffel bag", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  // A dark page: the parts a recipe has no name for would keep a light page's colours.
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: { layout: "clear", wordsLeft: 2, wordsTop: 8, wordsWidth: 52, textColor: "#15211c", eyebrow: "", title: "Time with us, booked in advance", body: "", linkStyle: "buttons", ctaText: "Book a time", ctaUrl: "/book", secondaryCtaText: "Ask us something", secondaryCtaUrl: "/page/contact", captionLeft: "", captionRight: "", showScrollCue: false, shadeOpacity: 0, imageUrl: at("opening"), phoneImageUrl: at("opening-phone"), imageAlt: "A drawing of two people beside a red tent in green hills" } },
        { type: "CollectionListSection", settings: { design: "names", title: "", subtitle: "", align: "left", items: [
          { title: "Visits", linkUrl: "/book", imageUrl: at("two") }, { title: "Sessions", linkUrl: "/book", imageUrl: at("handover") }, { title: "Advice", linkUrl: "/book", imageUrl: at("cup") }, { title: "Groups", linkUrl: "/book", imageUrl: at("morning") } ] } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left", title: "Pick a time" } },
        { type: "ImageWithTextSection", settings: { design: "band", layout: "image-left", eyebrow: "", title: "Not sure what\nto book?", body: "Tell us what you have in mind and we'll point you the right way.", ctaText: "Ask us something", ctaUrl: "/page/contact", imageUrl: at("cup"), imageAlt: "A drawing of a mug of tea in green hills", bandWords: "apart" } },
        { type: "FAQSection", settings: { layout: "ruled", headingSize: 34, title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." },
          { question: "Do I need to bring anything?", answer: "No. We'll tell you if there's something useful." },
          { question: "Can we come as a group?", answer: "Yes. Choose a group time, or write to us for a day of your own." } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
      ],
      "page:about": [
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 640, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("handover"), alt: "A drawing of two people holding a green bag between them" }] } },
        { type: "PageContentSection", settings: { design: "story", titleOverride: "It started with one good bag", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
      ],
    },
  },
  extra: { ...POLISHED, pageTitleUppercase: false, blockColor: "#f7ab26", surfaceRaisedColor: "#2a3b33", logoColor: "#f3f4ef", cartDrawerMuted: "#b4c0b8", cartDrawerSurface: "#22312a", cartDrawerBorder: "#3b4c43", overlayColor: "#0b120f", buttonColor: "#f7ab26", buttonTextColor: "#15211c", buttonHoverBgColor: "#f3f4ef", buttonHoverTextColor: "#15211c", hideNewsletter: false, footerSignup: true, footerGiantSize: 100, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleFont: "Inter", cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, showPdpSizeGuide: true, pdpTitleSize: 44, pdpPriceSize: 22, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 64, pageTitleSizePxMobile: 38, catalogHeadingSize: 64, catalogHeadingSizeMobile: 38, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2, wordmarkWeight: "400",
    pageGridSide: 32, pageGridSpace: 96, footerNameFit: true, cartDrawerDesign: "band", bandColor1: "#f7ab26", bandColor2: "#f7ab26", bandColor3: "#f7ab26", bandColor4: "#f7ab26", checkoutLook: "rows", checkoutSlipNumbers: false },
};
