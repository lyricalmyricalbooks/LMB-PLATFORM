// Denim (sample brand Garrick). Built on 25 December 2026 from a design the owner saw as pictures first, page by page. Its pictures
// are our own drawings (26 December, in place of one photographer's shoot); the only colour beside indigo is the gold of the thread in its darned patch.
import type { Recipe } from "./starterMaker";
import { plainRow } from "./recipeParts";
/** Every picture is drawn on its own colour tile; clear around the tile, so it sits on any page colour. Four fill their frame. */
const at = (n: string) => `/starters/garrick/${n}.${["cloth", "cut", "stack", "waist"].includes(n) ? "jpg" : "webp"}`;
const JEANS = "Jeans", JACKETS = "Jackets", SKIRTS = "Skirts", TOPS = "Tops";
const LETTERS = ["XS", "S", "M", "L", "XL"];
/** What shoppers filter by. */
const CUT: Record<string, string> = { "Straight jean": "Straight", "Quilted jacket": "Loose", "Tapered jean": "Tapered", "Trucker jacket": "Short", "Patch down jacket": "Loose", "Panel skirt": "Long", "Loose trucker": "Loose", "Cropped work jacket": "Short", "White T-shirt": "Straight", "Button skirt": "Short", "Belted coat": "Long", "Panel top": "Close" };
const p = (title: string, file: string, category: string, price: number, material: string, cloth: string, fit: string, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], description, kind: "clothing", material, details: { Cut: CUT[title] }, options: [{ name: "Size", values: LETTERS }], 
  detailRows: [{ key: "custom:cloth", label: "Cloth", value: cloth }, { key: "custom:fit", label: "Fit", value: fit }, { key: "custom:washing", label: "Washing", value: "Cold, inside out, and not too often" }, { key: "custom:repairs", label: "Repairs", value: "Free for as long as you own them" }, { key: "specMaterial", label: "", value: "", hidden: true }], ...more,
});
const WAIST = { name: "Waist", values: ["26", "27", "28", "29", "30", "31", "32", "33", "34", "36"] }, LEG = { name: "Leg", values: ["28", "30", "32", "34", "36"] };

