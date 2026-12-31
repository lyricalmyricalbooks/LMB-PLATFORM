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
  id: "starter-photobooks", name: "Photo books", brand: "Halfpenny",
  mood: "A white page, small plain words, every product shown whole, and a footer in one strong colour with your own mark in it",
  bestFor: ["Small, careful ranges", "Shops that show the work itself", "Quiet pages with one strong colour"],
  colours: { paper: "#ffffff", ink: "#1b1a17", soft: "#ecece9", muted: "#66635b", line: "#d9d7d0", accent: "#f0682f", onAccent: "#1b1a17", footer: "#f0682f", onFooter: "#1b1a17", footerMuted: "#331a0d" },
  fonts: { heading: "Libre Baskerville", headingWeight: 400, body: "Libre Franklin" },
  frame: { header: ["own"], product: ["stack"], card: ["detail"], shop: [""], footer: ["sides"], bag: ["page"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "", shopHeading: "Everything", shopIntro: "",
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
  // Sold as any shop: its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-photobooks", "Grazing", "New in"], ["juniper-catalogue", "Large notebook, blue", "New in"], ["starter-photobooks", "Swan", "New in"], ["aurel-editorial", "Faceted mug, blue", "New in"],
    ["starter-photobooks", "The Yellow Building", "Favourites"], ["starter-photobooks", "Red Season", "Favourites"], ["starter-photobooks", "Passenger", "Favourites"], ["juniper-catalogue", "Sketchbook, green", "Favourites"],
    ["starter-gallery", "Kirkjufell in August", "For the wall"], ["starter-gallery", "Puffin, resting", "For the wall"], ["starter-gallery", "Black church", "For the wall"], ["starter-gallery", "Lava field", "For the wall"],
    ["starter-photobooks", "Back Stairs", "Gifts"], ["starter-photobooks", "Night Windows", "Gifts"], ["starter-photobooks", "Two weeks of blossom", "Gifts"], ["juniper-catalogue", "Dip pen", "Gifts"], ["juniper-catalogue", "Black ink, 30 ml", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "under", eyebrow: "", title: "Things worth keeping, chosen one at a time", body: "", captionLeft: "", captionRight: "", ctaText: "See everything", ctaUrl: "/collections/all", imageUrl: at("shelf"), phoneImageUrl: at("shelfPhone"), imageAlt: "A drawing of a row of covers and spines" } },
      plainRow("New in", "", "/collections/all", { note: "", headingSize: 28, mobileHeadingSize: 24, productSource: "manual", productSort: "picked", manualSlugs: "grazing, large-notebook-blue, swan, kirkjufell-in-august, the-yellow-building, sketchbook-green, red-season, puffin-resting", productLimit: 8, productLimitMobile: 8, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ImageWithTextSection", settings: { design: "wide", layout: "image-left", bandWords: "apart", linkStyle: "button", eyebrow: "", title: "Grazing", subtitle: "Ines Varela", body: "Four summers with one herd of wild horses, photographed in the last hour of light.", note: "Our pick this month, $48", ctaText: "See it", ctaUrl: "/products/grazing", imageUrl: at("spread1"), imageAlt: "A drawing of open pages showing a horse" } },
      { type: "ImageCollageSection", settings: { layout: "joined", photosLayout: "lead", photosInside: true, wordsAt: "under", title: "", gap: 16, photoHeight: 704, photoHeightPhone: 460, items: [
        { title: "", caption: "We choose every colour by eye.", imageUrl: at("ink"), alt: "A drawing of a hand holding a knife loaded with orange paint" },
        { title: "", caption: "Each one is checked by hand.", imageUrl: at("sheet"), alt: "A drawing of two hands lifting an orange sheet" },
        { title: "", caption: "Small details matter to us.", linkText: "More about us", linkUrl: "/page/about", imageUrl: at("type"), alt: "A drawing of two carved wooden ampersands" } ] } },
      plainRow("Still here", "All of it", "/collections/all", { headingSize: 28, mobileHeadingSize: 24, productSource: "manual", productSort: "picked", manualSlugs: "passenger, night-windows, black-church, two-weeks-of-blossom", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "PraiseQuotesSection", settings: { layout: "beside", title: "", eyebrow: "", items: [{ quote: "“We only put out what we would be glad to keep ourselves.”", source: "" }], note: "Everything here is chosen one at a time, and looked over again before it goes out.", linkText: "Our favourites", linkUrl: "/collections/favourites" } },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: ["New in", "Favourites", "For the wall", "Gifts"],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    // The half coin is this sample shop's own name drawn; another shop starts with a rising sun in the same rim.
    shopDrawingUrl: "/starters/drawings/coin.svg",
    regions: { productReviewsVisible: false },
    navOneList: true, navOrder: ["shop", "menu:gifts", "page:demo-about", "menu:delivery", "page:demo-contact"], navLinkOverrides: { "menu:gifts": { phoneOnly: true } },
    menus: {
      header: [{ id: "gifts", label: "Gifts", type: "url", value: "/collections/gifts" }, { id: "delivery", label: "Delivery", type: "page", value: "shipping-returns" }],
      footer: [
        { id: "footer-shop", label: "Everything", type: "url", value: "/collections/all", footerGroup: "explore" }, { id: "footer-gifts", label: "Gifts", type: "url", value: "/collections/gifts", footerGroup: "explore" }, { id: "footer-page-demo-about", label: "About", type: "page", value: "about", footerGroup: "explore" },
        { id: "footer-page-demo-shipping-returns", label: "Delivery and returns", type: "page", value: "shipping-returns", footerGroup: "connect" }, { id: "footer-page-demo-contact", label: "Contact", type: "page", value: "contact", footerGroup: "connect" }, { id: "footer-photos", label: "Ask us something", type: "page", value: "contact", footerGroup: "connect" }, { id: "footer-track", label: "Track order", type: "url", value: "/track", footerGroup: "connect", hidden: true },
      ],
    },
    footerGroups: [{ id: "explore", heading: "" }, { id: "connect", heading: "" }],
  },
  bookings: {
    notice: "Booking is open. Choose a time online",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: { layout: "under", eyebrow: "", title: "Come and spend a quiet hour", body: "", captionLeft: "", captionRight: "", ctaText: "Book a time", ctaUrl: "/book", imageUrl: at("reading"), imageAlt: "A drawing of two hands turning pages" } },
        { type: "ServiceMenuSection", settings: { eyebrow: "", align: "left", title: "What you can book", showDescription: false, headingSize: 28, mobileHeadingSize: 24 } },
        { type: "ImageWithTextSection", settings: { design: "wide", layout: "image-left", bandWords: "apart", linkStyle: "button", eyebrow: "", title: "One to one", subtitle: "An hour, just you and one of us", body: "Bring your questions. We clear the table, put the kettle on and take it slowly.", note: "", ctaText: "Book a time", ctaUrl: "/book", imageUrl: at("paper"), imageAlt: "A drawing of stacks of orange, red and blue paper" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "ImageCollageSection", settings: { layout: "joined", photosLayout: "lead", photosInside: true, wordsAt: "under", title: "", gap: 16, photoHeight: 704, photoHeightPhone: 460, items: [
          { title: "", caption: "Pick what you would like and a time that suits you.", imageUrl: at("ink"), alt: "A drawing of a hand holding a knife loaded with orange paint" },
          { title: "", caption: "We write to you the day before.", imageUrl: at("sheet"), alt: "A drawing of two hands lifting an orange sheet" },
          { title: "", caption: "Change your time from your confirmation.", linkText: "Ask us something", linkUrl: "/page/contact", imageUrl: at("type"), alt: "A drawing of two carved wooden ampersands" } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoInside: true, photoSide: "left", titleOverride: "One small room and time for you", showTitle: true, showBody: true, imageUrl: at("printer"), imageAlt: "A drawing of a person in an apron beside a black machine" } },
      ],
    },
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
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large", page404: { pagePhotoPlace: "left", pagePhotoInside: true, pagePhotoUrl: at("blank"), pagePhotoAlt: "A drawing of two blank open pages" },
    bagPageLook: "small", bagSummaryColor: "transparent", cartDrawerShowExpress: false, cartDrawerQtyStyle: "line", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, buttonColor: "#f0682f", buttonTextColor: "#1b1a17", buttonHoverBgColor: "#ff7f49", buttonHoverTextColor: "#1b1a17", linkColorHover: "#1b1a17", footerHeadingColor: "#331a0d",
  },
};
