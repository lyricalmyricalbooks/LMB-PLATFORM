// Tableau (sample brand Ashdown), 29 December 2026: one wide picture at a time and everything in it is for sale; the products
// themselves stand in a room of plain colour, a wall and a floor (features/site/roomLayout.ts). The idea is in how the page is
// built, whatever the pictures show (docs/agent-notes/studio/2026-12-29-four-starters.md).
import type { Recipe } from "./starterMaker";
const at = (n: string) => `/starters/ashdown/${n}.webp`;
const SOFAS = "Sofas", CHAIRS = "Chairs", TABLES = "Tables", STORAGE = "Shelves and lamps";
const p = (title: string, file: string, category: string, price: number, size: string, facts: [string, string][], description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], description, dimensions: size,
  detailRows: [...facts.map(([label, value], i) => ({ key: `custom:f${i}`, label, value })), { key: "specEdition", hidden: true }, { key: "specMaterial", label: "", value: "", hidden: true }, { key: "specDimensions", label: "Size", value: size }], ...more,
});
const legs = { kind: "home", options: [{ name: "Legs", values: ["Walnut", "Black"] }] };
const seat = { kind: "home", options: [{ name: "Seat", values: ["Firm", "Soft"] }, { name: "Legs", values: ["Walnut", "Black"] }] };
const scene = (title: string, file: string, imageAlt: string, x: number, items: [string, number, number][]) => ({
  type: "ShoppablePhotoSection", settings: { layout: "scene", title, body: "", imageUrl: file.startsWith("/") ? file : at(file), imageUrl__focalX: x, imageAlt, items: items.map(([productSlug, dx, dy], i) => ({ id: `${file.split("/").pop()!.split(".")[0]}${i}`, productSlug, x: dx, y: dy })) },
});

