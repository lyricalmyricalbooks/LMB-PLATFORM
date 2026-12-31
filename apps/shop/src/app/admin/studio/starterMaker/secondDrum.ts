// Riso Press (sample brand Second Drum). Built on 25 December 2026, when the owner asked for the old Riso Press look as a
// whole website: its black page, one hot red, heavy capitals, outlined boxes and hard offset shadows, now with a sample
// shop of its own. Its pictures are flat drawings printed to look like two or three inks (31 December 2026, at the owner's ask); the
// earlier photo pictures stay beside them for shops already using them.
import type { Recipe } from "./starterMaker";
import { plainRow } from "./recipeParts";
const at = (n: string) => `/starters/second-drum/drawn/${n}.webp`;
const PRINTS = "Prints", POSTERS = "Posters", ZINES = "Zines", CARDS = "Cards";
const A3 = "29.7 × 42 cm";
const p = (title: string, file: string, category: string, price: number, ink: string, inks: string, dimensions: string, run: string, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}2`)], description, dimensions, details: { "Main colour": ink },
  detailRows: [{ key: "custom:inks", label: "Inks", value: inks }, { key: "specDimensions" }, { key: "custom:paper", label: "Paper", value: category === ZINES ? "120 gsm uncoated" : category === CARDS ? "300 gsm card" : "200 gsm uncoated" }, { key: "custom:run", label: "Printed", value: run }, { key: "specEdition", hidden: true }], ...more,
});
const SIZES = { options: [{ name: "Size", values: ["A4", "A3"] }], choicePrices: { A3: 38 } };
const print = (title: string, file: string, ink: string, inks: string, description: string, more: Record<string, unknown> = {}) => p(title, file, PRINTS, 24, ink, inks, "A4 (21 × 29.7 cm) or A3 (29.7 × 42 cm)", "Run of 150", description, { ...SIZES, ...more });
const caps = { textTransform: "uppercase" };
const grid = { ...caps, headingSize: 56, mobileHeadingSize: 36, gridStyle: "", imageAspectRatio: "4:5" };

export const SECOND_DRUM: Recipe = {
  id: "starter-riso", name: "Riso Press", brand: "Second Drum",
  mood: "A black page, one hot red, heavy capitals, boxed products with hard shadows, and your name across the foot",
  bestFor: ["Bold small brands", "Loud colour", "Short, punchy words"],
  colours: { paper: "#000000", ink: "#ffffff", soft: "#161616", muted: "#b9b6b0", line: "#4b4946", accent: "#e8402a", onAccent: "#100f0d", footer: "#e8402a", onFooter: "#100f0d", footerMuted: "#100f0d" },
  fonts: { heading: "Anton", headingWeight: 400, body: "Archivo" },
  frame: { header: ["classic"], product: [""], card: ["framed"], shop: [""], footer: ["wordmark"], bag: ["right"] },
  shape: { corners: 0, photo: "4:5", columns: 3 },
  notice: "Packed by hand · New things on the first Friday of the month · Sent within two days", shopHeading: "Everything we sell", shopIntro: "",
  products: [
    print("Good Dog", "dog", "Blue", "Blue and red", "Sat still for the photo, then ate the biscuit and left. Blue dots on a flat red ground.", { goesWith: ["Snapper", "Strawberry", "Call Your Mother", "Six postcards"] }),
    print("Snapper", "snapper", "Yellow", "Red, black and yellow", "Bought at the market, photographed, then cooked. The yellow goes down first and the scales are red on top of it."),
    p("Call Your Mother", "mother", POSTERS, 32, "Yellow", "Yellow, red and blue", A3, "Run of 200", "You know why. Hang it where you'll see it on a Sunday."),
    print("Strawberry", "berry", "Red", "Blue, red and green", "One strawberry, forty times its size. The seeds are gaps where the paper shows through."),
    p("Lemon, issue 4", "lemon", ZINES, 14, "Pink", "Pink, yellow and red", "14.8 × 21 cm", "Run of 300", "A zine about sour things. This one has figs in it, which the editor is still arguing about. 32 pages, stapled."),
    p("Hang Loose", "loose", POSTERS, 32, "Pink", "Pink and blue", A3, "Run of 200", "For the office, the van or the bathroom. The two inks cross at the wrist and make purple."),
    print("Cactus", "cactus", "Pink", "Pink, yellow and blue", "It has lived on the studio windowsill since we moved in and has never once been watered on purpose."),
    print("Heron", "heron", "Red", "Red and blue", "Blue over red makes the dark half of the bird. There is no black ink in it."),
    p("Look Both Ways", "ways", POSTERS, 32, "Black", "Black and red", A3, "Run of 200", "Someone crossing the road in the rain, seen from a fourth-floor window.", { soldOut: true }),
    p("Birds, Mostly", "birds", ZINES, 12, "Pink", "Pink, blue and red", "14.8 × 21 cm", "Run of 300", "Twenty-eight pages of pigeons, gulls and one heron. There is also a dog on page 19."),
    print("Orange", "orange", "Orange", "Yellow, red and blue", "Late afternoon, kitchen table. The orange is yellow and red dots, side by side."),
    p("Swimming Club", "swim", ZINES, 14, "Blue", "Green, red and blue", "14.8 × 21 cm", "Run of 250", "A year of swimming before work, by two people who don't like mornings. 36 pages, stapled."),
    p("A-OK", "okay", CARDS, 5, "Green", "Green, pink and blue", "10.5 × 14.8 cm", "Printed as needed", "A card for good news, or for no news. Blank inside, with a yellow envelope."),
    p("Six postcards", "pack", CARDS, 12, "Red", "Two or three inks each", "10.5 × 14.8 cm each", "Printed as needed", "Six of our prints at postcard size. Most people post five and keep one."),
  ],
  // Sold as any shop: its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-riso", "Snapper", "New in"], ["starter-riso", "Strawberry", "New in"], ["starter-riso", "Call Your Mother", "New in"], ["starter-riso", "Lemon, issue 4", "New in"], ["starter-riso", "Hang Loose", "New in"], ["starter-riso", "Cactus", "New in"],
    ["starter-riso", "Good Dog", "Favourites"], ["starter-riso", "Heron", "Favourites"], ["aurel-editorial", "Mini bag, orange", "Favourites"], ["juniper-catalogue", "Large notebook, blue", "Favourites"],
    ["starter-riso", "A-OK", "Gifts"], ["starter-riso", "Six postcards", "Gifts"], ["starter-riso", "Birds, Mostly", "Gifts"], ["aurel-editorial", "Bud vase, orange", "Gifts"],
    ["starter-riso", "Swimming Club", "Everyday"], ["starter-riso", "Orange", "Everyday"], ["starter-riso", "Look Both Ways", "Everyday"], ["aurel-editorial", "Faceted mug, blue", "Everyday"], ["juniper-catalogue", "Felt pen, 0.5 mm", "Everyday"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { ...caps, layout: "clear", eyebrow: "", title: "Good things\nin very loud\ncolour", body: "", ctaText: "See everything", ctaUrl: "/collections/all", linkStyle: "shop", captionLeft: "", captionRight: "", showScrollCue: false, wordsWidth: 48, wordsLeft: 4, wordsTop: 14, headingSize: 104, mobileHeadingSize: 52, textColor: "#100f0d", shadeOpacity: 0, imageUrl: at("opening"), phoneImageUrl: at("opening-phone"), imageAlt: "A drawing of a dalmatian in blue dots in front of a red sun, on yellow" } },
      plainRow("Just in", "Shop all", "/collections/all", { ...grid, productSource: "manual", productSort: "picked", manualSlugs: "snapper, strawberry, call-your-mother, lemon-issue-4, hang-loose, cactus", productLimit: 6, productLimitMobile: 6, columnsDesktop: 3 }),
      { type: "MarqueeSection", settings: { text: "New in ✦ Favourites ✦ Gifts ✦ Everyday", separator: "✦", speed: 40, fontSize: 84, headingLetters: true, bold: false, uppercase: true, background: "#ffc93c", color: "#100f0d" } },
      { type: "ImageWithTextSection", settings: { ...caps, design: "edge", headingSize: 72, mobileHeadingSize: 44, layout: "image-left", eyebrow: "", title: "One at a time, by hand", body: "We are a small team and we like it that way. Everything passes through our hands before it reaches yours, so no two days here are quite the same.", ctaText: "About us", ctaUrl: "/page/about", imageUrl: at("press-print"), imageAlt: "A drawing of hands turning a wheel, in pink and blue dots" } },
      { type: "StaffNotesTableSection", settings: { ...caps, title: "Notes from the back room", showCategory: true, showFormat: false, colTitleLabel: "Name", colCategoryLabel: "Kind", colNoteLabel: "Note", items: [
        { slug: "good-dog", note: "The one people hold up and laugh at." }, { slug: "heron", note: "Best in a plain black frame." }, { slug: "swimming-club", note: "Good company in the bath." }, { slug: "a-ok", note: "We keep a stack by the door for ourselves." } ] } },
    ],
  },
  shelves: ["New in", "Favourites", "Gifts", "Everyday"],
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open · Pick a time online · We write to you the day before",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: { ...caps, layout: "clear", eyebrow: "", title: "Book a time\nand come\nsay hello", body: "", ctaText: "Book a time", ctaUrl: "/book", linkStyle: "shop", captionLeft: "", captionRight: "", showScrollCue: false, wordsWidth: 48, wordsLeft: 4, wordsTop: 14, headingSize: 104, mobileHeadingSize: 52, textColor: "#100f0d", shadeOpacity: 0, imageUrl: at("opening"), phoneImageUrl: at("opening-phone"), imageAlt: "A drawing of a dalmatian in blue dots in front of a red sun, on yellow" } },
        { type: "BookTimeSection", settings: { ...caps, design: "photos", eyebrow: "", align: "left", headingSize: 56, mobileHeadingSize: 36 } },
        { type: "MarqueeSection", settings: { text: "Visits ✦ Classes ✦ One to one ✦ Groups", separator: "✦", speed: 40, fontSize: 84, headingLetters: true, bold: false, uppercase: true, background: "#ffc93c", color: "#100f0d" } },
        { type: "ImageWithTextSection", settings: { ...caps, design: "edge", headingSize: 72, mobileHeadingSize: 44, layout: "image-left", eyebrow: "", title: "Roll your sleeves up", body: "Come on your own or bring a friend. We set everything out beforehand and show you how it is done.", ctaText: "See the times", ctaUrl: "/book", imageUrl: at("press-print"), imageAlt: "A drawing of hands turning a wheel, in pink and blue dots" } },
        { type: "ServiceMenuSection", settings: { ...caps, design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookingHoursSection", settings: { ...caps, design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", ...caps, title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "What should I wear?", answer: "Anything you don't mind getting a mark on." }, { question: "Can we come as a group?", answer: "Yes. Write to us and we will set a time aside." } ] } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoInside: true, photoSide: "left", titleOverride: "Two people and an open door", showTitle: true, showBody: true, imageUrl: at("printer"), imageAlt: "A drawing of a person in a striped jumper turning a wheel" } },
      ],
    },
  },
  extra: {
    navShopLink: "off", referenceCategoryLimit: 6, pageWidth: "full", pageGrid: true, pageGridSide: 56, pageGridSidePhone: 20, pageGridGap: 24, pageGridRow: 32, pageGridSpace: 96, contentWidthMode: "margins", contentSideMargin: 4, baseFontSize: 17,
    themeStyle: "riso", risoOutlineColor: "#ffffff", risoOutlineWidth: 2, risoShadowColor: "#e8402a", risoShadowOffset: 4, risoCardRadius: 0, risoUppercaseHeadings: true, risoGrain: 0, focusRingColor: "#ffc93c",
    buttonColor: "#e8402a", buttonTextColor: "#100f0d", buttonHoverBgColor: "#ff6b55", buttonHoverTextColor: "#100f0d", buttonUppercase: true, linkColorHover: "#ff6b55", navLinkActiveColor: "#ffffff", warningColor: "#ffc93c",
    announcementScrolling: true, announcementCase: "", announcementWeight: 800, announcementFontSize: 13, announcementTracking: 0.06, announcementSpeed: 40, announcementBg: "#e8402a", announcementColor: "#100f0d",
    wordmarkStyle: "two-part", logoColor: "#ffffff", navFont: "Anton", navLinkTransform: "uppercase", navLinkSpacing: 0.02, wordmarkSize: 4, wordmarkSizePhone: 32, wordmarkWeight: 400, wordmarkSecondaryMuted: false, navLinkSize: 20, navLinkWeight: "400", navLinkOpacity: 1,
    pageTitleSize: "xl", pageShowEyebrow: false, pageShowRule: true, pageRuleWidth: 2, pageTitleUppercase: true, catalogTitleTransform: "uppercase", catalogHeadingCase: "uppercase", templateHeadingCase: "uppercase", catalogHeadingSize: 88, catalogHeadingSizeMobile: 48, showCollectionMeta: false,
    cardTitleFont: "Archivo", cardTitleSize: 17, cardTitleWeight: "700", cardPriceSize: 17, cardPriceWeight: "700", showCardCreator: false, showQuickView: false, showCardHoverPhoto: true, soldOutBadgeStyle: "tag",
    productDetailsLayout: "tabs", pdpTitleSize: 64, pdpTitleSizeMobile: 44, pdpPriceSize: 24, pdpThumbPosition: "side", pdpDetailsPlacement: "column", pdpCardShadowOffset: 8, pdpCardPadding: 28, pdpDescSize: 16,
    page404: { pagePhotoPlace: "left", pagePhotoInside: true, pagePhotoUrl: at("crossing"), pagePhotoAlt: "A drawing of someone under an umbrella crossing a road, in red and black dots" }, notFoundDesign: "large", showNotFoundSearch: false, showNotFoundProducts: false,
    hideNewsletter: false, footerSignup: true, footerTextSize: 16, showFooterAccentLine: false, footerGroupHeadingsAccent: false,
    surfaceRaisedColor: "#242321", overlayColor: "#000000", mobileNavStyle: "icon", classicPhoneMenu: true, phoneMenuFullScreen: true, phoneMenuLinkSize: 48, cartDrawerMuted: "#c9c6c0", cartDrawerSurface: "#161616", cartDrawerBorder: "#ffffff",
  },
};
