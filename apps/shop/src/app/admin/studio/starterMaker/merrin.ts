// Duo (sample brand Merrin), 29 December 2026: every screen is two equal halves, a picture or a colour on one side and a ruled list
// on the other, from the first screen to the thank-you page (features/site/halfLayout.ts). The idea is in how the page is built,
// whatever the pictures show (docs/agent-notes/studio/2026-12-29-four-starters.md).
import type { Recipe } from "./starterMaker";
const at = (n: string) => `/starters/merrin/${n}.webp`;
const CLASSES = "Classes", MUGS = "Mugs", BOWLS = "Bowls", VASES = "Vases", JUGS = "Jugs";
const p = (title: string, file: string, category: string, price: number, size: string, facts: [string, string][], description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], description, dimensions: size,
  detailRows: [...facts.map(([label, value], i) => ({ key: `custom:f${i}`, label, value })), { key: "specEdition", hidden: true }, { key: "specMaterial", label: "", value: "", hidden: true }, { key: "specDimensions", label: "Size", value: size, hidden: category === CLASSES }], ...more,
});
const day = (...values: string[]) => ({ options: [{ name: "Evening", values }] });
const glaze = { options: [{ name: "Glaze", values: ["Clear", "Oatmeal", "Blue"] }] };

export const MERRIN: Recipe = {
  id: "starter-duo", name: "Duo", brand: "Merrin",
  mood: "Every screen is two halves: a picture or a colour on one side, a plain list on the other",
  bestFor: ["A short range that's quick to read", "Selling things and evenings side by side", "One good photo per page"],
  colours: { paper: "#fefefe", ink: "#1c2523", soft: "#eef1ef", muted: "#59605c", line: "#1c2523", accent: "#1c2523", onAccent: "#ffffff", footer: "#24302d", onFooter: "#ffffff", footerMuted: "#dfe6e2" },
  fonts: { heading: "Libre Franklin", headingWeight: 600, body: "Libre Franklin" },
  frame: { header: ["dock"], product: ["halves"], card: ["caption", "line"], shop: ["halves"], footer: ["picture"], bag: ["full"] },
  shape: { corners: 0, photo: "4:5", columns: 1 },
  notice: "", shopHeading: "Everything", shopIntro: "",
  products: [
    p("Two hours on the wheel", "wheel", CLASSES, 85, "18:30 to 20:30", [["Wear", "Anything you can wash. Clay comes out of everything except suede."], ["Nails", "Short ones help."], ["Your pots", "Fired, glazed and ready about three weeks later."], ["Can't make it", "Move your place up to two days before."]], "Two hours, two pots. Clay, an apron and both firings are in the price.", { ...day("Tuesday", "Thursday", "Friday"), goesWith: ["Handles and spouts", "Three stacked mugs", "Wide clay vase"], details: { "Good for": "An evening out" } }),
    p("Three stacked mugs", "stack", MUGS, 78, "300 ml each", [["They stack", "Three high. Four is asking for it."], ["Dishwasher", "Yes. The clay doesn't mind."]], "Terracotta, dipped twice at the rim. Sold as three because one always goes missing.", { ...glaze, goesWith: ["Red mug", "Clay teapot", "Two hours on the wheel"], details: { "Good for": "Drinks" } }),
    p("Nest of four bowls", "nest", BOWLS, 112, "12 to 21 cm wide", [["Goes in the oven", "Up to 220 degrees."], ["The rims", "Blue, oat, blue, oat. Any order works."]], "They sit inside each other and take up the space of one.", { goesWith: ["Yellow sun plate", "Dotted bowls", "Blue-rim jug"], details: { "Good for": "Food" } }),
    p("Wide clay vase", "wide", VASES, 64, "24 cm high", [["Holds water", "Glazed inside, bare outside."], ["Best with", "Branches. The neck keeps them standing."]], "Wide at the bottom, so it stays up when the cat walks past.", { goesWith: ["Round blue vase", "Woven pot", "Two hours on the wheel"], details: { "Good for": "Flowers" } }),
    p("Handles and spouts", "spouts", CLASSES, 95, "18:30 to 21:00", [["You should know", "Come after a first evening on the wheel."], ["What you make", "One mug and one jug. Both have to pour."]], "The evening where a cup becomes a mug.", { ...day("Wednesday"), goesWith: ["Two hours on the wheel", "Blue-rim jug", "Red mug"], details: { "Good for": "An evening out" } }),
    p("Blue-rim jug", "jug", JUGS, 58, "1.2 litres", [["It pours", "Without the drip down the front."], ["Dishwasher", "Yes, on the bottom shelf."]], "For milk, water or the flowers you didn't plan on.", { goesWith: ["Clay teapot", "Three stacked mugs", "Nest of four bowls"], details: { "Good for": "Drinks" } }),
    p("Red mug", "redmug", MUGS, 28, "350 ml", [["The red", "Two coats. It took us a year to get right."], ["Dishwasher", "Yes."]], "The one people pick up first.", { goesWith: ["Picture mug", "Half-dipped pair", "Clay teapot"], details: { "Good for": "Drinks" } }),
    p("Yellow sun plate", "sun", BOWLS, 46, "26 cm wide", [["By hand", "The rays are painted one at a time, so no two match."], ["For food", "Yes. It would be a waste not to."]], "Breakfast looks better on it. We've checked.", { goesWith: ["Nest of four bowls", "Picture mug", "Blue-rim jug"], details: { "Good for": "Food" } }),
    p("Round blue vase", "round", VASES, 52, "18 cm high", [["Holds water", "Glazed inside and out."], ["Best with", "Three stems. Five if they're thin."]], "Round, blue and hard to knock over.", { goesWith: ["Wide clay vase", "Woven pot", "Blue-rim jug"], details: { "Good for": "Flowers" } }),
    p("Half-dipped pair", "pair", MUGS, 54, "250 ml each", [["The dip", "One in clay, one in ink blue."], ["Dishwasher", "Yes."]], "Two mugs that were plain until lunchtime.", { goesWith: ["Three stacked mugs", "Red mug", "Clay teapot"], details: { "Good for": "Drinks" } }),
    p("Clay teapot", "teapot", JUGS, 88, "Pours four cups", [["The lid", "Stays on when you pour."], ["Inside", "Glazed, so last week's tea doesn't come back."]], "It took nine tries to get this spout.", { goesWith: ["Three stacked mugs", "Half-dipped pair", "Blue-rim jug"], details: { "Good for": "Drinks" } }),
    p("Glaze night", "glazenight", CLASSES, 45, "18:30 to 20:00", [["Bring", "A pot from an earlier evening."], ["The colours", "Eleven buckets. They all look grey until they're fired."]], "Ninety minutes, eleven buckets and a lot of drips.", { ...day("Monday"), soldOut: true, goesWith: ["Two hours on the wheel", "Handles and spouts"], details: { "Good for": "An evening out" } }),
    p("Dotted bowls", "dotted", BOWLS, 62, "14 cm wide, two", [["The dots", "Pressed in with the end of a pencil."], ["Dishwasher", "Yes."]], "A pair for soup, or for one person who likes soup.", { goesWith: ["Nest of four bowls", "Yellow sun plate", "Three stacked mugs"], details: { "Good for": "Food" } }),
    p("Woven pot", "woven", VASES, 74, "28 cm high", [["For a plant", "There's a hole in the bottom and a saucer in the box."], ["Outside", "Fine until it freezes."]], "Clay pretending to be a basket.", { goesWith: ["Wide clay vase", "Round blue vase"], details: { "Good for": "Plants" } }),
    p("Picture mug", "picture", MUGS, 34, "400 ml", [["The picture", "The hill we can see from the window, on a good day."], ["Dishwasher", "Yes."]], "A small view, and a lot of coffee.", { goesWith: ["Red mug", "Yellow sun plate", "Clay teapot"], details: { "Good for": "Drinks" } }),
  ],
  // Sold as any shop: some of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-duo", "Two hours on the wheel", "Evenings"], ["starter-duo", "Glaze night", "Evenings"],
    ["starter-duo", "Red mug", "At the table"], ["starter-duo", "Nest of four bowls", "At the table"], ["starter-duo", "Clay teapot", "At the table"], ["starter-duo", "Yellow sun plate", "At the table"],
    ["juniper-catalogue", "Large notebook, blue", "At the desk"], ["juniper-catalogue", "Pencils, pack of 6", "At the desk"], ["juniper-catalogue", "Black ink, 30 ml", "At the desk"], ["juniper-catalogue", "Sketchbook, green", "At the desk"],
    ["starter-duo", "Picture mug", "To give"], ["starter-duo", "Woven pot", "To give"], ["starter-duo", "Wide clay vase", "To give"], ["aurel-editorial", "Mini bag, orange", "To give"], ["aurel-editorial", "Phone pouch, pink", "To give"], ["aurel-editorial", "Bottle vase, blue", "To give"],
  ],
  pages: {
    heroPage: [
      { type: "ProductShowcaseGridSection", settings: { gridStyle: "halves", title: "Things to take home, and time to spend with us", note: "", leadImageUrl: at("teachers"), leadImageUrl__focalX: 50, leadImageAlt: "A drawing of two people in aprons, one holding a jug", linkText: "See everything", linkUrl: "/collections/all", productSource: "manual", productSort: "picked", manualSlugs: "two-hours-on-the-wheel, red-mug, large-notebook-blue, wide-clay-vase, mini-bag-orange", productLimit: 5, overlayOpacity: 0 } },
      { type: "MulticolumnSection", settings: { cardStyle: "halves", leadSide: "right", title: "How it works", subtitle: "", imageUrl: "/starters/tarlow/kit.jpg", imageAlt: "A drawing of a gift box", items: [
        { title: "Choose", body: "Pick what you like, or a time to come in." }, { title: "Pay", body: "Pay here and we write to say we have it." }, { title: "We get ready", body: "We put it together and tell you when it is done." }, { title: "Yours", body: "Collect it, or have it sent to you." },
      ] } },
      { type: "MulticolumnSection", settings: { cardStyle: "halves", title: "Who you'll meet", subtitle: "", imageUrl: at("teacher"), imageAlt: "A drawing of someone in a clay-coloured apron", items: [
        { title: "Joan", body: "Here Tuesdays and Thursdays. Ask Joan anything." }, { title: "Isla", body: "Looks after orders and writes back fast." }, { title: "Amir", body: "Opens up in the morning and locks up at night." },
      ] } },
      { type: "ProductShowcaseGridSection", settings: { gridStyle: "halves", leadSide: "right", title: "New this month", note: "", linkText: "", productSource: "manual", productSort: "picked", manualSlugs: "picture-mug, clay-teapot, yellow-sun-plate, woven-pot, phone-pouch-pink", productCategory: "To give", productLimit: 5, overlayOpacity: 0 } },
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: ["Evenings", "At the table", "At the desk", "To give"],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    regions: { productReviewsVisible: false },
    footerPhotoUrl: "/starters/tilbrook/clear/shelfwide.webp", navOneList: true, navOrder: ["shop", "menu:evenings", "page:about"],
    menus: {
      header: [{ id: "evenings", label: "Evenings", type: "url", value: "/collections/evenings" }],
      footer: [
        { id: "footer-shop", label: "Everything", type: "url", value: "/collections/all", footerGroup: "explore" }, { id: "footer-page-demo-about", label: "About", type: "page", value: "about", footerGroup: "explore" }, { id: "footer-page-demo-contact", label: "Contact", type: "page", value: "contact", footerGroup: "explore" },
        { id: "footer-page-demo-shipping-returns", label: "Delivery and returns", type: "page", value: "shipping-returns", footerGroup: "help" }, { id: "footer-track", label: "Track order", type: "url", value: "/track", footerGroup: "help" },
      ],
    },
    footerGroups: [{ id: "explore", heading: "" }, { id: "help", heading: "" }],
  },
  bookings: {
    notice: "",
    pages: {
      heroPage: [
        { type: "MulticolumnSection", settings: { cardStyle: "halves", title: "Come in and spend an hour with us", subtitle: "Pick a time online. We do the rest.", imageUrl: at("teachers"), imageAlt: "A drawing of two people in aprons, one holding a jug", items: [
          { title: "Pick a time", body: "Choose what you want and when suits you." }, { title: "Get a reminder", body: "We write to you before the day." }, { title: "Come in", body: "Everything is ready when you arrive." },
        ] } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "MulticolumnSection", settings: { cardStyle: "halves", leadSide: "right", title: "Who you'll meet", subtitle: "", imageUrl: at("teacher"), imageAlt: "A drawing of someone in a clay-coloured apron", items: [
          { title: "Joan", body: "Here Tuesdays and Thursdays. Ask Joan anything." }, { title: "Isla", body: "Looks after bookings and writes back fast." }, { title: "Amir", body: "Opens up in the morning and locks up at night." },
        ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "Do I need to bring anything?", answer: "No. Just yourself." }, { question: "Can someone else come instead of me?", answer: "Yes. Tell us their name in the notes." } ] } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoSide: "left", titleOverride: "A long room and a kettle", showTitle: true, showBody: true, imageUrl: at("three"), imageAlt: "A drawing of someone laughing, in a red shirt and brown apron" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
      ],
    },
  },
  extra: {
    bandColor1: "#f3c4b0", bandColor2: "#a7c6ff", bandColor3: "#f5cf4f", bandColor4: "#2a5f55",
    showQuickAdd: false, stickyHeader: false, headerOnPhoto: "dark", cardLine1: "size", catalogImageFit: "cover", productImageFit: "cover", sentenceWords: true, headingTracking: -0.04, wordmarkTracking: -0.03, wordmarkSize: 1.7, wordmarkSizePhone: 23, wordmarkWeight: 700, pageWidth: "full", baseFontSize: 17,
    pageGrid: true, pageGridSide: 40, pageGridSidePhone: 20, pageGridGap: 28, pageGridRow: 48, pageGridSpace: 80,
    pageTitleSizePx: 62, pageTitleSizePxMobile: 42, pageTitleWeight: "600", pageTextWidthPx: 640, pageBodySize: "lg", pageShowEyebrow: false, pageShowRule: false, utilityPagesDesign: "open",
    hideHeaderLine: true, headerActionsAsWords: true, headerWordsSize: 16, hideHeaderAccount: true, phoneHeaderBagOnly: true, navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, navGap: 26, navPlacement: "inline", headerPlaces: { left: ["logo"], middle: [], right: ["links", "search", "bag"], below: [] }, headerRowHeight: 84,
    mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuLinkSize: 40,
    catalogHeadingSize: 62, catalogHeadingSizeMobile: 42, showCollectionMeta: false, showCatalogControls: false, showShopFilterBar: false, showCategoryChips: true,
    cardTitleSize: 20, cardTitleWeight: "600", cardPriceSize: 17, cardPriceWeight: "600", showCardCreator: false, showQuickView: false, showCardWishlist: false,
    productDetailsLayout: "sections", productDetailsLayoutPhone: "accordions", pdpDescriptionFirst: true, pdpTitleSize: 62, pdpTitleSizeMobile: 42, pdpPriceSize: 26, pdpDescSize: 20, pdpMetaSize: 16, pdpThumbPosition: "hidden", pdpPhotoDots: "never", showQtyStepper: false, pdpChipRows: true, pdpButtonPrice: true, pdpDetailLines: "thin",
    pdpStickyBar: false, showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false, pdpShowTag: false, relatedLook: "halves", relatedLimit: 3, buttonIcons: false,
    hideFooterBrand: true, footerGiantSize: 92, showFooterAccentLine: false, hideNewsletter: true, footerTextSize: 16, footerPaddingY: 64, footerPaddingYMobile: 44, showPaymentBadges: false, showSocialInFooter: false, showFooterDividers: false, showFooterLegalHeading: false,
    accountPage: { pagePhotoPlace: "left", pagePhotoUrl: at("three"), pagePhotoAlt: "A drawing of someone laughing, in a red shirt and brown apron" },
    trackingPage: { pagePhotoPlace: "left", pagePhotoUrl: at("four"), pagePhotoAlt: "A drawing of someone in a clay-coloured apron" },
    wishlistPage: { pagePhotoPlace: "right", pagePhotoUrl: at("round"), pagePhotoAlt: "A drawing of a round blue vase with green leaves" },
    page404: { pagePhotoPlace: "left", pagePhotoUrl: at("spouts2"), pagePhotoAlt: "A drawing of a clay mug, close up" },
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large",
    cartDrawerDesign: "halves", checkoutLook: "halves", cartDrawerShowExpress: false, cartDrawerQtyStyle: "pill", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, showRecentlyViewed: false, buttonColor: "#1c2523", buttonTextColor: "#ffffff", buttonHoverBgColor: "#3a4744", buttonHoverTextColor: "#ffffff", buttonRadius: 999, pdpChipRadius: 0, pdpChipActiveBg: "#ffffff", pdpChipActiveText: "#1c2523",
  },
};