export const ASHDOWN: Recipe = {
  id: "starter-tableau", name: "Tableau", brand: "Ashdown",
  mood: "One wide picture at a time, with everything in it for sale, and each product standing in a room of its own colour",
  bestFor: ["Pictures that show several things together", "Selling a whole look, not one piece", "Few words and large photos"],
  colours: { paper: "#fdfdfb", ink: "#1b2436", soft: "#eef0f3", muted: "#586173", line: "#d6dae1", accent: "#1b2436", onAccent: "#ffffff", footer: "#1b2436", onFooter: "#ffffff", footerMuted: "#c6ccd8" },
  fonts: { heading: "Outfit", headingWeight: 500, body: "DM Sans" },
  frame: { header: ["islands"], product: ["scene"], card: [""], shop: ["line"], footer: ["moving"], bag: ["full", "right"] },
  shape: { corners: 12, photo: "4:5", columns: 4 },
  notice: "", shopHeading: "Everything", shopIntro: "",
  products: [
    p("Bramley sofa", "sofa", SOFAS, 2890, "224 x 95 x 96 cm", [["Seats three", "Deep enough to lie down in if you're under 185 cm."], ["Through the door", "The legs come off. It needs a doorway of 74 cm."]], "Green velvet over a beech frame. It gets better where you sit most.", { ...seat, goesWith: ["Marble coffee table", "Tulip armchair", "Floor lamp", "Wing chair"], details: { Room: "Living room" } }),
    p("Tulip armchair", "coral", CHAIRS, 890, "84 x 78 x 80 cm", [["Sit sideways", "The arms are the right height for it."], ["The cover", "Unzips and washes at 30."]], "Small for an armchair, and brighter than you think you want.", { ...legs, goesWith: ["Bramley sofa", "Floor lamp", "Marble coffee table"], details: { Room: "Living room" } }),
    p("Pedestal table", "round", TABLES, 1980, "172 x 172 x 74 cm", [["Seats six", "Nobody gets a table leg."], ["The top", "Marble. Wipe up lemon and wine the same evening."]], "One leg in the middle, so there's always room for one more chair.", { goesWith: ["Leather dining chair", "Navy dining chair", "Three pendants"], details: { Room: "Dining room" } }),
    p("Open shelves", "shelves", STORAGE, 1190, "148 x 34 x 176 cm", [["Up in ten minutes", "No tools. Two people are better than one."], ["What it holds", "About 30 kg a shelf."]], "Oak and steel, open on both sides, so it can stand in the middle of a room.", { goesWith: ["Trestle desk", "Oatmeal armchair", "Floor lamp"], details: { Room: "Study" } }),
    p("Wing chair", "wing", CHAIRS, 1120, "102 x 90 x 100 cm", [["For reading", "The wings are there to fall asleep against."], ["The cover", "Heavy wool. It hides a lot."]], "Brick red, high in the back, and hard to get out of.", { ...legs, goesWith: ["Floor lamp", "Bramley sofa", "Open shelves"], details: { Room: "Living room" } }),
    p("Bramley two-seater", "twoseat", SOFAS, 2190, "160 x 92 x 95 cm", [["Seats two", "Three if they like each other."], ["Through the door", "The legs come off. It needs a doorway of 74 cm."]], "The short one, in taupe. It fits where the long one doesn't.", { ...seat, goesWith: ["Marble coffee table", "Oatmeal armchair", "Floor lamp"], details: { Room: "Living room" } }),
    p("Leather dining chair", "leather", CHAIRS, 420, "48 x 52 x 88 cm", [["The leather", "It marks. That's the idea."], ["Sold singly", "Buy the six you need, not the eight in a box."]], "Tan leather on a bent oak frame.", { goesWith: ["Pedestal table", "Navy dining chair", "Three pendants"], details: { Room: "Dining room" } }),
    p("Marble coffee table", "coffee", TABLES, 860, "130 x 60 x 36 cm", [["The top", "White marble, sealed. Use a coaster anyway."], ["How heavy", "38 kg. It stays where you put it."]], "Low, long and cold to the touch.", { goesWith: ["Bramley sofa", "Tulip armchair", "Floor lamp"], details: { Room: "Living room" } }),
    p("Floor lamp", "floorlamp", STORAGE, 460, "100 x 40 x 160 cm", [["The arm", "Turns all the way round."], ["The bulb", "Comes with a warm one that dims."]], "Leans over your shoulder without asking.", { goesWith: ["Wing chair", "Oatmeal armchair", "Bramley sofa"], details: { Room: "Living room" } }),
    p("Oatmeal armchair", "oatchair", CHAIRS, 1340, "98 x 90 x 83 cm", [["For an afternoon", "Wide enough to pull your feet up."], ["The cover", "Wool. A lint roller helps if you have a cat."]], "The plain one. Everyone ends up in it.", { ...legs, goesWith: ["Trestle desk", "Open shelves", "Floor lamp"], details: { Room: "Study" } }),
    p("Trestle desk", "desk", TABLES, 640, "135 x 60 x 84 cm", [["Three drawers", "The middle one locks."], ["The top", "Oiled oak. It takes a hot cup."]], "Room for a screen, a lamp and one elbow.", { goesWith: ["Open shelves", "Oatmeal armchair", "Floor lamp"], details: { Room: "Study" } }),
    p("Cane sideboard", "sideboard", STORAGE, 1460, "165 x 42 x 78 cm", [["Inside", "One shelf each side, and a hole for cables."], ["The cane", "Woven by hand, so no two doors match exactly."]], "Hides the things you use at every dinner.", { soldOut: true, goesWith: ["Pedestal table", "Leather dining chair"], details: { Room: "Dining room" } }),
    p("Navy dining chair", "navy", CHAIRS, 290, "49 x 54 x 88 cm", [["The seat", "Padded. You can sit through dessert."], ["Sold singly", "They mix well with the leather one."]], "Navy wool on ash legs.", { goesWith: ["Pedestal table", "Leather dining chair", "Three pendants"], details: { Room: "Dining room" } }),
    p("Three pendants", "pendant", STORAGE, 390, "80 x 40 x 80 cm", [["The cords", "Each one shortens on its own."], ["Fitting", "One point in the ceiling for all three."]], "Hung low over a table, they keep people at it.", { goesWith: ["Pedestal table", "Navy dining chair"], details: { Room: "Dining room" } }),
    p("Bramley corner sofa", "corner", SOFAS, 4350, "270 x 150 x 103 cm", [["Seats five", "Or one, properly."], ["Which way round", "The footstool goes left or right."]], "The long one with a corner, in a grey that hides crumbs.", { ...seat, goesWith: ["Marble coffee table", "Wing chair", "Floor lamp"], details: { Room: "Living room" } }),
  ],
  // Sold as any shop: some of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-tableau", "Bramley sofa", "At home"], ["starter-tableau", "Tulip armchair", "At home"], ["starter-tableau", "Floor lamp", "At home"], ["starter-tableau", "Marble coffee table", "At home"],
    ["starter-homeware", "Teapot", "At the table"], ["starter-homeware", "Stoneware jug", "At the table"], ["starter-homeware", "Dipped mug", "At the table"], ["starter-homeware", "Walnut bowl", "At the table"],
    ["starter-toolroom", "Terracotta pot", "Outdoors"], ["starter-toolroom", "Green steel trowel", "Outdoors"], ["starter-toolroom", "Bypass secateurs", "Outdoors"], ["starter-toolroom", "Seagrass basket", "Outdoors"],
    ["starter-tableau", "Cane sideboard", "Also here"], ["starter-tableau", "Navy dining chair", "Also here"], ["starter-tableau", "Wing chair", "Also here"], ["starter-tableau", "Bramley two-seater", "Also here"], ["starter-tableau", "Oatmeal armchair", "Also here"],
  ],
  pages: {
    heroPage: [
      scene("Come in,\nlook around", "living", "A drawing of a pink living room with a green sofa, a coral armchair, a lamp and a low table", 38, [["bramley-sofa", 55, 68.8], ["tulip-armchair", 10, 78.8], ["floor-lamp", 84, 41.3], ["marble-coffee-table", 52, 86.3]]),
      scene("For the\ntable", "/starters/tilbrook/clear/shelfwide.webp", "A drawing of shelves of cups, bowls, jugs and a teapot", 50, [["teapot", 38, 76], ["stoneware-jug", 62, 48], ["dipped-mug", 31, 24], ["walnut-bowl", 64, 80]]),
      { type: "ProductShowcaseGridSection", settings: { gridStyle: "line", title: "Side by side", note: "A few favourites, lined up so you can compare them.", linkText: "", productSource: "manual", productSort: "picked", manualSlugs: "navy-dining-chair, tulip-armchair, bramley-two-seater, wing-chair, bramley-sofa, oatmeal-armchair, cane-sideboard", productLimit: 7, overlayOpacity: 0 } },
      scene("Close to hand", "/starters/haddon/clear/bench.webp", "A drawing of a wooden bench with a pot, hand tools and a basket", 50, [["terracotta-pot", 15, 57], ["green-steel-trowel", 28, 40], ["bypass-secateurs", 61, 46], ["seagrass-basket", 77, 50]]),
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: ["At home", "At the table", "Outdoors", "Also here"],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    regions: { productReviewsVisible: false, searchPhotoImageFit: "contain", searchPhotoBorderWidth: 0 },
    navOneList: true, navOrder: ["shop", "page:about"],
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
        { type: "PhotoOpeningSection", settings: { layout: "under", eyebrow: "", title: "Come in, sit down", body: "", captionLeft: "", captionRight: "", ctaText: "Book a time", ctaUrl: "/book", showScrollCue: false, imageUrl: at("living"), imageUrl__focalX: 38, imageAlt: "A drawing of a pink living room with a green sofa, a coral armchair, a lamp and a low table" } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 640, photoHeightPhone: 420, wordsAt: "bottom", items: [{ title: "Talk it over", imageUrl: at("study"), imageUrl__focalX: 60, imageUrl__focalY: 50, alt: "A drawing of a yellow room with a desk, an armchair, a lamp and open shelves", tileTextColor: "#1b2436" }] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "Do I need to bring anything?", answer: "No. Just yourself." }, { question: "Can someone else come instead of me?", answer: "Yes. Tell us their name in the notes." } ] } },
      ],
      "page:about": [
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 640, photoHeightPhone: 420, wordsAt: "bottom", items: [{ title: "Take a seat", imageUrl: at("reading"), imageUrl__focalX: 52, imageUrl__focalY: 50, alt: "A drawing of a red wing chair, a lamp and a plant in a green room", tileTextColor: "#1b2436" }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "Why we take our time", showTitle: true, showBody: true } },
      ],
    },
  },
  extra: {
    bandColor1: "#f2b8a6", bandColor2: "#a9c7e8", bandColor3: "#efc65f", bandColor4: "#b9d3b0", roomFloorColor: "#c98a5e",
    showQuickAdd: false, stickyHeader: false, catalogImageFit: "contain", productImageFit: "contain", photosNoBackdrop: true, sentenceWords: true, headingTracking: -0.04, wordmarkTracking: -0.04, wordmarkSize: 1.9, wordmarkSizePhone: 26, wordmarkWeight: 600, pageWidth: "full", baseFontSize: 16,
    pageGrid: true, pageGridSide: 48, pageGridSidePhone: 18, pageGridGap: 28, pageGridRow: 48, pageGridSpace: 80,
    pageTitleSizePx: 76, pageTitleSizePxMobile: 42, pageTitleWeight: "600", pageTextWidthPx: 640, pageBodySize: "lg", pageShowEyebrow: false, pageShowRule: false, utilityPagesDesign: "open",
    hideHeaderLine: true, headerActionsAsWords: true, headerWordsSize: 16, hideHeaderAccount: true, phoneHeaderBagOnly: true, navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, navGap: 30, navPlacement: "inline", headerPlaces: { left: ["logo"], middle: [], right: ["links", "search", "bag"], below: [] }, headerRowHeight: 76,
    mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuLinkSize: 40,
    catalogHeadingSize: 76, catalogHeadingSizeMobile: 42, showCollectionMeta: false, showCatalogControls: false, showShopFilterBar: false, showCategoryChips: true,
    cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 16, cardPriceWeight: "400", showCardCreator: false, showQuickView: false, showCardWishlist: false,
    productDetailsLayout: "sections", productDetailsLayoutPhone: "accordions", pdpDescriptionFirst: true, pdpTitleSize: 44, pdpTitleSizeMobile: 36, pdpPriceSize: 22, pdpDescSize: 20, pdpMetaSize: 16, pdpThumbPosition: "hidden", showQtyStepper: false,
    pdpStickyBar: false, showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false, pdpShowTag: false, relatedLook: "line", relatedLimit: 4,
    footerBrandAlign: "start", footerBrandVAlign: "top", footerBrandCenterMobile: false, showFooterAccentLine: false, hideNewsletter: true, footerTextSize: 16, footerPaddingY: 56, footerPaddingYMobile: 40, showPaymentBadges: false, showSocialInFooter: false, showFooterDividers: false, showFooterLegalHeading: false,
    accountPage: { pagePhotoPlace: "right", pagePhotoUrl: at("reading"), pagePhotoUrl__focalX: 48, pagePhotoAlt: "A drawing of a red wing chair, a lamp and a plant in a green room" },
    trackingPage: { pagePhotoPlace: "right", pagePhotoUrl: at("living"), pagePhotoUrl__focalX: 58, pagePhotoAlt: "A drawing of a green sofa in a pink room" },
    wishlistPage: { pagePhotoPlace: "right", pagePhotoUrl: at("study"), pagePhotoUrl__focalX: 70, pagePhotoAlt: "A drawing of an armchair and open shelves in a yellow room" },
    page404: { pagePhotoPlace: "right", pagePhotoUrl: at("empty"), pagePhotoUrl__focalX: 60, pagePhotoAlt: "A drawing of an empty blue room with a lamp and a rug" },
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large",
    cartDrawerDesign: "line", checkoutLook: "line", cartDrawerShowExpress: false, cartDrawerQtyStyle: "pill", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, showRecentlyViewed: false, buttonColor: "#1b2436", buttonTextColor: "#ffffff", buttonHoverBgColor: "#33405a", buttonHoverTextColor: "#ffffff", buttonRadius: 12, pdpChipRadius: 12, pdpChipActiveBg: "#1b2436", pdpChipActiveText: "#ffffff",
  },
};
