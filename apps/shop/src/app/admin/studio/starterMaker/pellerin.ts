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
  mood: "For outdoor gear: a dark website with one bright colour, categories as very large words, and what two people really carry",
  bestFor: ["Outdoor and camping", "Sports equipment", "Ranges people compare"],
  colours: { paper: "#15211c", ink: "#f3f4ef", soft: "#22312a", muted: "#b4c0b8", line: "#3b4c43", accent: "#f7ab26", onAccent: "#15211c", footer: "#f7ab26", onFooter: "#15211c", footerMuted: "#46330a" },
  fonts: { heading: "Archivo Black", headingWeight: 400, body: "Inter" },
  frame: { header: ["split"], product: ["gallery"], card: ["quiet"], shop: [""], footer: ["wordmark"], bag: ["full"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Tents ship free", shopHeading: "All gear", shopIntro: "",
  sizeGuide: "Chest, measured round the fullest part: XS 84 cm, S 91 cm, M 98 cm, L 106 cm, XL 114 cm.\nThe vests are cut to go over a sweatshirt. If you'll wear yours over a tee, go down a size.",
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
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "clear", wordsLeft: 2, wordsTop: 8, wordsWidth: 52, textColor: "#15211c", eyebrow: "", title: "Good gear for bad campsites", body: "", linkStyle: "buttons", ctaText: "Shop tents", ctaUrl: "/collections/tents", secondaryCtaText: "Shop everything", secondaryCtaUrl: "/collections/all", captionLeft: "", captionRight: "", showScrollCue: false, shadeOpacity: 0, imageUrl: at("opening"), phoneImageUrl: at("opening-phone"), imageAlt: "A drawing of two campers beside a red tent in green hills" } },
      { type: "CollectionListSection", settings: { design: "names", title: "", subtitle: "", align: "left", items: [
        { title: "Tents", linkUrl: "/collections/tents", imageUrl: at("tent-two") }, { title: "Sleeping", linkUrl: "/collections/sleeping", imageUrl: at("green-bag") }, { title: "Packs", linkUrl: "/collections/packs", imageUrl: at("day-pack") },
        { title: "Kitchen", linkUrl: "/collections/kitchen", imageUrl: at("cup") }, { title: "Clothing", linkUrl: "/collections/clothing", imageUrl: at("red-vest") } ] } },
      plainRow("Tents and spares", "All tents", "/collections/tents", { headingSize: 34, productSource: "category", productCategory: "Tents", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ShoppablePhotoSection", settings: { containerWidth: "full", headingSize: 52, title: "Two people, two nights, 11 kg", body: "What Marc and Elise took on a canoe trip in October. They used all of it except the second torch.", layout: "words-left", aspect: "portrait", imageUrl: at("two"), imageAlt: "A drawing of two people with packs in a forest beside a green duffel", items: [{ productSlug: "day-pack-25-litres", x: 24, y: 50 }, { productSlug: "padded-vest-red", x: 54, y: 46 }, { productSlug: "roll-mat", x: 64, y: 62 }, { productSlug: "duffel-45-litres", x: 42, y: 93 }] } },
      plainRow("Wear it to camp, wear it to work", "All clothing", "/collections/clothing", { headingSize: 34, productSource: "category", productCategory: "Clothing", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ImageWithTextSection", settings: { design: "band", layout: "image-left", eyebrow: "", title: "We mend tents,\nours or anyone's", body: "From $25. Send a photo and we'll tell you if it's worth doing.", ctaText: "Ask about a repair", ctaUrl: "/page/contact", imageUrl: at("inside"), imageAlt: "A drawing of the inside of a tent", bandWords: "apart" } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 34, title: "Before you order", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Can I see a tent put up first?", answer: "Yes. Come to the shop and we'll pitch any of them in the yard. Phone ahead if it's snowing." },
        { question: "What do the temperatures mean?", answer: "The lowest night most people sleep through in a base layer. If you're always cold, add 5 degrees." },
        { question: "Can I return a tent I've slept in?", answer: "Once, within 60 days, if it's dry and clean. We sell it on as used." },
        { question: "How long do repairs take?", answer: "About ten days, or three weeks in June. Zips and seams are free on anything we made." } ] } },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 640, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("handover"), alt: "A drawing of two campers holding a green pack between them" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "It started with a leaking tent", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Ask us something", subtitle: "About a size, a repair or what to bring. We answer within one working day, and faster if you're leaving on Friday.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "12 Mill Street. Monday to Saturday, 10 to 6. We'll pitch any tent in the yard.", imageUrl: at("two"), imageAlt: "A drawing of two people with packs in the hills", fieldLook: "boxes" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("duffel"), imageAlt: "A drawing of a green duffel bag", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  // A dark page: the parts a recipe has no name for would keep a light page's colours.
  extra: { ...POLISHED, pageTitleUppercase: false, blockColor: "#f7ab26", surfaceRaisedColor: "#2a3b33", logoColor: "#f3f4ef", cartDrawerMuted: "#b4c0b8", cartDrawerSurface: "#22312a", cartDrawerBorder: "#3b4c43", overlayColor: "#0b120f", buttonColor: "#f7ab26", buttonTextColor: "#15211c", buttonHoverBgColor: "#f3f4ef", buttonHoverTextColor: "#15211c", hideNewsletter: false, footerSignup: true, footerGiantSize: 100, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleFont: "Inter", cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, showPdpSizeGuide: true, pdpTitleSize: 44, pdpPriceSize: 22, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 64, pageTitleSizePxMobile: 38, catalogHeadingSize: 64, catalogHeadingSizeMobile: 38, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2, wordmarkWeight: "400",
    pageGridSide: 32, pageGridSpace: 96, footerNameFit: true, cartDrawerDesign: "band", bandColor1: "#f7ab26", bandColor2: "#f7ab26", bandColor3: "#f7ab26", bandColor4: "#f7ab26", checkoutLook: "rows", checkoutSlipNumbers: false },
};
