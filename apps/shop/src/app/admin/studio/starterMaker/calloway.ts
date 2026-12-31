// Roster (sample brand Calloway), 29 December 2026: the shop is one big list. Every product is a line across the page, its name very
// large and its photo breaking out of the line (features/site/rowLayout.ts). The idea is in how the page is built: whatever the
// shop sells, and with or without photos (docs/agent-notes/studio/2026-12-29-four-starters.md).
import type { Recipe } from "./starterMaker";
const at = (n: string) => `/starters/calloway/${n}.webp`;
const BREAD = "Bread", BUNS = "Buns", TARTS = "Tarts", PANTRY = "Pantry";
const p = (title: string, file: string, category: string, price: number, size: string, inside: string, keeps: string, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], description, dimensions: size,
  detailRows: [{ key: "custom:inside", label: "Inside", value: inside }, { key: "custom:keeps", label: "Keeps", value: keeps }, { key: "specEdition", hidden: true }, { key: "specMaterial", label: "", value: "", hidden: true }, { key: "specDimensions", label: "Size", value: size }], ...more,
});
const cut = { kind: "clothing", options: [{ name: "Cut", values: ["Whole", "Sliced"] }] };

export const CALLOWAY: Recipe = {
  id: "starter-roster", name: "Roster", brand: "Calloway",
  mood: "One big list: every product is a line across the page, its name very large, its picture breaking out of the line",
  bestFor: ["A list people read from top to bottom", "Names worth reading out loud", "Shops with few photos, or none"],
  colours: { paper: "#b3241a", ink: "#fff4e0", soft: "#991b12", muted: "#ffe3c8", line: "#e06a50", accent: "#ffd25e", onAccent: "#5e120b", footer: "#b3241a", onFooter: "#fff4e0", footerMuted: "#ffe3c8" },
  fonts: { heading: "Young Serif", headingWeight: 400, body: "Nunito Sans" },
  frame: { header: ["tabs"], product: ["counter"], card: [""], shop: ["rows"], footer: ["ticket"], bag: ["page"] },
  shape: { corners: 0, photo: "4:5", columns: 3 },
  notice: "", shopHeading: "Everything", shopIntro: "",
  products: [
    p("Country sourdough", "country", BREAD, 9, "900 g", "Flour, water, salt. The starter is older than the shop.", "Four days in paper, cut side down. After that, toast.", "White and whole wheat, a dark crust, and a crumb open enough to lose butter in.", { ...cut, goesWith: ["Bread flour", "Seeded rye", "Apple soda"], details: { "Good for": "Toast" } }),
    p("Seeded rye", "rye", BREAD, 11, "1 kg", "Rye, sunflower, pumpkin and black sesame.", "A week, easily.", "Dense, dark and good for days. Slice it thin.", { ...cut, goesWith: ["Country sourdough", "Dark rye"], details: { "Good for": "Toast" } }),
    p("Sesame plait", "plait", BREAD, 12, "700 g", "Egg, honey, a lot of sesame.", "Two days. Then French toast.", "Soft all the way through, and it tears along the plait.", { goesWith: ["Chocolate babka", "Oat loaf"], details: { "Good for": "Breakfast" } }),
    p("Croissants", "croissants", BUNS, 18, "bag of 4", "Butter, folded in three times over two days.", "Today. Tomorrow with five minutes in the oven.", "Four in a bag, because nobody has ever wanted one.", { goesWith: ["Cinnamon knots", "Apple soda"], details: { "Good for": "Breakfast" } }),
    p("Cinnamon knots", "knots", BUNS, 24, "box of 6", "Cinnamon, brown sugar, orange peel.", "Two days in the box.", "Six knots, still sticky. The middle one is always gone first.", { goesWith: ["Croissants", "Chocolate babka"], details: { "Good for": "Breakfast" } }),
    p("Burnt cheesecake", "cheesecake", TARTS, 44, "serves 8", "Cream cheese, eggs, sugar. No crust.", "Three days in the fridge.", "Almost black on top and barely set in the middle. That's how it should look.", { goesWith: ["Lemon meringue", "Custard tart"], details: { "Good for": "After dinner" } }),
    p("Lemon meringue", "meringue", TARTS, 38, "serves 8", "Lemon curd under toasted meringue.", "Eat it the same day.", "The lemon is sharp on purpose, because the top isn't.", { goesWith: ["Custard tart", "Apple and rhubarb"], details: { "Good for": "After dinner" } }),
    p("Apple and rhubarb", "apple", TARTS, 7, "one slice", "Apples, rhubarb, brown butter.", "Two days, out of the fridge.", "Sold by the slice. Ask for the corner.", { goesWith: ["Custard tart", "Apple soda"], details: { "Good for": "After dinner" } }),
    p("Oat loaf", "oat", BREAD, 10, "800 g", "Porridge oats, soaked overnight.", "Five days.", "The one that toasts best. A little sweet, from the oats.", { ...cut, goesWith: ["Sesame plait", "Bread flour"], details: { "Good for": "Toast" } }),
    p("Chocolate babka", "babka", BUNS, 16, "600 g", "Dark chocolate and not much else.", "Three days, wrapped.", "Fridays only, and gone by eleven.", { soldOut: true, goesWith: ["Cinnamon knots", "Sesame plait"], details: { "Good for": "Breakfast" } }),
    p("Dark rye", "dark", BREAD, 11, "1 kg", "Rye, molasses, caraway.", "A week, easily.", "For smoked fish, or for anyone who finds the seeded one too light.", { ...cut, goesWith: ["Seeded rye", "Bread flour"], details: { "Good for": "Toast" } }),
    p("Custard tart", "custard", TARTS, 5, "one", "Eggs, cream, a scrape of nutmeg.", "Today.", "Still wobbling when it leaves the kitchen.", { goesWith: ["Apple and rhubarb", "Lemon meringue"], details: { "Good for": "After dinner" } }),
    p("Long loaf", "baguette", BREAD, 5, "50 cm", "Flour, water, salt, patience.", "Until dinner.", "Out of the oven at eight, twelve and four.", { goesWith: ["Country sourdough", "Apple soda"], details: { "Good for": "Dinner" } }),
    p("Bread flour", "flour", PANTRY, 11, "2 kg", "Strong white wheat, stone ground.", "Six months, somewhere dry.", "The flour we use for everything on this page.", { goesWith: ["Proving basket", "Country sourdough"], details: { "Good for": "Baking" } }),
    p("Proving basket", "basket", PANTRY, 28, "25 cm", "Cane, no lining.", "Longer than you will.", "Dust it well the first ten times. After that it looks after itself.", { goesWith: ["Bread flour", "Country sourdough"], details: { "Good for": "Baking" } }),
    p("Apple soda", "cider", PANTRY, 6, "750 ml", "Pressed apples and bubbles.", "A year closed, two days open.", "Not too sweet. It goes with everything here, tarts included.", { goesWith: ["Apple and rhubarb", "Croissants"], details: { "Good for": "Dinner" } }),
  ],
  // Sold as any shop: some of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-roster", "Country sourdough", "Latest"], ["starter-spectrum", "Mug", "Latest"], ["starter-tableau", "Wing chair", "Latest"], ["starter-mural", "Boots", "Latest"],
    ["starter-roster", "Croissants", "Regulars"], ["starter-roster", "Burnt cheesecake", "Regulars"], ["starter-spectrum", "Gathered bag", "Regulars"], ["starter-roster", "Proving basket", "Regulars"],
    ["starter-roster", "Chocolate babka", "Treats"], ["starter-roster", "Lemon meringue", "Treats"], ["starter-roster", "Apple soda", "Treats"], ["starter-spectrum", "Bud vase", "Treats"],
    ["starter-roster", "Cinnamon knots", "To give"], ["starter-spectrum", "Sun hat", "To give"], ["starter-tableau", "Floor lamp", "To give"], ["starter-mural", "Backpack", "To give"],
  ],
  pages: {
    heroPage: [
      { type: "ProductShowcaseGridSection", settings: { gridStyle: "rows", showBar: false, title: "", note: "Everything we have, in one list. Read it from the top.", linkText: "", productSource: "manual", productSort: "picked", manualSlugs: "country-sourdough, mug, wing-chair, croissants, gathered-bag, burnt-cheesecake, boots, lemon-meringue, cinnamon-knots", productLimit: 9, overlayOpacity: 0 } },
      { type: "MulticolumnSection", settings: { cardStyle: "notes", bgColor: "#ffd25e", headingColor: "#5e120b", bodyColor: "#5e120b", title: "When to find us", subtitle: "", columns: 4, align: "left", headingSize: 64, paddingTop: 80, paddingBottom: 56, mobilePaddingTop: 50, mobilePaddingBottom: 44, imageUrl: "/starters/hollin/lost.webp", imageAlt: "A drawing of someone in orange, waving", items: [
        { title: "Monday", body: "Closed. We rest." }, { title: "Tuesday to Thursday", body: "Open all day" }, { title: "Friday", body: "Open late" }, { title: "Saturday", body: "Mornings and afternoons" },
      ] } },
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: ["Latest", "Regulars", "Treats", "To give"],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    regions: { productReviewsVisible: false, searchPhotoImageFit: "contain", searchPhotoBorderWidth: 0 },
    navOneList: true, navOrder: ["shop"],
    menus: {
      header: [],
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
        { type: "ServiceMenuSection", settings: { eyebrow: "", align: "left", title: "Everything you can book", subtitle: "One list. Pick a line, then a time that suits you.", headingSize: 50 } },
        { type: "MulticolumnSection", settings: { cardStyle: "notes", bgColor: "#ffd25e", headingColor: "#5e120b", bodyColor: "#5e120b", title: "How booking works", subtitle: "", columns: 3, align: "left", headingSize: 64, paddingTop: 80, paddingBottom: 56, mobilePaddingTop: 50, mobilePaddingBottom: 44, imageUrl: "/starters/hollin/lost.webp", imageAlt: "A drawing of someone in orange, waving", items: [
          { title: "Pick a time", body: "Choose what you want and when." }, { title: "Get a reminder", body: "We write to you before the day." }, { title: "Come in", body: "Everything is ready when you arrive." },
        ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "Do I need to bring anything?", answer: "No. Just yourself." }, { question: "Can someone else come instead of me?", answer: "Yes. Tell us their name in the notes." } ] } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "A few people and one list", showTitle: true, showBody: true, imageUrl: "/starters/wabash/clear/pair.webp", imageAlt: "A drawing of two people in aprons" } },
        { type: "ServiceMenuSection", settings: { eyebrow: "", align: "left", title: "Start here", showDescription: false } },
      ],
    },
  },
  extra: {
    bandColor1: "#f6e6c4", bandColor2: "#ffd35c", bandColor3: "#eb9c44", bandColor4: "#f3b8a0", showHeaderHours: false,
    showQuickAdd: true, quickAddStyle: "round", cardLine1: "size", stickyHeader: false,
    catalogImageFit: "contain", productImageFit: "contain", photosNoBackdrop: true, sentenceWords: true, headingTracking: -0.02, wordmarkTracking: -0.01, wordmarkSize: 1.7, wordmarkSizePhone: 22, wordmarkWeight: 400, logoColor: "#fff4e0", surfaceRaisedColor: "#991b12", overlayColor: "#3a0a05", cartDrawerMuted: "#ffe3c8", dangerColor: "#ffdc85", successColor: "#c9f2d8", warningColor: "#ffd25e", lowInventoryColor: "#ffd25e", pageWidth: "full", baseFontSize: 17,
    pageGrid: true, pageGridSide: 44, pageGridSidePhone: 20, pageGridGap: 28, pageGridRow: 48, pageGridSpace: 88,
    pageTitleSizePx: 104, pageTitleSizePxMobile: 54, pageTitleWeight: "400", pageTextWidthPx: 640, pageBodySize: "lg", pageShowEyebrow: false, pageShowRule: false, utilityPagesDesign: "open",
    hideHeaderLine: true, headerActionsAsWords: true, headerWordsSize: 17, hideHeaderAccount: true, phoneHeaderBagOnly: true, navLinkSize: 17, navLinkWeight: "600", navLinkOpacity: 1, navGap: 28, navPlacement: "inline",
    mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuLinkSize: 52,
    catalogHeadingSize: 160, catalogHeadingSizeMobile: 76, showCollectionMeta: false, showCatalogControls: false, showShopFilterBar: false, showCategoryChips: false,
    cardTitleSize: 17, cardTitleWeight: "400", cardPriceSize: 17, cardPriceWeight: "400", showCardCreator: false, showQuickView: false, showCardWishlist: false,
    productDetailsLayout: "sections", productDetailsLayoutPhone: "accordions", pdpDescriptionFirst: true, pdpTitleSize: 206, pdpTitleSizeMobile: 68, pdpPriceSize: 44, pdpDescSize: 17, pdpMetaSize: 17, pdpThumbPosition: "hidden", showQtyStepper: true,
    pdpStickyBar: false, showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false, pdpShowTag: false, relatedLook: "rows", relatedLimit: 3,
    showFooterHours: true, showFooterAccentLine: false, hideNewsletter: true, footerTextSize: 17, footerPaddingY: 64, footerPaddingYMobile: 44, showPaymentBadges: false, showSocialInFooter: false, showFooterDividers: false, showFooterLegalHeading: false,
    cardPriceFont: "Young Serif",
    accountPage: { pagePhotoPlace: "right", pagePhotoUrl: "/starters/hollin/ruched2.webp", pagePhotoAlt: "A drawing of a yellow bag, close up" },
    trackingPage: { pagePhotoPlace: "right", pagePhotoUrl: "/starters/hollin/mug2.webp", pagePhotoAlt: "A drawing of a blue mug, close up" },
    wishlistPage: { pagePhotoPlace: "right", pagePhotoUrl: "/starters/hollin/budvase2.webp", pagePhotoAlt: "A drawing of a flower in a small vase" },
    page404: { pagePhotoPlace: "right", pagePhotoUrl: "/starters/hollin/lost.webp", pagePhotoAlt: "A drawing of someone in orange, waving" },
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large",
    cartDrawerDesign: "rows", checkoutLook: "rows", cartDrawerShowExpress: false, cartDrawerQtyStyle: "pill", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, showRecentlyViewed: false, buttonColor: "#ffd25e", buttonTextColor: "#5e120b", buttonHoverBgColor: "#ffe08c", buttonHoverTextColor: "#5e120b", buttonRadius: 999, pdpChipRadius: 999, pdpChipActiveBg: "#5e120b", pdpChipActiveText: "#ffd25e",
  },
};
