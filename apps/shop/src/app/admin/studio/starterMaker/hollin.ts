// Spectrum (sample brand Hollin), 29 December 2026: one colour at a time. Every category has a colour, and its products stand on
// it from the first screen to the checkout (features/site/bandLayout.ts). The idea is in how the page is built: any products, any
// categories and any photos fill it (docs/agent-notes/studio/2026-12-29-four-starters.md).
import type { Recipe } from "./starterMaker";
const at = (n: string) => `/starters/hollin/${n}.webp`;
const ORANGE = "Orange", YELLOW = "Yellow", BLUE = "Blue", PINK = "Pink"; // its own list, by the colour each thing is drawn in
const p = (title: string, file: string, category: string, price: number, made: string, size: string, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], description, material: made,
  detailRows: [{ key: "custom:made", label: "Made of", value: made }, { key: "custom:size", label: "Size", value: size }, { key: "specEdition", hidden: true }, { key: "specMaterial", label: "", value: "", hidden: true }], ...more,
});
const worn = { kind: "clothing", options: [{ name: "Size", values: ["XS", "S", "M", "L", "XL"] }] };
const band = (title: string, word: string, slugs: string, note = "") => ({ type: "ProductShowcaseGridSection", settings: { gridStyle: "band", title, bandWordAt: word, note, linkText: "", productSource: "manual", productSort: "picked", manualSlugs: slugs, productCategory: title, productLimit: 3, overlayOpacity: 0 } });

