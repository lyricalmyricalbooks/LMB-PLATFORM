// Slow Season: candles, and what you need to make them (sample brand Tarlow). Rebuilt on 23 December 2026 with two real candle
// making shoots. White, deep green words and the turquoise of the glazed cups. It opens with two doors: buy one, or make one.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/tarlow/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, burns: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Good for": burns }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const TABLE = "A dinner table", GIFT = "A present", FIRST = "A first candle", REFILL = "Regular makers";

export const TARLOW: Recipe = {
  id: "juniper-slow-season", name: "Slow Season", brand: "Tarlow",
  mood: "For makers and craft shops: two big photos that send shoppers two ways, then your products and how to use them",
  bestFor: ["Candles and scent", "Craft supplies", "Makers who also teach"],
  colours: { paper: "#f1f9f8", ink: "#14302f", soft: "#e0efed", muted: "#526665", line: "#d0dcdb", accent: "#0d6462", onAccent: "#ffffff", footer: "#8fdad5", onFooter: "#14302f", footerMuted: "#204b49" },
  fonts: { heading: "Newsreader", headingWeight: 500, body: "Manrope" },
  frame: { header: ["centered"], product: ["quiet"], card: ["caption"], shop: ["ruled"], footer: ["picture"], bag: ["corner"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Free delivery over $80", shopHeading: "Candles and supplies", shopIntro: "",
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
  pages: {
    heroPage: [
      { type: "CollectionListSection", settings: { design: "wide", title: "Buy a candle, or make one", paddingTop: 40, mobilePaddingTop: 22, columns: 2, photoShape: "4:3", align: "center", items: [
        { title: "Shop candles", subtitle: "Glass and stoneware from $28", linkUrl: "/collections/candles", imageUrl: at("buy") }, { title: "Shop the candle kit", subtitle: "Makes two scented candles for $58", linkUrl: "/books/first-candle-box", imageUrl: at("make") } ] } },
      plainRow("Hand-poured candles", "All candles", "/collections/candles", { headingSize: 36, productSource: "category", productCategory: "Candles", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "MulticolumnSection", settings: { title: "Make your first candle", cardStyle: "plain", photoShape: "4:5", columns: 4, align: "left", mobileColumns: 2, headingSize: 36, items: [
        { imageUrl: at("melt"), imageAlt: "A drawing of a small steel pan of melting wax", title: "Melt the wax", body: "Put the small pan in a big one of hot water. Ten minutes.", linkText: "Shop wax", linkUrl: "/books/soy-wax" },
        { imageUrl: at("oil-2"), imageAlt: "A drawing of two bottles of scent oil", title: "Add the scent", body: "Wait until it's stopped steaming, then stir for a full minute.", linkText: "Shop scent", linkUrl: "/books/scent-oil-30-ml" },
        { imageUrl: at("wick-step"), imageAlt: "A drawing of three wicks standing on a wooden bar", title: "Stand the wick up", body: "A drop of wax under the foot holds it. Use a bar across the top.", linkText: "Shop wicks", linkUrl: "/collections/wicks" },
        { imageUrl: at("pour"), imageAlt: "A drawing of melted wax being poured from a jug into a glass", title: "Pour, then leave it", body: "Overnight is best. If it cracks, pour a thin layer on top.", linkText: "Shop glasses", linkUrl: "/collections/glasses-and-tools" } ] } },
      plainRow("Glasses and tools", "All glasses and tools", "/collections/glasses-and-tools", { headingSize: 36, productSource: "category", productCategory: "Glasses and tools", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "4:5" }),
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-right", eyebrow: "", title: "Make three candles on a Saturday", body: "Two hours, six seats, $65 per person. You take home everything you pour.", ctaText: "Ask about a class", ctaUrl: "/page/contact", imageUrl: at("wide"), imageAlt: "A drawing of four lit candles on a mint background" } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 36, title: "Things people ask", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Why is there a dip round the wick?", answer: "The first burn was too short. Next time let it melt right to the edge, which takes about two hours." },
        { question: "How much scent do I add?", answer: "30 ml to 500 g of wax. Weigh both. Guessing is how you get a candle that won't stay lit." },
        { question: "Can I burn one all evening?", answer: "Four hours is the limit. Then blow it out, let it cool and trim the wick to half a centimetre." },
        { question: "Do you refill empty cups?", answer: "Yes, for $16, if you bring it to the shop clean." } ] } },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 620, photoHeightPhone: 280, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: at("wide"), alt: "A drawing of four lit candles on a mint background" }] } },
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Twelve candles for a wedding", showTitle: true, showBody: true, titleBeside: true, bodyRows: "lines", rowHeads: "plain" } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Ask us, or join a class", subtitle: "Tell us what happened to your candle and send a photo if you can. We've probably done the same thing ourselves.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "12 Mill Street. Wednesday to Saturday, 11 to 5.", imageUrl: at("pour"), imageAlt: "A drawing of melted wax being poured from a jug into a glass" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("kit"), imageAlt: "A drawing of a candle kit in a wooden box", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  menus: {
    footerPhotoUrl: at("scissors"),
    regions: { productReviewsVisible: false },
    navOneList: true, navOrder: ["shop", "menu:candles", "menu:kit", "page:demo-about", "menu:delivery", "page:demo-contact"],
    menus: {
      header: [
        { id: "candles", label: "Candles", type: "url", value: "/collections/candles" },
        { id: "kit", label: "Candle kit", type: "url", value: "/books/first-candle-box" },
        { id: "delivery", label: "Delivery", type: "page", value: "shipping-returns" },
      ],
    },
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, cartDrawerDesign: "card", pageGrid: true, pageGridRow: 36, phoneMenuFooterColours: true, phoneMenuLinkSize: 32, pdpQtyBesideCta: true, pageTitleUppercase: false, blockColor: "#8fdad5", linkColorHover: "#14302f", hideNewsletter: false, footerSignup: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: true, showQuickView: true, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "600", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, productDetailsLayout: "sections", pdpDescriptionFirst: true, pdpDeliveryLine: true, pdpDeliveryLink: "/page/shipping-returns", pdpTitleSize: 46, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 44, pageTitleSizePx: 66, pageTitleSizePxMobile: 40, catalogHeadingSize: 54, catalogHeadingSizeMobile: 34, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.4, wordmarkWeight: "500", announcementBg: "#8fdad5", announcementColor: "#14302f", buttonRadius: 0,
    pageGridSide: 40, pageGridGap: 20, pageGridSpace: 112, footerPictureSide: "right", productImageLayout: "grid", utilityPagesDesign: "open" },
};
