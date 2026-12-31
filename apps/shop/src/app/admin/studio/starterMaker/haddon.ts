// Toolroom: garden tools, pots and plants (sample brand Haddon). Rebuilt on 23 December 2026 with one real photo shoot. White
// page, dark green words and one lilac, taken from the salvias in the photos. It opens with a lilac card on a wide photo, then
// a workbench where every tool has a dot.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/haddon/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, goodFor: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Good for": goodFor }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const BEDS = "Beds and borders", POTS = "Pots and balconies", INSIDE = "Indoors";

export const HADDON: Recipe = {
  id: "starter-toolroom", name: "Toolroom", brand: "Haddon",
  mood: "A coloured card on a wide picture, a scene where every item with a dot can be bought, and search up top",
  bestFor: ["Shops with many small things", "Bright pictures", "Shoppers who search"],
  colours: { paper: "#ffffff", ink: "#14281c", soft: "#f1f3ef", muted: "#53645a", line: "#d3dad4", accent: "#1f5a37", onAccent: "#ffffff", footer: "#14281c", onFooter: "#ffffff", footerMuted: "#bccbc1" },
  fonts: { heading: "Figtree", headingWeight: 700, body: "Figtree" },
  frame: { header: ["market"], product: ["split"], card: ["caption"], shop: ["ruled"], footer: ["tiles"], bag: ["full"] },
  shape: { corners: 6, photo: "4:5", columns: 4 },
  notice: "Free delivery over $75", shopHeading: "Everything in the shop", shopIntro: "",
  products: [
    p("Green steel trowel", "trowel", "Tools", 24, BEDS, "One piece of steel, so there's no joint to snap. The narrow one next to it is for bulbs.", "Powder-coated steel", "32 cm long", ["Blade", ["Wide", "Narrow"]]),
    p("Garden snips", "snips", "Tools", 32, POTS, "For herbs, string and dead flowers. The loops are big enough for gloves.", "Carbon steel, coated grips", "18 cm long"),
    p("Bypass secateurs", "secateurs", "Tools", 58, BEDS, "Cuts branches up to 2 cm thick. The blade comes out for sharpening with one screw.", "Forged aluminium, steel blade", "21 cm long", ["Hand", ["Right", "Left"]]),
    p("Hand tools, set of three", "hand-set", "Tools", 46, BEDS, "A trowel, a narrow trowel and a three-prong rake. Oil the handles once a year and they'll outlast the shed.", "Steel, beech handles", "28 cm long"),
    p("Seedling tools, set of three", "seedling-set", "Tools", 19, POTS, "Small ones, for seed trays and window boxes. Children like them too.", "Steel, pine handles", "20 cm long"),
    p("Cotton gloves", "gloves", "Tools", 9, POTS, "Thin enough to pick up a seed. They go in the wash with your towels.", "100% cotton", "One pair", ["Size", ["S", "M", "L"]]),
    p("Plant labels, pack of 20", "labels", "Tools", 7, POTS, "Write on them in pencil and it stays on all winter. Pen washes off, so you can use them again.", "Recycled plastic", "10 cm long"),
    p("Terracotta pot", "pot", "Pots and baskets", 16, POTS, "A plain clay pot with a hole and a thick rim. Bring it in when the ground freezes.", "Fired clay", "18 cm wide", ["Width", ["12 cm", "18 cm", "24 cm"]]),
    p("Coir pots, pack of 6", "coir", "Pots and baskets", 12, POTS, "Made from coconut fibre. Plant the whole pot and the roots grow through it.", "Coconut fibre", "11 cm wide"),
    p("Seagrass basket", "belly", "Pots and baskets", 38, INSIDE, "Folds flat, or half down for a shorter pot. Put a saucer inside; it isn't waterproof.", "Woven seagrass", "32 cm wide", ["Size", ["Medium", "Large"]]),
    p("Long wicker basket", "wicker", "Pots and baskets", 64, BEDS, "For carrying everything out in one go. It holds four pots and a bag of compost.", "Willow", "60 x 38 x 24 cm"),
    p("Enamel jug, green", "green-jug", "Watering", 42, INSIDE, "Holds 2 litres and pours without dribbling. Good for cut flowers on the days you aren't watering.", "Enamelled steel", "24 cm tall", ["Colour", ["Green", "Blue"]], { choicePhotos: { Green: [at("green-jug")], Blue: [at("green-jug-2")] }, swatches: { Colour: { Green: "#5f7366", Blue: "#2f6673" } } }),
    p("Zinc jug", "zinc-jug", "Watering", 34, POTS, "A wide mouth, so it fills quickly at the tap. The print wears off in time, which we like.", "Zinc-coated steel", "22 cm tall"),
    p("Kalanchoe, orange", "kalanchoe", "Plants", 11, INSIDE, "Flowers for about two months. Water it when the soil is dry right through.", "Grown nearby", "15 cm tall"),
    p("Echeveria", "echeveria", "Plants", 9, INSIDE, "Wants a bright window and very little else. Goes slightly pink at the edges in full sun.", "Grown nearby", "10 cm wide"),
    p("Blue salvia", "salvia", "Plants", 14, BEDS, "Flowers from June until the first frost, and bees like it. Cut the first stems back and you'll get more.", "Grown nearby", "45 cm tall"),
    p("White asters", "daisies", "Plants", 18, BEDS, "A big plant that flowers late, when most things have finished. Comes back every year.", "Grown nearby", "50 cm tall", undefined, { soldOut: true }),
    p("Wide sun hat, mustard", "sunhat", "Hats", 48, BEDS, "The brim has a wire in it, so you can bend it out of your eyes. A cord goes under the chin.", "Cotton canvas", "Brim 10 cm", ["Size", ["S/M", "L/XL"]]),
    p("Straw hat", "straw-hat", "Hats", 44, BEDS, "Light and stiff, with a cotton ribbon. Don't leave it on the grass overnight.", "Paper straw", "Brim 9 cm"),
  ],
  // Sold as any shop: its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-toolroom", "Wide sun hat, mustard", "New in"], ["aurel-editorial", "Mini bag, orange", "New in"], ["juniper-catalogue", "Large notebook, blue", "New in"], ["starter-toolroom", "Enamel jug, green", "New in"],
    ["starter-toolroom", "Terracotta pot", "For home"], ["starter-toolroom", "Seagrass basket", "For home"], ["juniper-slow-season", "Wooden wick bowl", "For home"], ["aurel-editorial", "Faceted mug, blue", "For home"],
    ["starter-toolroom", "Garden snips", "Everyday"], ["starter-toolroom", "Bypass secateurs", "Everyday"], ["starter-toolroom", "Green steel trowel", "Everyday"], ["juniper-catalogue", "Pencils, pack of 6", "Everyday"], ["starter-salon", "Everyday shampoo", "Everyday"],
    ["starter-toolroom", "Kalanchoe, orange", "Gifts"], ["starter-toolroom", "Echeveria", "Gifts"], ["starter-toolroom", "Blue salvia", "Gifts"], ["starter-toolroom", "White asters", "Gifts"], ["starter-salon", "Gift card, $50", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "card", eyebrow: "", title: "Good things for small spaces", body: "Everything here is something we use ourselves.", linkStyle: "buttons", ctaText: "Shop everything", ctaUrl: "/collections/all", secondaryCtaText: "See the gifts", secondaryCtaUrl: "/collections/gifts", captionLeft: "", captionRight: "", imageUrl: at("opening"), phoneImageUrl: at("opening-phone"), imageAlt: "A drawing of a gardener holding a potted plant among other plants" } },
      plainRow("For home", "All things for home", "/collections/for-home", { headingSize: 34, productSource: "category", productCategory: "For home", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ShoppablePhotoSection", settings: { containerWidth: "full", headingSize: 34, title: "What we'd pick first", body: "Pick a dot to see what it is and what it costs.", layout: "words-above", aspect: "wide", imageUrl: at("bench"), imageAlt: "A drawing of a trowel, a fork, secateurs, a basket and a terracotta pot on a wooden board", items: [{ productSlug: "terracotta-pot", x: 11, y: 62 }, { productSlug: "garden-snips", x: 34, y: 64 }, { productSlug: "bypass-secateurs", x: 48, y: 52 }, { productSlug: "green-steel-trowel", x: 66, y: 44 }] } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { title: "Small gifts from $9", caption: "Shop gifts", linkUrl: "/collections/gifts", size: "wide" },
        { imageUrl: at("kalanchoe"), alt: "A drawing of an orange kalanchoe in a coir pot", title: "Kalanchoe", linkUrl: "/books/kalanchoe-orange" },
        { imageUrl: at("echeveria"), alt: "A drawing of a pale green echeveria in a pot", title: "Echeveria", linkUrl: "/books/echeveria" },
        { imageUrl: at("salvia-2"), alt: "A drawing of blue salvia in a terracotta pot", title: "Blue salvia", linkUrl: "/books/blue-salvia" },
        { imageUrl: at("daisies-2"), alt: "A drawing of white asters in a seagrass basket", title: "White asters", linkUrl: "/books/white-asters" },
        { imageUrl: at("path"), alt: "A drawing of a gardener waving among plants", title: "Open on Saturdays", linkUrl: "/page/contact", size: "wide" } ] } },
      { type: "MulticolumnSection", settings: { title: "Three things we do", cardStyle: "plain", columns: 3, align: "left", mobileColumns: 1, headingSize: 34, items: [
        { imageUrl: at("repot"), imageAlt: "A drawing of two hands repotting a plant", title: "We try things first", body: "Everything spends a while with us before it goes on the shelf.", linkText: "Shop for home", linkUrl: "/collections/for-home" },
        { imageUrl: at("prune"), imageAlt: "A drawing of a hand cutting a stem with red secateurs", title: "We keep it short", body: "When something new comes in, something else usually makes room.", linkText: "See what's new", linkUrl: "/collections/new-in" },
        { imageUrl: at("weed"), imageAlt: "A drawing of a hand weeding soil with a fork", title: "We put it right", body: "If something isn't as it should be, tell us and we sort it out.", linkText: "Ask us", linkUrl: "/page/contact" } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Two people and a small shop", showTitle: true, showBody: true, imageUrl: at("repot"), imageAlt: "A drawing of two hands repotting a plant" } },
    ],
    "page:contact": [
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Contact", showTitle: true, showBody: true, titleBeside: true } },
      { type: "ContactFormSection", settings: { layout: "card", eyebrow: "", title: "Ask us something", subtitle: "", buttonLabel: "Send message", showPhone: false, showSubject: false, visitTitle: "Visit the shop", visitAddress: "12 Mill Street", visitHours: "Wednesday to Friday | 10 to 5\nSaturday | 9 to 4\nJanuary | Closed" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("seedling-set"), imageAlt: "A drawing of three small hand tools", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  menus: { footerPhotoUrl: at("path") },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time that suits you",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: { layout: "card", eyebrow: "", title: "Book a time with us", body: "Visits, classes and one to one time, at an hour that suits you.", linkStyle: "buttons", ctaText: "Book a time", ctaUrl: "/book", captionLeft: "", captionRight: "", imageUrl: at("opening"), phoneImageUrl: at("opening-phone"), imageAlt: "A drawing of a person in an apron holding a potted plant" } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "MulticolumnSection", settings: { title: "How booking works", cardStyle: "plain", columns: 3, align: "left", mobileColumns: 1, headingSize: 34, items: [
          { imageUrl: at("repot"), imageAlt: "A drawing of two hands repotting a plant", title: "Pick what you'd like", body: "Each one shows how long it takes and what it costs." },
          { imageUrl: at("prune"), imageAlt: "A drawing of a hand cutting a stem with red secateurs", title: "Choose a time", body: "Only free times are shown, so nothing gets booked twice." },
          { imageUrl: at("weed"), imageAlt: "A drawing of a hand weeding soil with a fork", title: "Come along", body: "We send a reminder the day before." } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", headingSize: 34, title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "Do I need to bring anything?", answer: "No. Just yourself." }, { question: "Can I sign someone else up?", answer: "Yes. Put their name in the notes." } ] } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Two people with time for you", showTitle: true, showBody: true, imageUrl: at("path"), imageAlt: "A drawing of a person waving among plants" } },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "tiles", pageTitleUppercase: false, blockColor: "#c5b3f2", linkColorHover: "#14281c", hideNewsletter: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "600", cardPriceSize: 16, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "600", navLinkOpacity: 1, pdpTitleSize: 42, pdpPriceSize: 22, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 56, pageTitleSizePxMobile: 36, catalogHeadingSize: 56, catalogHeadingSizeMobile: 36, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.1, wordmarkWeight: "800", announcementBg: "#c5b3f2", announcementColor: "#14281c", buttonRadius: 6,
    pageGridSide: 36, pageGridSpace: 104, bandColor1: "#c5b3f2", bandColor2: "#f1f3ef", bandColor3: "#c5b3f2", bandColor4: "#f1f3ef" },
};