export const HOLLIN: Recipe = {
  id: "starter-spectrum", name: "Spectrum", brand: "Hollin",
  mood: "One colour at a time: every category has its own, with a huge word behind a few products standing in a row",
  bestFor: ["A small range with strong shapes", "Shops with clear categories", "Brands that aren't shy"],
  colours: { paper: "#fdfcfa", ink: "#1b1a18", soft: "#f3f1ee", muted: "#5d5a55", line: "#d9d5cf", accent: "#1b1a18", onAccent: "#ffffff", footer: "#fdfcfa", onFooter: "#1b1a18", footerMuted: "#5d5a55" },
  fonts: { heading: "Hanken Grotesk", headingWeight: 700, body: "Hanken Grotesk" },
  frame: { header: ["giant"], product: ["band"], card: [""], shop: ["band"], footer: ["tiles"], bag: ["full"] },
  shape: { corners: 0, photo: "4:5", columns: 3 },
  notice: "", shopHeading: "Everything", shopIntro: "",
  sizeGuide: "XS: extra small\nS: small\nM: medium\nL: large\nXL: extra large\n\nBetween two sizes? Tell us and we will help you choose.",
  products: [
    p("Mini bag", "bag", ORANGE, 148, "Leather, brass clasp", "19 cm wide, 16 cm tall", "A stiff little top-handle bag. It holds a phone, cards and a lipstick, and that's about it.", { goesWith: ["Cropped jumper", "Throw", "Bud vase"], details: { "For": "Wear" } }),
    p("Gathered bag", "ruched", YELLOW, 165, "Nylon, cotton lining", "34 cm wide, 26 cm tall", "Gathered along the top, so it opens wide and closes small. It folds flat for a suitcase.", { goesWith: ["Butter tee", "Sun hat"], details: { "For": "Wear" } }),
    p("Mug", "mug", BLUE, 34, "Stoneware", "Holds 350 ml", "Heavy at the bottom, so it stays where you put it.", { goesWith: ["Bottle vase", "Striped cushion"], details: { "For": "Home" } }),
    p("Pouch", "pouch", PINK, 64, "Leather", "22 cm wide, 14 cm tall", "For cables, or for lipstick. It zips all the way round, so you can see everything at once.", { goesWith: ["Pink tee", "Coral chair"], details: { "For": "Wear" } }),
    p("Cropped jumper", "jumper", ORANGE, 135, "Lambswool", "Ends at the waist", "Thick ribs and a high neck. Warm enough to skip the coat in October.", { ...worn, soldOutChoices: ["XS"], goesWith: ["Mini bag", "Throw"], details: { "For": "Wear" } }),
    p("Bottle vase", "bottle", BLUE, 58, "Glass", "31 cm tall", "Made for one tall stem, or for nothing at all.", { goesWith: ["Mug", "Padded vest"], details: { "For": "Home" } }),
    p("Butter tee", "tee", YELLOW, 48, "Heavy cotton", "Straight and easy", "The yellow of good butter. It keeps its shape after fifty washes; we counted.", { ...worn, goesWith: ["Gathered bag", "Floor lamp"], details: { "For": "Wear" } }),
    p("Coral chair", "chair", PINK, 890, "Wool, oak legs", "82 cm wide", "The arms are high enough to lean on and wide enough for a cup.", { goesWith: ["Pouch", "Romper"], details: { "For": "Home" } }),
    p("Bud vase", "budvase", ORANGE, 39, "Terracotta", "14 cm tall", "Small and round, for the flower you picked on the way home.", { goesWith: ["Mini bag", "Throw"], details: { "For": "Home" } }),
    p("Padded vest", "vest", BLUE, 142, "Cotton, recycled filling", "Short and boxy", "Wear it over a jumper in autumn and under a coat after that.", { ...worn, goesWith: ["Mug", "Striped cushion"], details: { "For": "Wear" } }),
    p("Floor lamp", "lamp", YELLOW, 320, "Steel", "150 cm tall", "The shade tips, so the light goes where you're reading.", { goesWith: ["Butter tee", "Gathered bag"], details: { "For": "Home" } }),
    p("Pink tee", "pink", PINK, 48, "Heavy cotton", "Straight and easy", "The same tee as the yellow one, in the pink we argued about for a month.", { ...worn, goesWith: ["Pouch", "Romper"], details: { "For": "Wear" } }),
    p("Throw", "throw", ORANGE, 96, "Wool", "130 by 180 cm", "Big enough for two people who like each other.", { goesWith: ["Bud vase", "Cropped jumper"], details: { "For": "Home" } }),
    p("Striped cushion", "cushion", BLUE, 52, "Cotton, feather filling", "50 by 50 cm", "Five stripes and one button. The cover comes off for the wash.", { goesWith: ["Mug", "Bottle vase"], details: { "For": "Home" } }),
    p("Sun hat", "hat", YELLOW, 58, "Paper straw", "Fits most heads", "Folds in half without a crease.", { soldOut: true, goesWith: ["Gathered bag", "Butter tee"], details: { "For": "Wear" } }),
    p("Romper", "romper", PINK, 118, "Linen", "Loose, with pockets", "One thing to put on and you're dressed.", { ...worn, goesWith: ["Pink tee", "Pouch"], details: { "For": "Wear" } }),
  ],
  // Sold as any shop: some of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-spectrum", "Bud vase", "New"], ["starter-spectrum", "Mini bag", "New"], ["starter-spectrum", "Cropped jumper", "New"], ["starter-roster", "Croissants", "New"], ["starter-tableau", "Tulip armchair", "New"],
    ["starter-spectrum", "Gathered bag", "Loved"], ["starter-spectrum", "Butter tee", "Loved"], ["starter-spectrum", "Floor lamp", "Loved"], ["starter-roster", "Custard tart", "Loved"], ["starter-spectrum", "Sun hat", "Loved"],
    ["starter-spectrum", "Bottle vase", "Gifts"], ["starter-spectrum", "Mug", "Gifts"], ["starter-spectrum", "Padded vest", "Gifts"], ["starter-spectrum", "Striped cushion", "Gifts"], ["starter-mural", "Beanie", "Gifts"],
    ["starter-spectrum", "Pouch", "Daily"], ["starter-spectrum", "Pink tee", "Daily"], ["starter-spectrum", "Coral chair", "Daily"], ["starter-spectrum", "Romper", "Daily"],
  ],
  pages: {
    heroPage: [
      band("New", "top-left", "bud-vase, mini-bag, cropped-jumper", "Good things for every day, one colour at a time."),
      band("Loved", "top-right", "gathered-bag, butter-tee, floor-lamp"),
      band("Gifts", "top-left", "bottle-vase, mug, padded-vest"),
      band("Daily", "bottom-right", "pouch, pink-tee, coral-chair"),
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: ["New", "Loved", "Gifts", "Daily"],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    regions: { productReviewsVisible: false, searchPhotoImageFit: "contain", searchPhotoBorderWidth: 0 },
    navOneList: true, navOrder: ["shop"],
    menus: {
      header: [],
      footer: [
        { id: "footer-shop", label: "Shop all", type: "url", value: "/collections/all", footerGroup: "explore" }, { id: "footer-page-demo-about", label: "About", type: "page", value: "about", footerGroup: "explore" }, { id: "footer-page-demo-contact", label: "Contact", type: "page", value: "contact", footerGroup: "explore" },
        { id: "footer-page-demo-shipping-returns", label: "Delivery and returns", type: "page", value: "shipping-returns", footerGroup: "help" }, { id: "footer-track", label: "Track order", type: "url", value: "/track", footerGroup: "help" },
      ],
    },
    footerGroups: [{ id: "explore", heading: "" }, { id: "help", heading: "" }],
  },
  bookings: {
    notice: "",
    pages: {
      heroPage: [
        { type: "ImageCollageSection", settings: { layout: "tiles", pageTop: true, title: "", paddingTop: 0, paddingBottom: 0, mobilePaddingTop: 0, mobilePaddingBottom: 0, items: [
          { title: "Time with\nus", caption: "Book a time", linkUrl: "/book", tileColor: "#ffb27a", tileTextColor: "#1b1a18" },
          { title: "Classes", linkUrl: "/book", tileColor: "#ffe27d", tileTextColor: "#1b1a18" },
          { title: "Visits", linkUrl: "/book", tileColor: "#a7c6ff", tileTextColor: "#1b1a18" },
          { title: "Lessons", linkUrl: "/book", tileColor: "#ffbccb", tileTextColor: "#1b1a18" } ] } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", headingSize: 56, title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "Do I need to bring anything?", answer: "No. Just yourself." }, { question: "Can someone else come instead of me?", answer: "Yes. Tell us their name in the notes." } ] } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "A few people and four colours", showTitle: true, showBody: true, imageUrl: "/starters/hollin/lost.webp", imageUrl__focalX: 50, imageUrl__focalY: 0, imageAlt: "A drawing of someone in orange, waving" } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
      ],
    },
  },
  extra: {
    bandColor1: "#ffb27a", bandColor2: "#ffe27d", bandColor3: "#a7c6ff", bandColor4: "#ffbccb", headerNameHomeOnly: true, headerDots: true, headerOnPhoto: "dark", stickyHeader: false,
    catalogImageFit: "contain", productImageFit: "contain", photosNoBackdrop: true, sentenceWords: true, headingTracking: -0.045, wordmarkTracking: -0.03, wordmarkSize: 1.65, wordmarkSizePhone: 22, wordmarkWeight: 700, logoColor: "#1b1a18", pageWidth: "full", baseFontSize: 17,
    pageGrid: true, pageGridSide: 28, pageGridSidePhone: 20, pageGridGap: 24, pageGridRow: 48, pageGridSpace: 88,
    pageTitleSizePx: 120, pageTitleSizePxMobile: 60, pageTitleWeight: "700", pageTextWidthPx: 640, pageBodySize: "lg", pageShowEyebrow: false, pageShowRule: false, utilityPagesDesign: "open",
    hideHeaderLine: true, headerActionsAsWords: true, headerWordsSize: 16, hideHeaderAccount: true, phoneHeaderBagOnly: true, navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, navGap: 28, navPlacement: "inline",
    mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuLinkSize: 56,
    catalogHeadingSize: 200, catalogHeadingSizeMobile: 104, showCollectionMeta: false, showCatalogControls: false, showShopFilterBar: false, showCategoryChips: false,
    cardTitleSize: 17, cardTitleWeight: "600", cardPriceSize: 17, cardPriceWeight: "400", showCardCreator: false, showQuickView: false, showCardWishlist: false,
    productDetailsLayout: "sections", productDetailsLayoutPhone: "accordions", pdpDescriptionFirst: true, pdpSizeLink: true, pdpTitleSize: 60, pdpTitleSizeMobile: 44, pdpPriceSize: 22, pdpDescSize: 17, pdpMetaSize: 15, pdpThumbPosition: "hidden", showQtyStepper: false,
    pdpStickyBar: false, showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false, pdpShowTag: false, relatedLook: "standing", relatedLimit: 3,
    footerSignupSize: 44, showFooterAccentLine: false, hideNewsletter: false, footerTextSize: 16, footerPaddingY: 72, footerPaddingYMobile: 48, showPaymentBadges: false, showSocialInFooter: false, showFooterDividers: false, showFooterLegalHeading: false,
    headerPageColour: true,
    accountPage: { pageSchemeId: "scheme-yours", pageOwnColours: { background: "#a7c6ff", text: "#1b1a18", button: "#1b1a18" }, pagePhotoPlace: "right", pagePhotoUrl: at("vest"), pagePhotoAlt: "A drawing of someone in a blue padded vest, hands on hips", pagePhotoUrl__focalY: 6 },
    trackingPage: { pageSchemeId: "scheme-yours", pageOwnColours: { background: "#ffe27d", text: "#1b1a18", button: "#1b1a18" }, pagePhotoPlace: "right", pagePhotoUrl: at("ruched"), pagePhotoAlt: "A drawing of a yellow bag" },
    wishlistPage: { pageSchemeId: "scheme-yours", pageOwnColours: { background: "#ffbccb", text: "#1b1a18", button: "#1b1a18" }, pagePhotoPlace: "right", pagePhotoUrl: at("pink"), pagePhotoAlt: "A drawing of someone in a pink top, hands on hips", pagePhotoUrl__focalY: 10 },
    page404: { pageSchemeId: "scheme-yours", pageOwnColours: { background: "#ffb27a", text: "#1b1a18", button: "#1b1a18" }, pagePhotoPlace: "right", pagePhotoUrl: at("lost"), pagePhotoAlt: "A drawing of someone in orange, waving", pagePhotoUrl__focalY: 22 },
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large",
    cartDrawerDesign: "band", checkoutLook: "band", cartDrawerShowExpress: false, cartDrawerQtyStyle: "pill", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, showRecentlyViewed: false, cartDrawerItemTitleSize: 20, buttonColor: "#1b1a18", buttonTextColor: "#ffffff", buttonHoverBgColor: "#3a3834", buttonHoverTextColor: "#ffffff", buttonRadius: 999,
  },
};
