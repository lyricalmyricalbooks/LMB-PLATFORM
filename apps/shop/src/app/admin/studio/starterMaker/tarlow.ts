// Slow Season: a calm turquoise shop of any kind (sample brand Tarlow). Rebuilt on 23 December 2026 with two real candle
// making shoots. White, deep green words and the turquoise of the glazed cups. It opens with two doors: take it home, or make your own.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/tarlow/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, burns: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Good for": burns }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const TABLE = "A dinner table", GIFT = "A present", FIRST = "A first candle", REFILL = "Regular makers";

export const TARLOW: Recipe = {
  id: "juniper-slow-season", name: "Slow Season", brand: "Tarlow",
  mood: "Two big pictures that send visitors two ways, then rows and four steps on pale turquoise",
  bestFor: ["Two big photos", "Step by step pictures", "Room for classes"],
  colours: { paper: "#f1f9f8", ink: "#14302f", soft: "#e0efed", muted: "#526665", line: "#d0dcdb", accent: "#0d6462", onAccent: "#ffffff", footer: "#8fdad5", onFooter: "#14302f", footerMuted: "#204b49" },
  fonts: { heading: "Newsreader", headingWeight: 500, body: "Manrope" },
  frame: { header: ["centered"], product: ["quiet"], card: ["caption"], shop: ["ruled"], footer: ["picture"], bag: ["corner"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Free delivery over $80", shopHeading: "Everything in the shop", shopIntro: "",
  products: [
    p("Glazed cup candle", "cup-2", "Candles", 34, GIFT, "Choose fig and black pepper, cedar or unscented. Each candle burns for 35 hours in a handmade stoneware cup.", "Soy wax, stoneware cup", "Burns for 35 hours", ["Scent", ["Fig", "Cedar", "Unscented"]], { morePhotos: [at("cup")] }),
    p("Wooden wick bowl", "bowl", "Candles", 42, TABLE, "The wick is a slice of cherry wood, and it crackles. Trim it with your fingers when it's cold.", "Soy wax, stoneware, cherry wood", "Burns for 40 hours"),
    p("Glass candle", "peach", "Candles", 28, TABLE, "The same scent in both colours: orange peel, with a bit of clove in it.", "Soy wax, recycled glass", "Burns for 45 hours", ["Colour", ["Peach", "Amber"]], { morePhotos: [at("amber")], choicePhotos: { Peach: [at("peach")], Amber: [at("amber")] }, swatches: { Colour: { Peach: "#f3b392", Amber: "#efb765" } } }),
    p("Dark cups, set of three", "ribbed-2", "Candles", 84, GIFT, "One each of smoke, leather and tea. They're strong, so light one at a time.", "Soy wax, stoneware cups", "Burns for 25 hours each", undefined, { morePhotos: [at("ribbed")] }),
    p("Glass candles, set of three", "trio", "Candles", 76, GIFT, "One of each colour, in a box with straw. Take the wooden bar off before you light them.", "Soy wax, recycled glass", "Burns for 45 hours each", undefined, { soldOut: true }),
    p("Soy wax", "wax", "Wax and scent", 19, FIRST, "One kilogram makes five or six candles. Choose the larger bag for a batch of 25 to 30.", "Soy", "1 kg or 5 kg", ["Weight", ["1 kg", "5 kg"]], { choicePrices: { "5 kg": 95 } }),
    p("Scent oil, 30 ml", "oil", "Wax and scent", 14, FIRST, "Enough for 500 g of wax. Adding more doesn't make it stronger, it just makes it smoke.", "Oils in a glass bottle", "30 ml", ["Scent", ["Fig", "Cedar", "Orange"]]),
    p("Cotton wicks, pack of 20", "cotton-wick", "Wicks", 8, REFILL, "Ready waxed, with a metal foot. For anything up to 8 cm wide.", "Cotton, tin", "20 cm long"),
    p("Wick bars, pack of 10", "bars", "Wicks", 6, FIRST, "They hold the wick straight while the wax sets. A pencil does the same job, but it rolls.", "Birch", "11 cm long"),
    p("Clear tumbler", "tumbler", "Glasses and tools", 7, FIRST, "Recycled glass that can take hot wax. Holds 220 g.", "Recycled glass", "9 cm tall"),
    p("Rose tumbler", "rose-tumbler", "Glasses and tools", 8, REFILL, "The colour is in the glass, so it won't scratch off.", "Recycled glass", "9 cm tall"),
    p("Pouring pan", "pot", "Glasses and tools", 26, FIRST, "Small, with a lip that doesn't drip. Don't use it for milk afterwards.", "Steel", "900 ml"),
    p("Wick pliers", "cutters", "Glasses and tools", 15, REFILL, "For pinching the metal foot shut and cutting the wick short.", "Steel, rubber grips", "14 cm long"),
    p("Log trivet", "coaster", "Glasses and tools", 18, TABLE, "Slices of cedar, pinned together. Put the hot pan on it, or six candles.", "Cedar", "22 cm wide"),
    p("First candle box", "kit", "Glasses and tools", 58, FIRST, "Pour two candles in about an hour. The box includes soy wax, two tumblers, wicks, wick bars, your choice of scent and a troubleshooting card.", "Soy wax, glass, cotton, birch", "Makes two candles", ["Scent", ["Fig", "Cedar", "Orange"]]),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["juniper-slow-season", "Glazed cup candle", "This week"], ["juniper-slow-season", "Glass candles, set of three", "This week"], ["starter-workshop", "Ribbed mug", "This week"], ["juniper-slow-season", "Glass candle", "This week"], ["starter-toolroom", "Echeveria", "This week"],
    ["juniper-slow-season", "Log trivet", "At home"], ["starter-homeware", "Ribbed carafe", "At home"], ["starter-homeware", "Tall vase", "At home"], ["starter-toolroom", "Seagrass basket", "At home"], ["starter-toolroom", "Terracotta pot", "At home"],
    ["juniper-slow-season", "Dark cups, set of three", "To give"], ["starter-workshop", "Speckled cup", "To give"], ["starter-salon", "Fig room diffuser", "To give"], ["starter-salon", "Travel set, three bottles", "To give"],
    ["juniper-slow-season", "First candle box", "Make your own"], ["juniper-slow-season", "Soy wax", "Make your own"], ["starter-toolroom", "Seedling tools, set of three", "Make your own"], ["starter-workshop", "Student tool set", "Make your own"],
  ],
  pages: {
    heroPage: [
      { type: "CollectionListSection", settings: {"design": "wide", "title": "Take it home, or make your own", "paddingTop": 40, "mobilePaddingTop": 22, "columns": 2, "photoShape": "4:3", "align": "center", "items": [{"title": "Shop ready-made", "subtitle": "Cups, vases, candles and more", "linkUrl": "/collections/at-home", "imageUrl": "/starters/wabash/clear/shelf.webp"}, {"title": "Shop for making", "subtitle": "Boxes and tools to start with", "linkUrl": "/collections/make-your-own", "imageUrl": "/starters/tarlow/kit.jpg"}]} },
      plainRow("New this week", "All of this week", "/collections/this-week", {"productSource": "category", "productCategory": "This week", "productLimit": 4, "columnsDesktop": 4, "imageAspectRatio": "4:5", "headingSize": 36}),
      { type: "MulticolumnSection", settings: {"title": "Four easy ways in", "cardStyle": "plain", "photoShape": "4:5", "columns": 4, "align": "left", "mobileColumns": 2, "headingSize": 36, "items": [{"imageUrl": "/starters/wabash/clear/cups.webp", "imageAlt": "A drawing of three spotted cups", "title": "Pick something", "body": "Start with what's new. It changes most weeks.", "linkText": "See this week", "linkUrl": "/collections/this-week"}, {"imageUrl": "/starters/tarlow/trio.jpg", "imageAlt": "A drawing of three candles in a box", "title": "Make it a present", "body": "We wrap it and add your note.", "linkText": "See presents", "linkUrl": "/collections/to-give"}, {"imageUrl": "/starters/tilbrook/clear/table.webp", "imageAlt": "A drawing of a jug and bowls on a small table", "title": "Give it a place", "body": "Things that earn their spot at home.", "linkText": "See for home", "linkUrl": "/collections/at-home"}, {"imageUrl": "/starters/wabash/clear/tools.webp", "imageAlt": "A drawing of hand tools standing in a blue pot", "title": "Have a go yourself", "body": "Everything you need to try it, in one place.", "linkText": "See for making", "linkUrl": "/collections/make-your-own"}]} },
      plainRow("At home", "All for the home", "/collections/at-home", {"productSource": "category", "productCategory": "At home", "productLimit": 5, "columnsDesktop": 5, "imageAspectRatio": "4:5", "headingSize": 36, "productLimitMobile": 4}),
      { type: "ImageWithTextSection", settings: {"design": "edge", "layout": "image-right", "eyebrow": "", "title": "Spend a Saturday with us", "body": "Small group classes, two hours, $65 per person. Ask which Saturdays are free.", "ctaText": "Ask about a class", "ctaUrl": "/page/contact", "imageUrl": "/starters/wabash/clear/class.webp", "imageAlt": "A drawing of someone in an apron teaching beside a blackboard"} },
      { type: "FAQSection", settings: {"layout": "ruled", "title": "Things people ask", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Do you wrap presents?", "answer": "Yes, for free. Add your note at checkout and we tuck it in."}, {"question": "Can I collect instead?", "answer": "Yes. Choose collection and we'll write when it's ready."}, {"question": "What if something arrives damaged?", "answer": "Send us a photo and we'll sort it out the same day."}, {"question": "Can you order something in for me?", "answer": "Often. Ask us and we'll tell you how long it takes."}], "headingSize": 36} },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 620, "photoHeightPhone": 280, "items": [{"title": "", "imageUrl": "/starters/tilbrook/clear/shelfwide.webp", "alt": "A drawing of shelves of cups, bowls and a teapot"}], "paddingTop": 0, "paddingBottom": 0} },
      { type: "PageContentSection", settings: {"design": "story", "titleOverride": "It started at a Saturday table", "showTitle": true, "showBody": true, "titleBeside": true, "bodyRows": "lines", "rowHeads": "plain"} },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: {"layout": "photo", "title": "Ask us anything", "subtitle": "Tell us what you're looking for and send a photo if it helps. We answer the same day we're open.", "buttonLabel": "Send message", "showPhone": false, "showSubject": false, "note": "12 Mill Street. Wednesday to Saturday, 11 to 5.", "imageUrl": "/starters/wabash/clear/pair.webp", "imageAlt": "A drawing of two people in aprons"} },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: {"design": "half", "titleOverride": "Delivery and returns", "showTitle": true, "showBody": true, "imageUrl": "/starters/tarlow/kit.jpg", "imageAlt": "A drawing of a wooden box of things", "bodyRows": "lines", "rowHeads": "plain"} },
    ],
  },
  menus: {
    footerPhotoUrl: at("scissors"),
    regions: { productReviewsVisible: false },
    navOneList: true, navOrder: ["shop", "menu:home", "menu:make", "page:demo-about", "menu:delivery", "page:demo-contact"],
    menus: {
      header: [
        { id: "home", label: "At home", type: "url", value: "/collections/at-home" },
        { id: "make", label: "Make your own", type: "url", value: "/collections/make-your-own" },
        { id: "delivery", label: "Delivery", type: "page", value: "shipping-returns" },
      ],
    },
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "CollectionListSection", settings: {"design": "wide", "title": "Come on your own, or bring someone", "paddingTop": 40, "mobilePaddingTop": 22, "columns": 2, "photoShape": "4:3", "align": "center", "items": [{"title": "Just me", "subtitle": "One to one, at your pace", "linkUrl": "/book", "imageUrl": "/starters/wabash/clear/teacher.webp"}, {"title": "With others", "subtitle": "A small group round one table", "linkUrl": "/book", "imageUrl": "/starters/wabash/clear/pair.webp"}]} },
        { type: "ServiceMenuSection", settings: {"design": "left", "eyebrow": "", "align": "left", "title": "What you can book"} },
        { type: "MulticolumnSection", settings: {"title": "How a visit goes", "cardStyle": "plain", "photoShape": "4:5", "columns": 4, "align": "left", "mobileColumns": 2, "headingSize": 36, "items": [{"imageUrl": "/starters/palmerston/clear/room.webp", "imageAlt": "A drawing of two pink armchairs and a lamp", "title": "Arrive", "body": "Come a few minutes early and settle in."}, {"imageUrl": "/starters/wabash/clear/class.webp", "imageAlt": "A drawing of someone teaching beside a blackboard", "title": "Hear the plan", "body": "We say what we'll do, and you say what you'd like."}, {"imageUrl": "/starters/rushton/clear/measure.webp", "imageAlt": "A drawing of a person holding a tape measure", "title": "Get to it", "body": "Take your time. Questions are welcome."}, {"imageUrl": "/starters/wabash/clear/pair.webp", "imageAlt": "A drawing of two people in aprons", "title": "Come back", "body": "Book your next one before you go, if you like."}]} },
        { type: "BookTimeSection", settings: {"design": "photos", "eyebrow": "", "align": "left"} },
        { type: "ImageWithTextSection", settings: {"design": "edge", "layout": "image-right", "eyebrow": "", "title": "Saturdays are for groups", "body": "Two hours and six places. Come on your own, or bring five others.", "ctaText": "Book a place", "ctaUrl": "/book", "imageUrl": "/starters/wabash/clear/class.webp", "imageAlt": "A drawing of someone in an apron teaching beside a blackboard"} },
        { type: "BookingHoursSection", settings: {"design": "plain", "eyebrow": "", "align": "left"} },
        { type: "FAQSection", settings: {"layout": "ruled", "title": "Before you book", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Can I change my time?", "answer": "Yes. Use the link in your confirmation, up to a day before."}, {"question": "Do I need to know anything first?", "answer": "No. We start from the beginning if you'd like."}, {"question": "Is it all right to book for someone else?", "answer": "Yes. Put their name in the notes."}, {"question": "Where do I go?", "answer": "12 Mill Street. The address is in your confirmation too."}], "headingSize": 36} },
      ],
      "page:about": [
        { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 620, "photoHeightPhone": 280, "items": [{"title": "", "imageUrl": "/starters/wabash/clear/opening.webp", "alt": "A drawing of a person in an apron between two large pots"}], "paddingTop": 0, "paddingBottom": 0} },
        { type: "PageContentSection", settings: {"design": "story", "titleOverride": "It started at a Saturday table", "showTitle": true, "showBody": true, "titleBeside": true, "bodyRows": "lines", "rowHeads": "plain"} },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "card", pageGrid: true, pageGridRow: 36, phoneMenuFooterColours: true, phoneMenuLinkSize: 32, pdpQtyBesideCta: true, pageTitleUppercase: false, blockColor: "#8fdad5", linkColorHover: "#14302f", hideNewsletter: false, footerSignup: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: true, showQuickView: true, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "600", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, productDetailsLayout: "sections", pdpDescriptionFirst: true, pdpDeliveryLine: true, pdpDeliveryLink: "/page/shipping-returns", pdpTitleSize: 46, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 44, pageTitleSizePx: 66, pageTitleSizePxMobile: 40, catalogHeadingSize: 54, catalogHeadingSizeMobile: 34, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.4, wordmarkWeight: "500", announcementBg: "#8fdad5", announcementColor: "#14302f", buttonRadius: 0,
    pageGridSide: 40, pageGridGap: 20, pageGridSpace: 112, footerPictureSide: "right", productImageLayout: "grid", utilityPagesDesign: "open" },
};