export const GARRICK: Recipe = {
  id: "starter-denim", name: "Denim", brand: "Garrick",
  mood: "One wide picture, products four across on cool grey, and your own pattern across the foot of every page",
  bestFor: ["A story to tell", "Made in small batches", "Shops with good pictures"],
  colours: { paper: "#f1f2f6", ink: "#14233a", soft: "#dfe2ea", muted: "#4d5c70", line: "#cdd2de", accent: "#23406b", onAccent: "#ffffff", footer: "#0e1a32", onFooter: "#ffffff", footerMuted: "#d3dae6" },
  fonts: { heading: "Familjen Grotesk", headingWeight: 600, body: "Familjen Grotesk" },
  frame: { header: ["split"], product: ["mosaic"], card: ["detail"], shop: [""], footer: ["sides"], bag: ["page"] },
  shape: { corners: 3, photo: "3:4", columns: 4 },
  notice: "", shopHeading: "Everything", shopIntro: "",
  sizeGuide: "Measure one you already own that fits well, laid flat.\n\nWaist: across the top, then doubled.\nLeg: from the seam between the legs down to the bottom edge.\n\nBetween two? Write to us and we will help you choose.",
  products: [
    p("Straight jean", "straight", JEANS, 165, "13 oz, mid wash", "13 oz cotton, no stretch", "High waist, straight leg. Take your usual size.", "A plain five-pocket jean with a high waist and a straight leg. The cloth is stiff for a week, then it's yours.", {
      morePhotos: [at("jump"), at("waist"), at("tee"), at("stack"), at("tapered"), at("cloth")], options: [{ name: "Wash", values: ["Mid", "Light", "Unwashed"] }, WAIST, LEG], soldOutChoices: ["26"],
      choicePhotos: { Mid: [at("straight")], Light: [at("tapered")], Unwashed: [at("cloth")] }, goesWith: ["White T-shirt", "Trucker jacket", "Cropped work jacket", "Quilted jacket"] }),
    p("Quilted jacket", "quilt", JACKETS, 320, "Offcuts, wool filling", "Leftover denim, wool filling", "Loose. Wear it over a jumper.", "Pieced from what's left on the cutting room floor, so every one is different. The wool inside comes out for washing.", { morePhotos: [at("quilt2")] }),
    p("Tapered jean", "tapered", JEANS, 165, "12 oz, light wash", "12 oz cotton, no stretch", "Room at the top, narrow at the ankle.", "Room in the seat and thigh, then narrow from the knee down. It sits well over a boot.", { morePhotos: [at("legs"), at("walk")], options: [WAIST, LEG] }),
    p("Trucker jacket", "trucker", JACKETS, 190, "12 oz, mid wash", "12 oz cotton", "Short and boxy. Take your usual size.", "Two chest pockets, two at the sides and buttons all the way up. Every seam is sewn twice.", { morePhotos: [at("back")] }),
    p("Patch down jacket", "patch", JACKETS, 380, "Offcuts, duck down", "Leftover denim, duck down", "Loose and short.", "Warm enough for a proper winter. We make about forty a year, whenever there are enough offcuts.", { soldOut: true }),
    p("Panel skirt", "panelskirt", SKIRTS, 140, "Two dark washes", "12 oz cotton", "High waist, below the knee.", "Eight panels cut from two dark cloths, so it moves when you walk."),
    p("Loose trucker", "loose", JACKETS, 195, "14 oz, light wash", "14 oz cotton", "Long and loose. Go down a size for a closer fit.", "The same jacket as the trucker, cut longer and wider in a heavier cloth."),
    p("Cropped work jacket", "cropped", JACKETS, 210, "Mid and dark", "13 oz cotton, two washes", "Short, with wide sleeves.", "Ends at the waist, so it works with a high jean. The cuffs turn back."),
    p("White T-shirt", "tee", TOPS, 45, "Heavy cotton", "Heavy cotton jersey", "Straight and a little boxy.", "Thick enough that you can't see through it. It keeps its shape at the neck."),
    p("Button skirt", "buttonskirt", SKIRTS, 110, "12 oz, mid wash", "12 oz cotton", "High waist, above the knee.", "Buttons all the way down the front, and real pockets."),
    p("Belted coat", "coat", JACKETS, 290, "10 oz, dark wash", "10 oz cotton", "Long, with a belt.", "A denim coat for spring and autumn. The belt is the same cloth, sewn four times."),
    p("Panel top", "paneltop", TOPS, 95, "Offcuts, lined", "Leftover denim, cotton lining", "Close at the waist.", "Cut from the same offcuts as the jackets and lined, so no seam touches your skin."),
  ],
  // Sold as any shop: its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-denim", "Straight jean", "New in"], ["starter-denim", "Quilted jacket", "New in"], ["aurel-editorial", "Mini bag, orange", "New in"], ["starter-denim", "Trucker jacket", "New in"],
    ["starter-denim", "Patch down jacket", "Favourites"], ["starter-denim", "Cropped work jacket", "Favourites"], ["starter-denim", "Loose trucker", "Favourites"], ["starter-denim", "Belted coat", "Favourites"],
    ["aurel-editorial", "Bud vase, orange", "Gifts"], ["aurel-editorial", "Straight mug, sky blue", "Gifts"], ["starter-ritual", "Lipstick", "Gifts"], ["juniper-catalogue", "Sketchbook, green", "Gifts"],
    ["starter-denim", "White T-shirt", "Everyday"], ["aurel-editorial", "Ruched bag, butter yellow", "Everyday"], ["starter-ritual", "Nail polish", "Everyday"], ["juniper-catalogue", "Clipboard", "Everyday"], ["aurel-editorial", "Bottle vase, blue", "Everyday"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "clear", linkStyle: "shop", height: "full", headingSize: 44, mobileHeadingSize: 42, wordsLeft: 39, wordsTop: 57, wordsWidth: 24.5, wordsAlign: "center", phoneImageUrl: at("walk"), phoneWordsAt: "foot", textColor: "#14233a", eyebrow: "", title: "Good things, made in small batches", body: "", captionLeft: "", captionRight: "", ctaText: "See what's new", ctaUrl: "/collections/new-in", imageUrl: at("hero"), imageAlt: "A drawing of two people pulling a blue jacket between them" } },
      plainRow("New this month", "See everything", "/collections/all", { headingSize: 36, mobileHeadingSize: 30, paddingTop: 72, mobilePaddingTop: 52, productSource: "all", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "3:4" }),
      { type: "ImageCollageSection", settings: { layout: "joined", wordsAt: "under", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 440, items: [
        { title: "Favourites", caption: "The ones people come back for.", linkText: "See them", imageUrl: at("stack"), alt: "A drawing of a neat stack in shades of blue", linkUrl: "/collections/favourites" },
        { title: "Gifts", caption: "Small things, ready to give.", linkText: "Find one", imageUrl: at("sewclose"), alt: "A drawing of two hands working at a sewing machine", linkUrl: "/collections/gifts" } ] } },
      { type: "MulticolumnSection", settings: { cardStyle: "plain", photoShape: "4:5", phoneSwipe: true, quietBody: true, headingSize: 36, mobileHeadingSize: 30, title: "Ways we can help", subtitle: "", columns: 3, align: "left", items: [
        { title: "Help choosing", body: "Tell us who it is for and we suggest a few.", linkText: "Ask us", linkUrl: "/page/contact", imageUrl: at("jump"), imageUrl__focalX: 50, imageUrl__focalY: 72, imageAlt: "A drawing of a smiling person with hands on hips" },
        { title: "Ready to take", body: "Most things are on the shelf and can leave the same week.", linkText: "See everything", linkUrl: "/collections/all", imageUrl: at("walk"), imageUrl__focalX: 50, imageUrl__focalY: 40, imageAlt: "A drawing of a person walking off with a blue jacket" },
        { title: "Made to order", body: "Show us what you have in mind and we tell you if we can.", linkText: "Ask about it", linkUrl: "/page/contact", imageUrl: at("fitting"), imageUrl__focalX: 50, imageUrl__focalY: 20, imageAlt: "A drawing of a maker standing at a sewing machine" } ] } },
      { type: "ImageWithTextSection", settings: { design: "band", layout: "image-left", bandWords: "apart", showDrawing: true, panelColor: "#14233a", panelTextColor: "#ffffff", eyebrow: "", title: "We mend what we make", body: "If something we made gives way, bring it to us. We mend it for free, for as long as you own it.", ctaText: "Tell us about it", ctaUrl: "/page/contact", imageUrl: at("cut"), imageAlt: "A drawing of hands trimming cloth with small gold scissors" } },
      plainRow("Favourites", "All favourites", "/collections/favourites", { headingSize: 36, mobileHeadingSize: 30, productSource: "manual", productSort: "picked", manualSlugs: "patch-down-jacket, cropped-work-jacket, loose-trucker, belted-coat", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "3:4" }),
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 420, items: [{ title: "", imageUrl: at("trio"), imageUrl__focalX: 50, imageUrl__focalY: 78, alt: "A drawing of three people standing side by side in blue", linkUrl: "" }] } },
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "ImageWithTextSection", settings: { design: "wide", layout: "image-left", eyebrow: "", title: "Made to be used", body: "We check each one by hand before it leaves us.\n\nIf something does go wrong, tell us and we put it right.", ctaText: "", imageUrl: at("back"), imageAlt: "A drawing of a blue jacket held tight between two pairs of hands" } },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: ["New in", "Favourites", "Gifts", "Everyday"],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    regions: { productReviewsVisible: false }, shopPhotoUrl: at("linesit"), shopPhotoAlt: "A drawing of a person sitting under a washing line",
    navOneList: true, navOrder: ["menu:favourites", "menu:gifts", "shop", "page:demo-about", "page:demo-contact"], navLinkOverrides: { shop: { phoneOnly: true } },
    menus: {
      header: [{ id: "favourites", label: "Favourites", type: "url", value: "/collections/favourites" }, { id: "gifts", label: "Gifts", type: "url", value: "/collections/gifts" }],
      footer: [
        { id: "footer-favourites", label: "Favourites", type: "url", value: "/collections/favourites", footerGroup: "explore" }, { id: "footer-gifts", label: "Gifts", type: "url", value: "/collections/gifts", footerGroup: "explore" }, { id: "footer-shop", label: "Everything", type: "url", value: "/collections/all", footerGroup: "explore" },
        { id: "footer-page-demo-about", label: "About", type: "page", value: "about", footerGroup: "connect" }, { id: "footer-page-demo-shipping-returns", label: "Delivery and returns", type: "page", value: "shipping-returns", footerGroup: "connect" }, { id: "footer-page-demo-contact", label: "Contact", type: "page", value: "contact", footerGroup: "connect" }, { id: "footer-track", label: "Track order", type: "url", value: "/track", footerGroup: "connect", hidden: true },
      ],
    },
    footerGroups: [{ id: "explore", heading: "" }, { id: "connect", heading: "" }],
  },
  bookings: {
    notice: "Booking is open. Pick a day online",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: { layout: "clear", linkStyle: "shop", height: "full", headingSize: 44, mobileHeadingSize: 42, wordsLeft: 39, wordsTop: 57, wordsWidth: 24.5, wordsAlign: "center", phoneImageUrl: at("walk"), phoneWordsAt: "foot", textColor: "#14233a", eyebrow: "", title: "An hour set aside just for you", body: "", captionLeft: "", captionRight: "", ctaText: "Book a time", ctaUrl: "/book", imageUrl: at("hero"), imageAlt: "A drawing of two people pulling a blue jacket between them" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "ImageCollageSection", settings: { layout: "joined", wordsAt: "under", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 440, items: [
          { title: "One to one", caption: "Time with one of us, at your pace.", linkText: "Book a time", imageUrl: at("fitting"), alt: "A drawing of a maker standing at a sewing machine", linkUrl: "/book" },
          { title: "Small classes", caption: "A few people round one table.", linkText: "See the times", imageUrl: at("sewclose"), alt: "A drawing of two hands working at a sewing machine", linkUrl: "/book" } ] } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "Times and prices" } },
        { type: "ImageWithTextSection", settings: { design: "band", layout: "image-left", bandWords: "apart", showDrawing: true, panelColor: "#14233a", panelTextColor: "#ffffff", eyebrow: "", title: "Change it if you need to", body: "Plans move. Use the link in your confirmation to pick another time, up to a day before.", ctaText: "Ask us", ctaUrl: "/page/contact", imageUrl: at("cut"), imageAlt: "A drawing of hands trimming cloth with small gold scissors" } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 420, items: [{ title: "", imageUrl: at("trio"), imageUrl__focalX: 50, imageUrl__focalY: 78, alt: "A drawing of three people standing side by side in blue", linkUrl: "" }] } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Four people who make time", showTitle: true, showBody: true, imageUrl: at("sewwide"), imageAlt: "A drawing of a person at a white sewing machine" } },
      ],
    },
  },
  extra: {
    sentenceWords: true, photosNoBackdrop: true, headingTracking: -0.025, wordmarkTracking: -0.045, logoColor: "#14233a", showQtyStepper: false, phoneHeaderSolid: true, phoneNameSide: "left", hideHeaderLine: true, pageWidth: "full", baseFontSize: 17, pageGrid: true, pageGridSide: 48, pageGridGap: 16, pageGridRow: 72, pageGridSpace: 128, contentWidthMode: "margins", contentSideMargin: 3,
    pageTitleSizePx: 60, pageTitleSizePxMobile: 44, pageTitleWeight: "600", pageTitleUppercase: false, pageTextWidthPx: 680, pageBodySize: "lg", pageShowEyebrow: false, pageShowRule: false, utilityPagesDesign: "open",
    transparentHeader: true, headerRowHeight: 84, headerActionsAsWords: true, headerWordsSize: 17, hideHeaderAccount: true, phoneHeaderBagOnly: true, wordmarkWeight: 700, wordmarkSize: 2, wordmarkSizePhone: 28, navLinkSize: 17, navLinkWeight: "400", navLinkOpacity: 1, navGap: 28, navShopLink: "only",
    mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuFooterColours: true, phoneMenuLinkSize: 46, phoneMenuDrawing: true, phoneMenuDrawingSize: 120, phoneMenuDrawingSide: "left",
    shopDrawingUrl: "/starters/drawings/darn.svg", shopDrawingOneColour: true, shopDrawingColor: "#d99a4e",
    catalogHeadingSize: 60, catalogHeadingSizeMobile: 44, showCollectionMeta: false, showCatalogControls: false, shopControlsStyle: "plain", showShopFilterBar: true, shopFilterBarLook: "words", shopFilterBarInStock: false, shopFilterBarCounts: false, showCategoryChips: false,
    cardTitleSize: 17, cardTitleWeight: "600", cardPriceSize: 17, cardPriceWeight: "400", cardLine1: "material", showCardCreator: false, showQuickView: false,
    productImageLayout: "stack", productDetailsLayout: "sections", pdpDescriptionFirst: true, pdpSwatchStyle: "photos", pdpChoiceHeads: true, pdpSizeLink: true, pdpChipColumns: 5, pdpChipBg: "#ffffff", pdpChipBorderColor: "#c6ccd9", pdpChipTextColor: "#14233a", pdpChipTextSize: 17, pdpTitleSize: 44, pdpTitleSizeMobile: 34, pdpPriceSize: 22, pdpDescSize: 17,
    pdpStickyBar: false, pdpDeliveryLine: true, pdpDeliveryLink: "/page/shipping-returns", pdpViewerButtonShape: "photo", showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false,
    hideNewsletter: false, footerBigName: true, footerPhotoUrl: at("cloth"), footerPhotoShade: 62, footerSignupSize: 44, footerSignupBox: "box", footerSignupBoxBg: "#ffffff", footerLinksSpace: 96, footerColumnGap: 16, footerPaddingY: 96, footerPaddingYMobile: 64, footerTextSize: 17, showFooterAccentLine: false, showPaymentBadges: false, showSocialInFooter: false, showFooterLegalHeading: false,
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large", page404: { pagePhotoPlace: "behind", pagePhotoUrl: at("lost"), pagePhotoUrl__focalX: 30, pagePhotoUrl__focalY: 100, pagePhotoAlt: "A drawing of someone bending right over, arms out, looking at the floor" },
    bagSummaryColor: "#ffffff", relatedHeadingSize: 36, relatedHeadingSizeMobile: 30, cartDrawerShowExpress: false, cartDrawerQtyStyle: "line", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, buttonColor: "#14233a", buttonHoverBgColor: "#23406b",
  },
};
