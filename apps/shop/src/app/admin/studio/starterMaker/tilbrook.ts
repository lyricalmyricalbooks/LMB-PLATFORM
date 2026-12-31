// Homeware: cups, bowls and vases (sample brand Tilbrook). Built on 24 December 2026 from a design the owner approved as a
// picture first, page by page. One photographer's pictures of one room; the only colour is the red of the leaves in them.
import type { Recipe } from "./starterMaker";
import { plainRow } from "./recipeParts";
const at = (n: string) => `/starters/tilbrook/clear/${n}.webp`;
const CUPS = "Cups", BOWLS = "Bowls and plates", VASES = "Vases", SERVING = "Serving";
const p = (title: string, file: string, category: string, price: number, description: string, dimensions: string, holds: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [], description, kind: "other", details: { Material: material }, dimensions, material, care: material === "Stoneware" ? "Dishwasher and microwave safe" : "Wash by hand, then dry",
  detailRows: [{ key: "specDimensions" }, ...(holds ? [{ key: "custom:holds", label: "Holds", value: holds }] : []), { key: "specMaterial" }, { key: "specCare" }], ...more,
});

export const TILBROOK: Recipe = {
  id: "starter-homeware", name: "Homeware", brand: "Tilbrook",
  mood: "One large picture with your headline on its empty side, four products across, and lots of white",
  bestFor: ["Small ranges", "Calm, quiet pages", "Shops with good pictures"],
  colours: { paper: "#ffffff", ink: "#1f1613", soft: "#ebe7e1", muted: "#6b5f59", line: "#ddd6cf", accent: "#4d1812", onAccent: "#ffffff", footer: "#4d1812", onFooter: "#f3ece6", footerMuted: "#dcc9c0" },
  fonts: { heading: "Albert Sans", headingWeight: 400, body: "Albert Sans" },
  frame: { header: ["modern"], product: ["gallery"], card: ["line"], shop: [""], footer: ["signup"], bag: ["page"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "", shopHeading: "Shop", shopIntro: "",
  products: [
    p("Clay tumbler", "tumbler-clay", CUPS, 24, "A straight-sided cup with no handle and a rough, unglazed outside. The inside is glazed, so coffee doesn't stain it. It sits well in the hand and two will stack.", "9 cm tall, 8 cm across", "280 ml", "Stoneware", { morePhotos: [at("cup-vase"), at("cup-books"), at("cup-chair"), at("topdown"), at("tumbler-white")], options: [{ name: "Finish", values: ["Clay", "Speckled"] }], choicePhotos: { Clay: [at("tumbler-clay")], Speckled: [at("tumbler-white")] }, goesWith: ["Teapot", "Round board", "Pasta bowl", "Ribbed carafe"] }),
    p("Tall vase", "vase-tall", VASES, 58, "Wide enough at the neck for a branch or a whole bunch. It's heavy at the bottom, so it doesn't tip.", "31 cm tall, 14 cm across", "2 litres", "Stoneware", { morePhotos: [at("light")] }),
    p("Breakfast bowl", "bowls", BOWLS, 22, "Deep enough for cereal, shallow enough for eggs. The foot is left bare so it doesn't slide.", "15 cm across, 7 cm tall", "600 ml", "Stoneware", { morePhotos: [at("shelf")] }),
    p("Stoneware jug", "jug", SERVING, 62, "Pours without dripping, which took us four tries. We use it for water at lunch and flowers after.", "22 cm tall", "1.4 litres", "Stoneware", { morePhotos: [at("shelf")] }),
    p("Dipped mug", "mugs", CUPS, 28, "Glazed to halfway, so the part you hold isn't slippery. The handle fits three fingers.", "9 cm tall, 8 cm across", "300 ml", "Stoneware", { morePhotos: [at("stacks")] }),
    p("Pasta bowl", "plates", BOWLS, 26, "A wide rim to rest a fork on. They stack six high in a normal cupboard.", "23 cm across, 4 cm tall", "", "Stoneware", { morePhotos: [at("shelf")] }),
    p("Pleated vase", "vase-pleated", VASES, 52, "The folds are pressed in by hand while the clay is soft, so no two are quite the same.", "24 cm tall, 12 cm across", "1.2 litres", "Stoneware", { soldOut: true, morePhotos: [at("table-carafe")] }),
    p("Speckled tumbler", "tumbler-white", CUPS, 24, "The same shape as the clay one, glazed all over. The specks are iron in the clay.", "9 cm tall, 8 cm across", "280 ml", "Stoneware", { morePhotos: [at("stacks")] }),
    p("Ribbed carafe", "carafe", SERVING, 44, "Fits in a fridge door. The ribs give you something to hold when it's cold and wet.", "26 cm tall", "1 litre", "Stoneware", { morePhotos: [at("table-carafe")] }),
    p("Teapot", "teapot", SERVING, 68, "Makes three cups. The lid stays on when you pour the last one.", "14 cm tall", "900 ml", "Stoneware", { morePhotos: [at("shelf")] }),
    p("Walnut bowl", "walnut-bowls", BOWLS, 46, "Turned from one piece and finished with oil. Rub a little more in twice a year.", "20 cm across, 7 cm tall", "", "Walnut", { morePhotos: [at("table")] }),
    p("Round board", "board", SERVING, 54, "For bread, cheese or carrying four cups at once. One side is flat, the other has a lip.", "34 cm across, 2 cm thick", "", "Walnut", { morePhotos: [at("flatlay")] }),
  ],
  // Sold as any shop: its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-homeware", "Clay tumbler", "New in"], ["starter-homeware", "Tall vase", "New in"], ["starter-homeware", "Breakfast bowl", "New in"], ["starter-homeware", "Stoneware jug", "New in"],
    ["starter-residence", "Clay pendant lamp", "For home"], ["starter-residence", "Oak floor lamp", "For home"], ["starter-homeware", "Walnut bowl", "For home"], ["starter-homeware", "Round board", "For home"],
    ["starter-homeware", "Pleated vase", "Gifts"], ["starter-homeware", "Teapot", "Gifts"], ["juniper-slow-season", "Glazed cup candle", "Gifts"], ["starter-salon", "Fig room diffuser", "Gifts"],
    ["starter-homeware", "Dipped mug", "Everyday"], ["starter-homeware", "Speckled tumbler", "Everyday"], ["starter-homeware", "Pasta bowl", "Everyday"], ["juniper-catalogue", "Pocket notebook", "Everyday"], ["aurel-editorial", "Phone pouch, pink", "Everyday"], ["starter-salon", "Detangling brush", "Everyday"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "clear", linkStyle: "shop", height: "full", headingSize: 88, mobileHeadingSize: 48, phoneImageUrl: at("hero-phone"), textColor: "#1f1613", eyebrow: "", title: "A few good things we use ourselves", body: "", captionLeft: "", captionRight: "", ctaText: "Shop all", ctaUrl: "/collections/all", imageUrl: at("hero"), imageAlt: "A drawing of a tall vase of dark red leaves, a clay cup and a jug" } },
      plainRow("New in", "See everything", "/collections/all", { headingSize: 40, mobileHeadingSize: 30, paddingTop: 88, mobilePaddingTop: 56, productSource: "all", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 980, items: [
        { title: "Gifts", imageUrl: at("dark"), alt: "A drawing of a vase of red leaves", linkUrl: "/collections/gifts", tileTextColor: "#1f1613" },
        { title: "Everyday", imageUrl: at("stacks"), alt: "A drawing of stacked cups", linkUrl: "/collections/everyday", tileTextColor: "#1f1613" } ] } },
      { type: "ProductShowcaseGridSection", settings: { gridStyle: "names", overlayOpacity: 0, headingSize: 40, mobileHeadingSize: 30, eyebrow: "", title: "On the shelf", linkText: "", linkUrl: "/collections/all", leadImageUrl: at("shelf"), leadImageAlt: "A drawing of cups, bowls, a jug and a teapot on three shelves", leadLinkUrl: "/collections/all", productSource: "manual", productSort: "picked", manualSlugs: "clay-tumbler, speckled-tumbler, dipped-mug, stoneware-jug, breakfast-bowl, pasta-bowl, walnut-bowl, teapot", productLimit: 8 } },
      { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 440, items: [{ title: "", imageUrl: at("flatlay"), alt: "A drawing of bowls, cups and boards seen from above", linkUrl: "" }] } },
      { type: "MulticolumnSection", settings: { cardStyle: "notes", paddingTop: 88, paddingBottom: 88, mobilePaddingTop: 56, mobilePaddingBottom: 56, title: "", subtitle: "", columns: 3, align: "left", items: [
        { title: "Delivery", body: "Orders leave within two working days, wrapped in paper and card." },
        { title: "Returns", body: "You have 30 days to change your mind. Send it back unused and we refund you." },
        { title: "Breakages", body: "If something arrives broken, send us a photo and we post another one." } ] } },
    ],
  },
  shelves: ["New in", "For home", "Gifts", "Everyday"],
  starterPages: ["about", "shipping", "contact"],
  // The sample shop's own: a real shop's reviews show, and its shop page has no photo until the owner picks one.
  menus: {
    regions: { productReviewsVisible: false }, shopPhotoUrl: at("table"), shopPhotoAlt: "A drawing of a table with bowls and a jug",
    navOneList: true, navOrder: ["shop", "page:demo-about", "menu:delivery", "page:demo-contact"],
    menus: {
      header: [{ id: "delivery", label: "Delivery", type: "page", value: "shipping-returns" }],
      footer: [
        { id: "footer-shop", label: "Shop", type: "url", value: "/collections/all", footerGroup: "explore" }, { id: "footer-page-demo-about", label: "About", type: "page", value: "about", footerGroup: "explore" }, { id: "footer-page-demo-contact", label: "Contact", type: "page", value: "contact", footerGroup: "explore" },
        { id: "footer-page-demo-shipping-returns", label: "Delivery", type: "page", value: "shipping-returns", footerGroup: "connect" }, { id: "returns", label: "Returns", type: "page", value: "shipping-returns", footerGroup: "connect" }, { id: "bag", label: "Bag", type: "url", value: "/cart", footerGroup: "connect" }, { id: "footer-track", label: "Track order", type: "url", value: "/track", footerGroup: "connect", hidden: true },
      ],
    },
    footerGroups: [{ id: "explore", heading: "" }, { id: "connect", heading: "" }],
  },
  bookings: {
    notice: "Booking is open. Choose a day and a time",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: { layout: "clear", linkStyle: "shop", height: "full", headingSize: 88, mobileHeadingSize: 48, phoneImageUrl: at("hero-phone"), textColor: "#1f1613", eyebrow: "", title: "Come and spend an hour with us", body: "", captionLeft: "", captionRight: "", ctaText: "Book a time", ctaUrl: "/book", imageUrl: at("hero"), imageAlt: "A drawing of a tall vase of dark red leaves, a clay cup and a jug" } },
        { type: "ServiceMenuSection", settings: { eyebrow: "", align: "left", title: "What you can book", showDescription: false, headingSize: 40, mobileHeadingSize: 30 } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, items: [
          { title: "Visits", imageUrl: at("armchair"), alt: "A drawing of a leather armchair beside a stool with a cup", linkUrl: "/book", tileTextColor: "#1f1613" },
          { title: "Classes", imageUrl: at("room"), alt: "A drawing of a wooden table with a vase and a clay cup", linkUrl: "/book", tileTextColor: "#1f1613" } ] } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "MulticolumnSection", settings: { cardStyle: "notes", paddingTop: 88, paddingBottom: 88, mobilePaddingTop: 56, mobilePaddingBottom: 56, title: "", subtitle: "", columns: 3, align: "left", items: [
          { title: "Changing your time", body: "Use the link in your confirmation, up to a day before." },
          { title: "Reminders", body: "We write to you the day before, so you don't have to remember." },
          { title: "Running late", body: "Send us a message and we'll do our best to fit you in." } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "We keep our days unhurried", showTitle: true, showBody: true, imageUrl: at("chair"), imageAlt: "A drawing of a wooden chair" } },
      ],
    },
  },
  extra: { sentenceWords: true, hideHeaderLine: true, pageWidth: "full", pageTitleSizePx: 88, pageTitleSizePxMobile: 48, pageTitleWeight: "400", pageTextWidthPx: 680, pageBodySize: "lg", pageShowEyebrow: false, pageShowRule: false, showFooterLegalHeading: false, utilityPagesDesign: "open", wordmarkWeight: 500, phoneHeaderBagOnly: true, pdpQtyBesideCta: true, pdpStickyBar: false, cartDrawerShowExpress: false, cartDrawerQtyStyle: "line", navGap: 32, pdpDeliveryLine: true, pdpDeliveryLink: "/page/shipping-returns", hideNewsletter: false, showNotFoundSearch: false, showNotFoundProducts: false, showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false, showCollectionMeta: false, showCatalogControls: false, shopControlsStyle: "plain", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, showFreeShipBar: false, cartDrawerShowCheckoutArrow: false, hideHeaderAccount: true, navShopLink: "only", showShopFilterBar: true, shopFilterBarLook: "words", shopFilterBarInStock: false, shopFilterBarCounts: false, showCategoryChips: false, pdpViewerButtonShape: "photo", footerLinksSpace: 192, footerColumnGap: 80, footerPaddingY: 112, footerPaddingYMobile: 72, showFooterAccentLine: false, showPaymentBadges: false, showSocialInFooter: false, footerTextSize: 17, pageTitleUppercase: false, showAnnouncement: false, pageGrid: true, productImageLayout: "grid", productDetailsLayout: "sections", pdpDescriptionFirst: true, pdpSwatchStyle: "photos", shopDrawingUrl: "/starters/drawings/branch.svg", shopDrawingOneColour: true, footerDrawing: true, footerDrawingSize: 760, notFoundDrawing: true, notFoundDesign: "large", mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuFooterColours: true, phoneMenuLinkSize: 52, headerActionsAsWords: true, headerWordsSize: 17, headerRowHeight: 88, phoneMenuDrawing: true, showQuickView: false, contentWidthMode: "margins", contentSideMargin: 3, navCentred: true, transparentHeader: true, catalogHeadingSize: 88, catalogHeadingSizeMobile: 48, cardTitleSize: 17, cardTitleWeight: "400", cardPriceSize: 17, cardPriceWeight: "400", navLinkSize: 17, navLinkWeight: "400", navLinkOpacity: 1, pdpTitleSize: 64, pdpTitleSizeMobile: 44, pdpPriceSize: 24, pdpDescSize: 17, buttonColor: "#4d1812", buttonHoverBgColor: "#35100c", buttonRadius: 0, baseFontSize: 17 },
};
