// Warehouse: a loud, plain shop of any kind with big condensed type (sample brand Northline). Rebuilt on 23 December 2026 with one
// real photo shoot. Condensed type set very large on the photo, a concrete grey page and one brick red band.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/northline/clear/${n}.webp`;
const HUE: Record<string, string> = { Stone: "#a9a49b", Cream: "#e2dccf", Black: "#17181a", White: "#f4f4f4", Olive: "#4c5a33", Butter: "#e3d596", Grey: "#8f8b84", Steel: "#b9bcc0" };
const p = (title: string, file: string, category: string, price: number, colour: string | string[], sizes: string[], fit: string, description: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, details: { "Fit": fit },
  options: [{ name: "Colour", values: [colour].flat() }, ...(sizes.length ? [{ name: "Size", values: sizes }] : [])], swatches: { Colour: Object.fromEntries([colour].flat().map((c) => [c, HUE[c]])) }, ...more,
});
const SIZES = ["XS", "S", "M", "L", "XL", "XXL"], ONE: string[] = [];

export const NORTHLINE: Recipe = {
  id: "starter-warehouse", name: "Warehouse", brand: "Northline",
  mood: "A headline set huge on one picture, big condensed type, a concrete grey page and one brick red band",
  bestFor: ["Big, bold type", "Ranges with sizes", "New things often"],
  colours: { paper: "#e4e5e4", ink: "#131415", soft: "#d5d7d6", muted: "#4d5051", line: "#b7baba", accent: "#a2341d", onAccent: "#ffffff", footer: "#131415", onFooter: "#f1f1f0", footerMuted: "#b3b5b5" },
  fonts: { heading: "Big Shoulders Display", headingWeight: 800, body: "Inter" },
  frame: { header: ["shelf"], product: ["split"], card: [""], shop: [""], footer: ["wordmark"], bag: ["left"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Free delivery over $100", shopHeading: "Everything", shopIntro: "",
  sizeGuide: "Measured flat across the chest: XS 54 cm, S 57 cm, M 60 cm, L 63 cm, XL 66 cm, XXL 69 cm.\nAt the waist: XS 68 cm, S 74 cm, M 80 cm, L 86 cm, XL 93 cm, XXL 100 cm.\nBetween two sizes? Take the smaller for a close fit.",
  products: [
    p("Heavy hoodie", "stone-hoodie", "Sweats", 96, ["Stone", "Black", "Cream"], SIZES, "Relaxed", "Brushed inside, with a double hood that stands up by itself. Theo is 188 cm and wears a large.", "80% cotton, 20% recycled polyester, 460 g", { morePhotos: [at("stone-hoodie-2"), at("black-hoodie-2"), at("cream-hoodie-2")], choicePhotos: { Stone: [at("stone-hoodie"), at("stone-hoodie-2")], Black: [at("black-hoodie-2")], Cream: [at("cream-hoodie-2")] }, notMade: ["Cream / XXL"] }),
    p("Raglan crew, black", "crew", "Sweats", 78, "Black", SIZES, "Regular", "A plain crew neck with raglan sleeves, so there's no seam on top of the shoulder. Good under a bag strap.", "100% cotton, 380 g"),
    p("Fleece joggers, white", "joggers", "Bottoms", 74, "White", SIZES, "Relaxed", "Elastic waist and cuffs, two side pockets that zip. Wash them with other white things.", "80% cotton, 20% recycled polyester, 380 g"),
    p("Light hoodie, black", "black-hoodie", "Sweats", 82, "Black", SIZES, "Relaxed", "A lighter one for spring and for under a jacket. The black is dyed twice, so it takes longer to fade.", "80% cotton, 20% recycled polyester, 320 g"),
    p("Oversized hoodie, undyed", "cream-hoodie", "Sweats", 104, "Cream", SIZES, "Relaxed", "Undyed cotton with the seed flecks left in. Every one comes out slightly different.", "100% cotton, 480 g"),
    p("Track pants, black", "track-pants", "Bottoms", 82, "Black", SIZES, "Tapered", "Stretch cloth that dries in about an hour on a line. Zipped pockets and a drawcord inside.", "88% recycled nylon, 12% elastane"),
    p("Training shorts, black", "sweat-shorts", "Bottoms", 54, "Black", SIZES, "Regular", "Ends just above the knee, with a split at the side so it doesn't pull when you squat. No lining.", "90% recycled polyester, 10% elastane"),
    p("Sports bra, olive", "bra", "Tops", 48, "Olive", ["XS", "S", "M", "L", "XL"], "Close", "Wide straps and a double layer at the front. Medium support: fine for weights, less so for a long run.", "75% recycled nylon, 25% elastane"),
    p("Cropped vest, white", "crop-top", "Tops", 32, "White", ["XS", "S", "M", "L", "XL"], "Close", "A ribbed vest that ends at the waist. Not see-through; we checked.", "95% cotton, 5% elastane"),
    p("Tee, pale yellow", "tee", "Tops", 36, "Butter", SIZES, "Regular", "A mid-weight tee that has been washed once already, so it won't shrink on you.", "100% cotton, 200 g"),
    p("Cut-off tee, grey", "tank", "Tops", 34, "Grey", SIZES, "Relaxed", "Long and loose with the sleeves taken off and the edges left raw. They curl after the first wash.", "100% cotton, 200 g"),
    p("Running shorts, black", "run-shorts", "Bottoms", 46, "Black", ["XS", "S", "M", "L", "XL"], "Loose", "Short, light and lined. One zipped pocket at the back, big enough for a card.", "100% recycled polyester", { soldOut: true }),
    p("Six-panel cap, black", "cap", "Accessories", 28, "Black", ONE, "Adjustable", "A soft cap with a metal clasp at the back. The peak can be bent and goes back flat.", "100% cotton twill"),
    p("Steel bottle, 750 ml", "bottle", "Accessories", 34, "Steel", ONE, "750 ml", "Keeps water cold for a day and coffee hot for about eight hours. The handle folds down.", "Stainless steel, double wall"),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-warehouse", "Heavy hoodie", "Latest"], ["starter-warehouse", "Running shorts, black", "Latest"], ["starter-expedition", "Day pack, 25 litres", "Latest"], ["starter-toolroom", "Wide sun hat, mustard", "Latest"], ["starter-workshop", "Breakfast bowl", "Latest"],
    ["starter-warehouse", "Tee, pale yellow", "Wear"], ["starter-warehouse", "Raglan crew, black", "Wear"], ["starter-warehouse", "Fleece joggers, white", "Wear"], ["starter-warehouse", "Six-panel cap, black", "Wear"],
    ["starter-warehouse", "Steel bottle, 750 ml", "Carry"], ["starter-expedition", "Duffel, 45 litres", "Carry"], ["starter-expedition", "Steel flask, 1 litre", "Carry"], ["starter-expedition", "Steel cup", "Carry"],
    ["starter-residence", "Oak floor lamp", "Home"], ["starter-residence", "Velvet armchair, coral", "Home"], ["starter-toolroom", "Zinc jug", "Home"], ["starter-homeware", "Stoneware jug", "Home"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: {"layout": "bottom", "wordsAt": "top-left", "textColor": "#111315", "eyebrow": "", "title": "Good things,\nmade well.\nNo fuss.", "body": "", "linkStyle": "shop", "ctaText": "Shop the latest", "ctaUrl": "/collections/latest", "secondaryCtaText": "Shop everything", "secondaryCtaUrl": "/collections/all", "captionLeft": "", "captionRight": "", "shadeOpacity": 0, "imageUrl": "/starters/northline/clear/opening.webp", "phoneImageUrl": "/starters/northline/clear/opening-phone.webp", "imageAlt": "Two drawn people in black tops, one waving and one kicking, on an apricot background"} },
      plainRow("Latest", "All the latest", "/collections/latest", {"productSource": "category", "productCategory": "Latest", "productLimit": 4, "columnsDesktop": 4, "imageAspectRatio": "4:5", "headingSize": 38}),
      { type: "ImageCollageSection", settings: {"layout": "tiles", "gap": 8, "showCaptions": false, "title": "", "items": [{"imageUrl": "/starters/northline/clear/run.webp", "alt": "A drawing of a person mid-jump in a black top and leggings", "title": "", "linkUrl": "/collections/wear", "size": "big"}, {"title": "Bags, bottles and cups from $16", "caption": "See what to carry", "linkUrl": "/collections/carry", "size": "wide"}, {"imageUrl": "/starters/pellerin/day-pack.jpg", "alt": "A drawing of a blue backpack", "title": "Day pack", "linkUrl": "/books/day-pack-25-litres"}, {"imageUrl": "/starters/pellerin/duffel.jpg", "alt": "A drawing of a green holdall", "title": "Duffel", "linkUrl": "/books/duffel-45-litres"}]} },
      plainRow("For the home", "All for the home", "/collections/home", {"productSource": "category", "productCategory": "Home", "productLimit": 4, "columnsDesktop": 4, "imageAspectRatio": "4:5", "headingSize": 38}),
      { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 720, "photoHeightPhone": 320, "items": [{"title": "", "imageUrl": "/starters/ashdown/dining.webp", "alt": "A drawing of a dining room with chairs, a round table and hanging lamps", "linkUrl": "/collections/all"}]} },
      { type: "FAQSection", settings: {"layout": "ruled", "title": "Sizes, delivery and returns", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Which size should I get?", "answer": "Your usual one. Each item with sizes has a size guide beside it."}, {"question": "How fast do you ship?", "answer": "Orders placed before 2 pm on a weekday leave the same day. Most people get them in two to four days."}, {"question": "How do returns work?", "answer": "There's a prepaid label in the box. You have 60 days, as long as it's unused."}, {"question": "Can I collect?", "answer": "Yes. Order online and pick it up from the shop."}], "headingSize": 38} },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 620, "photoHeightPhone": 280, "items": [{"title": "", "imageUrl": "/starters/northline/clear/legs.webp", "alt": "A drawing of five people from the waist down"}], "paddingTop": 0, "paddingBottom": 0} },
      { type: "PageContentSection", settings: {"design": "story", "titleOverride": "One building, eighteen people, no fuss", "showTitle": true, "showBody": true, "titleBeside": true, "bodyRows": "lines", "rowHeads": "plain"} },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: {"layout": "photo", "title": "Send us a message", "subtitle": "We answer within one working day. For a large group, tell us how many and the date you need them.", "buttonLabel": "Send message", "showPhone": false, "showSubject": false, "note": "Our shop: 12 Mill Street, Thursday to Saturday, 10 to 5.", "imageUrl": "/starters/northline/clear/cream-hoodie-2.webp", "imageAlt": "A drawing of a person in a cream top", "fieldLook": "boxes", "fieldColor": "#ffffff"} },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: {"design": "half", "titleOverride": "Delivery and returns", "showTitle": true, "showBody": true, "imageUrl": "/starters/northline/clear/bottle.webp", "imageAlt": "A drawing of a steel bottle", "bodyRows": "lines", "rowHeads": "plain"} },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: {"layout": "bottom", "wordsAt": "top-left", "textColor": "#111315", "eyebrow": "", "title": "Pick a day.\nBook a time.\nShow up.", "body": "", "linkStyle": "shop", "ctaText": "Book a time", "ctaUrl": "/book", "secondaryCtaText": "Ask a question", "secondaryCtaUrl": "/page/contact", "captionLeft": "", "captionRight": "", "shadeOpacity": 0, "imageUrl": "/starters/northline/clear/opening.webp", "phoneImageUrl": "/starters/northline/clear/opening-phone.webp", "imageAlt": "Two drawn people in black tops, one waving and one kicking, on an apricot background"} },
        { type: "ServiceMenuSection", settings: {"design": "columns", "eyebrow": "", "align": "left", "showDescription": false, "title": "What you can book"} },
        { type: "ImageCollageSection", settings: {"layout": "tiles", "gap": 8, "showCaptions": false, "title": "", "items": [{"imageUrl": "/starters/northline/clear/run.webp", "alt": "A drawing of a person mid-jump in a black top and leggings", "title": "", "linkUrl": "/book"}, {"title": "One to one, or in a group", "caption": "Book a time", "linkUrl": "/book"}, {"imageUrl": "/starters/wabash/clear/class.webp", "alt": "A drawing of someone teaching beside a blackboard", "title": "A class", "linkUrl": "/book"}, {"imageUrl": "/starters/rushton/clear/measure.webp", "alt": "A drawing of a person holding a tape measure", "title": "A fitting", "linkUrl": "/book"}]} },
        { type: "BookTimeSection", settings: {"design": "photos", "eyebrow": "", "align": "left"} },
        { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 720, "photoHeightPhone": 320, "items": [{"title": "", "imageUrl": "/starters/northline/clear/summer.webp", "alt": "A drawing of three people standing side by side", "linkUrl": "/book"}]} },
        { type: "BookingHoursSection", settings: {"design": "plain", "eyebrow": "", "align": "left"} },
        { type: "FAQSection", settings: {"layout": "ruled", "title": "Before you book", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Can I change my time?", "answer": "Yes. Use the link in your confirmation, up to a day before."}, {"question": "What should I wear?", "answer": "Whatever you're comfortable in."}, {"question": "Can I bring a friend?", "answer": "Yes. Book a place for each of you."}, {"question": "I'm running late.", "answer": "Call us. We'll do what we can with the time left."}], "headingSize": 38} },
      ],
      "page:about": [
        { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 620, "photoHeightPhone": 280, "items": [{"title": "", "imageUrl": "/starters/northline/clear/legs.webp", "alt": "A drawing of five people from the waist down"}], "paddingTop": 0, "paddingBottom": 0} },
        { type: "PageContentSection", settings: {"design": "story", "titleOverride": "One building, eighteen people, no fuss", "showTitle": true, "showBody": true, "titleBeside": true, "bodyRows": "lines", "rowHeads": "plain"} },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "boxes", pageTitleUppercase: false, showQuickView: true, cardTitleFont: "Inter", pdpPriceFont: "Inter", cardTitleTracking: 0, hideNewsletter: false, footerSignup: true, footerGiantSize: 100, footerCardRadius: 0, pageTitleSizePx: 84, pageTitleSizePxMobile: 48, catalogHeadingSize: 84, catalogHeadingSizeMobile: 48, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.3, wordmarkWeight: "900", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardSwatches: false, showCardHoverPhoto: true, announcementBg: "#a2341d", announcementColor: "#ffffff", showPdpSizeGuide: true, pdpTitleSize: 56, pdpPriceSize: 20, pdpDescSize: 16, pdpSwatchSize: 32, cardTitleSize: 15, cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 15, navLinkWeight: "500", navLinkOpacity: 1,
    pageGridSide: 24, pageGridSpace: 88, productImageLayout: "grid", footerNameFit: true, cardTitleWeight: "600" },
};
