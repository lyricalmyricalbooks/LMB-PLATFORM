// Mural (sample brand Ordway), 29 December 2026: the shop is one wall of joined cells, from the first screen to the foot of the page.
// The idea is in how the page is built, not in what it sells: any products fill it, with any photos (docs/agent-notes/studio/2026-12-29-mural-starter.md).
import type { Recipe } from "./starterMaker";
const at = (n: string) => `/starters/ordway/${n}.webp`;
const JACKETS = "Jackets", TOPS = "Tops", BOTTOMS = "Bottoms", EXTRAS = "Accessories";
const LETTERS = ["XS", "S", "M", "L", "XL"];
/** The word the shop page can sort clothes by; a bag or a boot has none. */
const CUT: Record<string, string> = { "Straight, ends at the hip": "Straight", "Close, with long sleeves": "Close", "High waist, wide leg": "Wide", "Short and boxy": "Boxy", "Straight and easy": "Straight", "Wide and a little short": "Boxy", "High waist, straight leg": "Straight", "Loose": "Loose", "Below the knee": "Long", "Roomy": "Loose" };
const p = (title: string, file: string, category: string, price: number, cloth: string, fit: string, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], description, kind: "clothing", material: cloth, ...(CUT[fit] && { details: { Cut: CUT[fit] } }), options: [{ name: "Size", values: LETTERS }],
  detailRows: [{ key: "custom:cloth", label: "Made of", value: cloth }, { key: "custom:fit", label: "Fit", value: fit }, { key: "custom:washing", label: "Washing", value: "Cold, then hang it up" }, { key: "specMaterial", label: "", value: "", hidden: true }], ...more,
});
const colours = (hues: Record<string, string>) => ({ name: "Colour", values: Object.keys(hues) });
const BLUES = { Blue: "#5d83c4", Black: "#3a3b40", Ecru: "#e9dfc6" }, KNITS = { Orange: "#f08a3c", Green: "#2f7a55" };

