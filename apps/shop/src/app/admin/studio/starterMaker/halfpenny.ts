// Photo books (sample brand Halfpenny Books). Built on 25 December 2026 from a design the owner saw as pictures first, page
// by page. Every book is drawn at its true size beside the others; the only colour is the orange of the printer's ink.
import type { Recipe } from "./starterMaker";
import { plainRow } from "./recipeParts";
const at = (n: string) => `/starters/halfpenny/${n}.webp`;
const ANIMALS = "Animals", PLACES = "Places", PEOPLE = "People", SIGNED = "Signed";
const HARD = "Sewn, opens flat", SOFT = "Stapled, with a card cover";
const p = (title: string, file: string, maker: string, dimensions: string, price: number, category: string, pages: string, binding: string, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], maker, description, kind: "book", dimensions, details: { Cover: binding === SOFT ? "Card cover" : "Hardback" },
  detailRows: [{ key: "specDimensions" }, { key: "custom:pages", label: "Pages", value: pages }, { key: "custom:paper", label: "Paper", value: "170 gsm uncoated" }, { key: "custom:binding", label: "Binding", value: binding }, { key: "custom:printed", label: "Printed", value: "First printing of 600" }, { key: "specEdition", hidden: true }], ...more,
});

export const HALFPENNY: Recipe = {
  id: "starter-photobooks", name: "Photo books", brand: "Halfpenny Books",
  mood: "For books and prints: a white page, small plain words, every product at its true size, and a footer in one strong colour with your own mark in it",
  bestFor: ["Books, zines and prints", "Small publishers", "Shops that show the work itself"],
  colours: { paper: "#ffffff", ink: "#1b1a17", soft: "#ecece9", muted: "#66635b", line: "#d9d7d0", accent: "#f0682f", onAccent: "#1b1a17", footer: "#f0682f", onFooter: "#1b1a17", footerMuted: "#331a0d" },
  fonts: { heading: "Libre Baskerville", headingWeight: 400, body: "Libre Franklin" },
  frame: { header: ["own"], product: ["stack"], card: ["detail"], shop: [""], footer: ["sides"], bag: ["page"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "", shopHeading: "Books", shopIntro: "",
  products: [
    p("Grazing", "grazing", "Ines Varela", "24 × 30 cm", 48, ANIMALS, "96, with 58 photographs", HARD, "Four summers with one herd of wild horses, photographed in the last hour of light. The pictures run from gold to deep red, and the book follows the sun down.", {
      photo: at("grazing"), morePhotos: [at("spread1"), at("spread2"), at("spread3")], alsoIn: [SIGNED], options: [{ name: "Edition", values: ["Hardback", "Signed hardback", "With a signed print"] }], choicePrices: { "Signed hardback": 60, "With a signed print": 140 }, goesWith: ["Red Season", "Swan", "Two weeks of blossom", "Out before the moon went"] }),
    p("The Yellow Building", "yellow", "Rui Castel", "17 × 24 cm", 32, PLACES, "80, with 44 photographs", HARD, "One apartment block, photographed from the café opposite over a year. By spring you know who waters the plants."),
    p("Same Sea", "sea", "Lena Okafor", "21 × 28 cm", 42, PLACES, "88, with 40 photographs", HARD, "The same stretch of water on forty mornings. Nothing happens, and no two pages match.", { alsoIn: [SIGNED] }),
    p("Swan", "swan", "Hugo Bell", "14 × 20 cm", 18, ANIMALS, "40, with 26 photographs", SOFT, "A small book about one bad-tempered swan and the people who try to walk past it."),
    p("Red Season", "red", "Ines Varela", "20 × 25 cm", 38, ANIMALS, "72, with 39 photographs", HARD, "Made in the same fields as Grazing, in the ten days when the grass turns."),
    p("Looking at people looking at things", "museum", "Clem Adair", "19 × 26 cm", 36, PEOPLE, "96, with 70 photographs", HARD, "Visitors in museums, seen from behind. The art is mostly out of the picture."),
    p("Back Stairs", "stairs", "Noor Haddad", "18 × 25 cm", 34, PLACES, "80, with 52 photographs", HARD, "Fire escapes, service doors and the pink light that finds them for ten minutes a day.", { soldOut: true }),
    p("Passenger", "passenger", "Joel Sarr", "22 × 27 cm", 44, PEOPLE, "112, with 64 photographs", HARD, "People asleep, reading or staring out on one ferry line, taken over six winters.", { alsoIn: [SIGNED] }),
    p("Five Friends, One Boat", "boat", "Alba Reis", "28 × 21 cm", 40, PEOPLE, "96, with 61 photographs", HARD, "Five friends share a boat that rarely leaves the harbour. This is what they do instead."),
    p("Night Windows", "window", "Mara Lindqvist", "16 × 23 cm", 28, PLACES, "64, with 37 photographs", SOFT, "Lit windows on the walk home, from November to February."),
    p("Two weeks of blossom", "blossom", "Piet Harmsen", "22 × 22 cm", 36, PLACES, "72, with 48 photographs", HARD, "One orchard, every day, from the first flower to bare branches."),
    p("Out before the moon went", "walking", "Tomas Reiter", "21 × 26 cm", 38, PLACES, "88, with 45 photographs", HARD, "Early walks up the same hill, starting in the dark."),
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "under", eyebrow: "", title: "Photo books, printed and bound in one room", body: "", captionLeft: "", captionRight: "", ctaText: "See all 12 books", ctaUrl: "/collections/all", imageUrl: at("shelf"), phoneImageUrl: at("shelfPhone"), imageAlt: "Five Halfpenny books standing in a row at their true sizes" } },
      plainRow("New books", "", "/collections/all", { note: "All shown at the same scale", headingSize: 28, mobileHeadingSize: 24, productSource: "manual", productSort: "picked", manualSlugs: "grazing, same-sea, swan, back-stairs, the-yellow-building, five-friends-one-boat, red-season, two-weeks-of-blossom", productLimit: 8, productLimitMobile: 8, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ImageWithTextSection", settings: { design: "wide", layout: "image-left", bandWords: "apart", linkStyle: "button", eyebrow: "", title: "Grazing", subtitle: "Ines Varela", body: "Four summers with one herd of wild horses, photographed in the last hour of light.", note: "96 pages, sewn, hardback, $48", ctaText: "See the book", ctaUrl: "/products/grazing", imageUrl: at("spread1"), imageAlt: "A book open at a photo of a horse facing the camera" } },
      { type: "ImageCollageSection", settings: { layout: "joined", photosLayout: "lead", photosInside: true, wordsAt: "under", title: "", gap: 16, photoHeight: 704, photoHeightPhone: 460, items: [
        { title: "", caption: "We mix the ink by eye and print one colour at a time.", imageUrl: at("ink"), alt: "A hand holding a palette knife loaded with orange ink" },
        { title: "", caption: "Covers come off the press by hand.", imageUrl: at("sheet"), alt: "An orange cover coming off the press" },
        { title: "", caption: "Titles are set in wood and metal type.", linkText: "How we make a book", linkUrl: "/page/about", imageUrl: at("type"), alt: "Two carved wooden ampersands for printing" } ] } },
      plainRow("Still in print", "All books", "/collections/all", { headingSize: 28, mobileHeadingSize: 24, productSource: "manual", productSort: "picked", manualSlugs: "passenger, looking-at-people-looking-at-things, night-windows, out-before-the-moon-went", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "PraiseQuotesSection", settings: { layout: "beside", title: "", eyebrow: "", items: [{ quote: "“They knew the car by the second summer. By the third they stopped looking up.”", source: "" }], note: "Ines Varela photographs animals that live near people without belonging to them. Red Season, from the same fields, is also in print.", linkText: "Books about animals", linkUrl: "/collections/animals" } },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: [PLACES, PEOPLE, ANIMALS, SIGNED],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    // The half coin is this sample shop's own name drawn; another shop starts with a rising sun in the same rim.
    shopDrawingUrl: "/starters/drawings/coin.svg",
    regions: { productReviewsVisible: false },
    navOneList: true, navOrder: ["shop", "menu:signed", "page:demo-about", "menu:delivery", "page:demo-contact"], navLinkOverrides: { "menu:signed": { phoneOnly: true } },
    menus: {
      header: [{ id: "signed", label: "Signed copies", type: "url", value: "/collections/signed" }, { id: "delivery", label: "Delivery", type: "page", value: "shipping-returns" }],
      footer: [
        { id: "footer-shop", label: "All books", type: "url", value: "/collections/all", footerGroup: "explore" }, { id: "footer-signed", label: "Signed copies", type: "url", value: "/collections/signed", footerGroup: "explore" }, { id: "footer-page-demo-about", label: "About", type: "page", value: "about", footerGroup: "explore" },
        { id: "footer-page-demo-shipping-returns", label: "Delivery and returns", type: "page", value: "shipping-returns", footerGroup: "connect" }, { id: "footer-page-demo-contact", label: "Contact", type: "page", value: "contact", footerGroup: "connect" }, { id: "footer-photos", label: "Send us your photos", type: "page", value: "contact", footerGroup: "connect" }, { id: "footer-track", label: "Track order", type: "url", value: "/track", footerGroup: "connect", hidden: true },
      ],
    },
    footerGroups: [{ id: "explore", heading: "" }, { id: "connect", heading: "" }],
  },
  extra: {
    sentenceWords: true, photosNoBackdrop: true, headingTracking: -0.02, logoColor: "#1b1a17", showQtyStepper: false, hideHeaderLine: true, pageWidth: "full", baseFontSize: 15, pageGrid: true, pageGridSide: 16, pageGridSidePhone: 16, pageGridGap: 16, pageGridRow: 48, pageGridSpace: 112, contentWidthMode: "margins", contentSideMargin: 1,
    pageTitleSizePx: 44, pageTitleSizePxMobile: 32, pageTitleWeight: "400", pageTitleUppercase: false, pageTextWidthPx: 680, pageShowEyebrow: false, pageShowRule: false, utilityPagesDesign: "open",
    headerPlaces: { left: ["logo"], middle: [], right: ["links", "search", "saved", "account", "bag"], below: [] }, headerRowHeight: 72, headerActionsAsWords: true, headerWordsSize: 15, hideHeaderAccount: true, phoneHeaderBagOnly: true, phoneNameSide: "left", navLinkSize: 15, navLinkWeight: "400", navLinkOpacity: 1, navGap: 26, navShopLink: "only",
    wordmarkWeight: 400, wordmarkSize: 1.375, wordmarkSizePhone: 19, wordmarkTracking: -0.02, wordmarkSecondaryMuted: false, wordmarkMarkUrl: "/starters/drawings/half-disc.svg", wordmarkMarkColor: "#f0682f",
    mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuFooterColours: true, phoneMenuLinkSize: 38, phoneMenuDrawing: true, phoneMenuDrawingSize: 500, phoneMenuDrawingSide: "middle",
    shopDrawingUrl: "/starters/drawings/rising-sun.svg", shopDrawingOneColour: true, footerDrawing: true, footerDrawingPlace: "middle", footerDrawingSize: 760,
    catalogHeadingSize: 44, catalogHeadingSizeMobile: 32, showCollectionMeta: false, showCatalogControls: false, shopControlsStyle: "plain", showShopFilterBar: true, shopFilterBarLook: "words", shopFilterBarInStock: false, shopFilterBarCounts: false, showCategoryChips: false,
    cardTitleSize: 15, cardTitleWeight: "600", cardPriceSize: 15, cardPriceWeight: "400", cardLine1: "creator", cardLine2: "size", showCardCreator: false, showQuickView: false,
    productImageLayout: "stack", productDetailsLayout: "sections", pdpDescriptionFirst: true, pdpChipRows: true, pdpChipBorderColor: "#c9c6bd", pdpChipActiveBg: "#ffffff", pdpChipActiveBorder: "#1b1a17", pdpChoiceNames: false, pdpPriceOnChoices: true, pdpWholePhotos: true, relatedHeadingSize: 28, relatedHeadingSizeMobile: 24, pdpChipActiveText: "#1b1a17", pdpChipTextColor: "#1b1a17", pdpChipTextSize: 15, pdpTitleSize: 44, pdpTitleSizeMobile: 32, pdpPriceSize: 15, pdpDescSize: 15,
    pdpStickyBar: false, pdpDeliveryLine: true, pdpDeliveryLink: "/page/shipping-returns", pdpViewerButtonShape: "photo", showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false,
    hideNewsletter: false, footerBigName: false, footerSignupSize: 28, footerColumnGap: 16, footerPaddingY: 40, footerPaddingYMobile: 32, footerTextSize: 15, showFooterAccentLine: false, showPaymentBadges: false, showSocialInFooter: false, showFooterLegalHeading: false,
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large", page404: { pagePhotoPlace: "left", pagePhotoInside: true, pagePhotoUrl: at("blank"), pagePhotoAlt: "An open book with two blank pages" },
    bagPageLook: "small", bagSummaryColor: "transparent", cartDrawerShowExpress: false, cartDrawerQtyStyle: "line", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, buttonColor: "#f0682f", buttonTextColor: "#1b1a17", buttonHoverBgColor: "#ff7f49", buttonHoverTextColor: "#1b1a17", linkColorHover: "#1b1a17", footerHeadingColor: "#331a0d",
  },
};