export const ORDWAY: Recipe = {
  id: "starter-mural", name: "Mural", brand: "Ordway",
  mood: "Products from edge to edge: one wall of joined photos, big narrow letters and a row of choices you can't miss",
  bestFor: ["Shops with a lot to show", "Photos of every kind", "Brands with a short, strong name"],
  colours: { paper: "#e4e5e4", ink: "#131415", soft: "#d8dad9", muted: "#4d5051", line: "#131415", accent: "#a2341d", onAccent: "#ffffff", footer: "#131415", onFooter: "#ffffff", footerMuted: "#c9cccb" },
  fonts: { heading: "Saira Extra Condensed", headingWeight: 800, body: "Inter" },
  frame: { header: ["boxes"], product: ["panels"], card: [""], shop: ["wall"], footer: ["links"], bag: ["right"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "", shopHeading: "Everything", shopIntro: "A few good things, picked to go together.",
  sizeGuide: "XS: extra small\nS: small\nM: medium\nL: large\nXL: extra large\n\nBetween two sizes? Tell us and we will help you choose.",
  products: [
    p("Denim jacket", "denim", JACKETS, 180, "13 oz cotton", "Straight, ends at the hip", "Stiff on the first day and yours by the end of the month. The pockets are deep enough for gloves.", {
      options: [colours(BLUES), { name: "Size", values: LETTERS }], swatches: { Colour: BLUES }, morePhotos: [at("denim2"), at("denim-black"), at("denim-ecru")], choicePhotos: { Blue: [at("denim")], Black: [at("denim-black")], Ecru: [at("denim-ecru")] }, soldOutChoices: ["XL"], goesWith: ["Mint trousers", "Boots"] }),
    p("Rib jumper", "jumper", TOPS, 120, "Lambswool", "Close, with long sleeves", "Knitted in a thick rib that springs back when you push up the sleeves.", {
      options: [colours(KNITS), { name: "Size", values: LETTERS }], swatches: { Colour: KNITS }, morePhotos: [at("jumper2"), at("jumper-green")], choicePhotos: { Orange: [at("jumper")], Green: [at("jumper-green")] }, goesWith: ["Cream trousers", "Beanie"] }),
    p("Cream trousers", "cream", BOTTOMS, 135, "Cotton twill", "High waist, wide leg", "Wide from the hip down, with a crease that stays in. They hide a boot nicely.", { goesWith: ["Rib jumper", "Boots"] }),
    p("Zip jacket", "zip", JACKETS, 160, "Cotton, lined", "Short and boxy", "A jacket for the weeks between coats. The zip works from both ends.", { goesWith: ["Boxy tee", "Backpack"] }),
    p("Knit polo", "polo", TOPS, 95, "Fine cotton knit", "Straight and easy", "A collar for people who don't like shirts.", { goesWith: ["Cream trousers", "Duffel"] }),
    p("Boots", "boots", EXTRAS, 220, "Leather, rubber sole", "True to size", "Sewn all the way round, so a cobbler can put a new sole on.", { options: [{ name: "Shoe size", values: ["37", "38", "39", "40", "41", "42", "43", "44"] }], goesWith: ["Mint trousers", "Denim jacket"] }),
    p("Boxy tee", "tee", TOPS, 48, "Heavy cotton", "Wide and a little short", "Thick enough to keep its shape. We make it in the one yellow because it's the right yellow.", { goesWith: ["Mint trousers", "Zip jacket"] }),
    p("Mint trousers", "mint", BOTTOMS, 135, "Cotton twill", "High waist, straight leg", "The same trousers as the cream ones, cut straighter.", { goesWith: ["Boxy tee", "Boots"] }),
    p("Beanie", "beanie", EXTRAS, 34, "Lambswool", "Fits most heads", "Folds once or twice, depending on your ears.", { options: [], goesWith: ["Rib jumper", "Hoodie"] }),
    p("Quilted jacket", "quilt", JACKETS, 210, "Cotton, wool filling", "Loose", "Warm without the bulk. It fits under a raincoat when the weather turns.", { soldOut: true, goesWith: ["Hoodie", "Skirt"] }),
    p("Skirt", "skirt", BOTTOMS, 110, "Cotton twill", "Below the knee", "Two proper pockets and enough room to ride a bike.", { goesWith: ["Knit polo", "Boots"] }),
    p("Duffel", "duffel", EXTRAS, 140, "Waxed cotton", "45 litres", "Three days of clothes and a pair of shoes. The strap comes off.", { options: [], goesWith: ["Backpack", "Zip jacket"] }),
    p("Hoodie", "hoodie", TOPS, 98, "Brushed cotton", "Roomy", "Soft on the inside, and the hood is lined so it holds its shape.", { goesWith: ["Skirt", "Beanie"] }),
    p("Backpack", "pack", EXTRAS, 125, "Waxed cotton", "18 litres", "Fits a laptop, a lunch and a jumper, in that order.", { options: [], goesWith: ["Duffel", "Zip jacket"] }),
  ],
  // Sold as any shop: some of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-mural", "Denim jacket", "New in"], ["juniper-catalogue", "Large notebook, blue", "New in"], ["starter-larder", "Cinnamon knots, box of 6", "New in"], ["starter-mural", "Duffel", "New in"],
    ["starter-mural", "Rib jumper", "Favourites"], ["starter-workshop", "Ribbed mug", "Favourites"], ["starter-toolroom", "Echeveria", "Favourites"], ["starter-mural", "Quilted jacket", "Favourites"],
    ["juniper-slow-season", "Glass candle", "Gifts"], ["starter-mural", "Backpack", "Gifts"], ["starter-mural", "Boots", "Gifts"], ["starter-salon", "Everyday shampoo", "Gifts"],
    ["starter-mural", "Beanie", "Everyday"], ["juniper-catalogue", "Pencils, pack of 6", "Everyday"], ["starter-mural", "Boxy tee", "Everyday"], ["starter-larder", "Country sourdough", "Everyday"],
  ],
  pages: {
    heroPage: [
      { type: "ProductShowcaseGridSection", settings: { gridStyle: "wall", title: "Good things, side by side", note: "A bit of everything we do. Start anywhere.", linkText: "See everything", linkUrl: "/collections/all", wordsAfter: 4, firstLarge: true, showBar: true, showPick: true, productSource: "all", productLimit: 12, columnsDesktop: 4, columnsMobile: 2, overlayOpacity: 0, paddingTop: 0, paddingBottom: 0, mobilePaddingTop: 0, mobilePaddingBottom: 0 } },
    ],
    productPage: [
      { type: "ProductMainSection", settings: {} },
      { type: "ProductRelatedSection", settings: {} },
    ],
  },
  shelves: ["New in", "Favourites", "Gifts", "Everyday"],
  starterPages: ["about", "shipping", "contact"],
  menus: {
    regions: { productReviewsVisible: false },
    navOneList: true, navOrder: ["shop", "page:demo-about", "page:demo-contact"],
    menus: {
      header: [],
      footer: [
        { id: "footer-new", label: "New in", type: "url", value: "/collections/new-in", footerGroup: "explore" }, { id: "footer-favourites", label: "Favourites", type: "url", value: "/collections/favourites", footerGroup: "explore" }, { id: "footer-gifts", label: "Gifts", type: "url", value: "/collections/gifts", footerGroup: "explore" }, { id: "footer-everyday", label: "Everyday", type: "url", value: "/collections/everyday", footerGroup: "explore" },
        { id: "footer-page-demo-shipping-returns", label: "Delivery and returns", type: "page", value: "shipping-returns", footerGroup: "help" }, { id: "footer-track", label: "Track order", type: "url", value: "/track", footerGroup: "help" },
        { id: "footer-page-demo-about", label: "About", type: "page", value: "about", footerGroup: "connect" }, { id: "footer-page-demo-contact", label: "Contact", type: "page", value: "contact", footerGroup: "connect" },
      ],
    },
    footerGroups: [{ id: "explore", heading: "" }, { id: "help", heading: "" }, { id: "connect", heading: "" }],
  },
  bookings: {
    notice: "",
    pages: {
      heroPage: [
        { type: "ImageCollageSection", settings: { layout: "tiles", pageTop: true, title: "", paddingTop: 0, paddingBottom: 0, mobilePaddingTop: 0, mobilePaddingBottom: 0, items: [
          { title: "Time with\nus", linkUrl: "/book", tileColor: "#a2341d", tileTextColor: "#ffffff" },
          { imageUrl: "/starters/wabash/clear/class.webp", title: "Classes", linkUrl: "/book", alt: "A drawing of someone teaching at a board" },
          { imageUrl: "/starters/palmerston/clear/room.webp", title: "Visits", linkUrl: "/book", alt: "A drawing of two armchairs and a lamp" },
          { imageUrl: "/starters/wabash/clear/pair.webp", title: "Lessons", linkUrl: "/book", alt: "A drawing of two people in aprons" },
          { imageUrl: "/starters/tarlow/kit.jpg", title: "Gifts", linkUrl: "/book", alt: "A drawing of a gift box" },
          { title: "Pick a\ntime", caption: "Book a time", linkUrl: "/book", tileColor: "#131415", tileTextColor: "#ffffff" },
          { imageUrl: "/starters/palmerston/clear/mirror.webp", title: "Appointments", linkUrl: "/book", alt: "A drawing of someone looking in a round mirror" },
          { imageUrl: "/starters/pellerin/two.jpg", title: "Days out", linkUrl: "/book", alt: "A drawing of two people with backpacks" } ] } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "Do I need to bring anything?", answer: "No. Just yourself." }, { question: "Can someone else come instead of me?", answer: "Yes. Tell us their name in the notes." } ] } },
      ],
      "page:about": [
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 720, photoHeightPhone: 320, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: "/starters/ordway/crew.webp", imageUrl__focalX: 50, imageUrl__focalY: 50, alt: "A drawing of four people side by side, on yellow" }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "A few people and a lot of time for you", showTitle: true, showBody: true } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
      ],
    },
  },
  extra: {
    // Paid, unpaid and a form's mistake sit on the raised panel here, a little darker than the page.
    successColor: "#185a3e", warningColor: "#6b5315", dangerColor: "#a2341d",
    sentenceWords: true, photosNoBackdrop: true, headingTracking: 0, wordmarkTracking: -0.01, logoColor: "#131415", showQtyStepper: false, pageWidth: "full", baseFontSize: 16, pageGrid: true, pageGridSide: 24, pageGridSidePhone: 16, pageGridGap: 16, pageGridRow: 48, pageGridSpace: 80,
    pageTitleSizePx: 120, pageTitleSizePxMobile: 64, pageTitleWeight: "800", pageTitleUppercase: false, pageTextWidthPx: 680, pageBodySize: "lg", pageShowEyebrow: false, pageShowRule: false, utilityPagesDesign: "open",
    headerRowHeight: 64, headerLineColor: "#131415", headerActionsAsWords: true, headerWordsSize: 15, hideHeaderAccount: true, phoneHeaderBagOnly: true, wordmarkWeight: 800, wordmarkSize: 2.4, wordmarkSizePhone: 32, navLinkSize: 15, navLinkWeight: "500", navLinkOpacity: 1, navGap: 24, navShopLink: "only",
    mobileNavStyle: "icon", phoneMenuFullScreen: true, phoneMenuWord: true, phoneMenuFooterColours: true, phoneMenuLinkSize: 56,
    wallLineWidth: 1.5, wallCellHeight: 480, wallLargeColor: "#a2341d", wallWordsColor: "#131415", shopWallLarge: true, shopWallWords: true, shopWallWordsAfter: 4,
    catalogHeadingSize: 76, catalogHeadingSizeMobile: 40, showCollectionMeta: false, showCatalogControls: false, shopControlsStyle: "plain", showShopFilterBar: true, shopFilterBarLook: "joined", shopFilterBarPick: true, shopFilterBarInStock: false, shopFilterBarCounts: true, showCategoryChips: false,
    cardTitleSize: 15, cardTitleWeight: "600", cardPriceSize: 15, cardPriceWeight: "600", showCardCreator: false, showQuickView: false, showCardWishlist: false, showCardHoverPhoto: true,
    productDetailsLayout: "sections", productDetailsLayoutPhone: "accordions", pdpDescriptionFirst: true, pdpSizeLink: true, pdpTitleSize: 92, pdpTitleSizeMobile: 60, pdpPriceSize: 64, pdpDescSize: 17,
    pdpStickyBar: false, showPdpTaxNote: false, showPdpWishlist: false, pdpShowBreadcrumb: false, pdpShowStock: false,
    relatedLook: "wall", relatedLimit: 2,
    hideNewsletter: true, hideFooterBrand: true, footerBigName: true, footerNameFit: true, footerNameLast: true, footerTextSize: 15, footerPaddingY: 64, footerPaddingYMobile: 44, showFooterAccentLine: true, footerAccentLineWidth: 2, footerAccentColor: "#e4e5e4", footerGroupHeadingsAccent: false, showFooterDividers: false, footerLinksAlign: "spread", footerColumnGap: 120, showPaymentBadges: false, showSocialInFooter: false, showFooterLegalHeading: false,
    showNotFoundSearch: false, showNotFoundProducts: false, notFoundDesign: "large", page404: { pagePhotoPlace: "behind", pagePhotoUrl: at("lost"), pagePhotoUrl__focalX: 24, pagePhotoUrl__focalY: 50, pagePhotoAlt: "A drawing of someone kicking one leg up, on a pale blue wall" },
    cartDrawerShowExpress: false, cartDrawerQtyStyle: "line", cartDrawerShowCount: false, cartDrawerShowDeliveryNote: false, cartDrawerShowShippingPreview: false, cartDrawerShowCheckoutArrow: false, showFreeShipBar: false,
    showAnnouncement: false, showRecentlyViewed: false, cartDrawerItemTitleSize: 18, buttonColor: "#a2341d", buttonTextColor: "#ffffff", buttonHoverBgColor: "#131415", buttonHoverTextColor: "#ffffff",
  },
};
