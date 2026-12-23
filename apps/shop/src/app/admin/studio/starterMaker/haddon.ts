// Toolroom: garden tools, pots and plants (sample brand Haddon). Rebuilt on 23 December 2026 with one real photo shoot. White
// page, dark green words and one lilac, taken from the salvias in the photos. It opens with a lilac card on a wide photo, then
// a workbench where every tool has a dot.
import type { Recipe } from "./starterMaker";
import { plainRow } from "./recipeParts";
const at = (n: string) => `/starters/haddon/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, goodFor: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Good for": goodFor }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const BEDS = "Beds and borders", POTS = "Pots and balconies", INSIDE = "Indoors";

export const HADDON: Recipe = {
  id: "starter-toolroom", name: "Toolroom", brand: "Haddon",
  mood: "For tools and supplies: a coloured card on a wide photo, a workbench where every tool can be bought, and search up top",
  bestFor: ["Garden and hardware shops", "Tools and supplies", "Shops with many small things"],
  colours: { paper: "#ffffff", ink: "#14281c", soft: "#f1f3ef", muted: "#53645a", line: "#d3dad4", accent: "#1f5a37", onAccent: "#ffffff", footer: "#14281c", onFooter: "#ffffff", footerMuted: "#bccbc1" },
  fonts: { heading: "Figtree", headingWeight: 700, body: "Figtree" },
  frame: { header: ["market", "shelf", "modern"], product: ["split", "market", "open", "quiet"], card: ["", "caption", "quiet"], shop: ["", "ruled"], footer: ["card", "line", "full"], bag: ["left", "right", "full"] },
  shape: { corners: 6, photo: "4:5", columns: 4 },
  notice: "Free delivery in Ontario over $75", shopHeading: "Everything for the garden", shopIntro: "",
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
    p("Kalanchoe, orange", "kalanchoe", "Plants", 11, INSIDE, "Flowers for about two months. Water it when the soil is dry right through.", "Grown in Niagara", "15 cm tall"),
    p("Echeveria", "echeveria", "Plants", 9, INSIDE, "Wants a bright window and very little else. Goes slightly pink at the edges in full sun.", "Grown in Niagara", "10 cm wide"),
    p("Blue salvia", "salvia", "Plants", 14, BEDS, "Flowers from June until the first frost, and bees like it. Cut the first stems back and you'll get more.", "Grown in Niagara", "45 cm tall"),
    p("White asters", "daisies", "Plants", 18, BEDS, "A big plant that flowers late, when most things have finished. Comes back every year.", "Grown in Niagara", "50 cm tall", undefined, { soldOut: true }),
    p("Wide sun hat, mustard", "sunhat", "Hats", 48, BEDS, "The brim has a wire in it, so you can bend it out of your eyes. A cord goes under the chin.", "Cotton canvas", "Brim 10 cm", ["Size", ["S/M", "L/XL"]]),
    p("Straw hat", "straw-hat", "Hats", 44, BEDS, "Light and stiff, with a cotton ribbon. Don't leave it on the grass overnight.", "Paper straw", "Brim 9 cm"),
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "card", eyebrow: "", title: "Tools, pots and plants for small gardens", body: "Everything here is something we use on our own balcony or allotment.", linkStyle: "buttons", ctaText: "Shop everything", ctaUrl: "/collections/all", secondaryCtaText: "See the plants", secondaryCtaUrl: "/collections/plants", captionLeft: "", captionRight: "", imageUrl: at("opening"), imageAlt: "Two people potting plants at a wooden table in front of a greenhouse" } },
      plainRow("Pots and baskets", "All pots and baskets", "/collections/pots-and-baskets", { headingSize: 34, productSource: "category", productCategory: "Pots and baskets", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      { type: "ShoppablePhotoSection", settings: { containerWidth: "full", headingSize: 34, title: "The tools we'd buy first", body: "Pick a dot to see what it is and what it costs.", layout: "words-above", aspect: "wide", imageUrl: at("bench"), imageAlt: "Snips, secateurs, two trowels and a weeder laid out on a wooden bench beside a terracotta pot", items: [{ productSlug: "terracotta-pot", x: 11, y: 62 }, { productSlug: "garden-snips", x: 34, y: 64 }, { productSlug: "bypass-secateurs", x: 48, y: 52 }, { productSlug: "green-steel-trowel", x: 66, y: 44 }] } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { title: "Plants from $9, grown in Niagara", caption: "Shop plants", linkUrl: "/collections/plants", size: "wide" },
        { imageUrl: at("kalanchoe"), alt: "An orange kalanchoe in a coir pot on terracotta tiles", title: "Kalanchoe", linkUrl: "/books/kalanchoe-orange" },
        { imageUrl: at("echeveria"), alt: "A pale green echeveria with a handwritten label", title: "Echeveria", linkUrl: "/books/echeveria" },
        { imageUrl: at("salvia-2"), alt: "Purple salvia flowers", title: "Blue salvia", linkUrl: "/books/blue-salvia" },
        { imageUrl: at("daisies-2"), alt: "White asters in a seagrass basket on the grass", title: "White asters", linkUrl: "/books/white-asters" },
        { imageUrl: at("path"), alt: "Two people in dungarees walking down a garden path with a watering can", title: "Open on Saturdays", linkUrl: "/page/contact", size: "wide" } ] } },
      { type: "MulticolumnSection", settings: { title: "Three jobs for May", cardStyle: "plain", columns: 3, align: "left", mobileColumns: 1, headingSize: 34, items: [
        { imageUrl: at("repot"), imageAlt: "Hands spooning soil into a coir pot", title: "Move seedlings to bigger pots", body: "When roots show at the bottom, go up one size. Two sizes up and the soil stays wet.", linkText: "Shop pots", linkUrl: "/collections/pots-and-baskets" },
        { imageUrl: at("prune"), imageAlt: "A person in a mustard hat cutting a branch with secateurs", title: "Cut back what winter killed", body: "Scratch the bark. Green underneath means leave it for two more weeks.", linkText: "Shop secateurs", linkUrl: "/books/bypass-secateurs" },
        { imageUrl: at("weed"), imageAlt: "A person in a straw hat kneeling in long grass", title: "Weed before it flowers", body: "Ten minutes after rain does more than an hour in dry soil.", linkText: "Shop hand tools", linkUrl: "/collections/tools" } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "CollectionListSection", settings: { design: "wide", title: "", columns: 1, photoShape: "16:9", align: "left", items: [{ title: "Shop everything for the garden", linkUrl: "/collections/all", imageUrl: at("path") }] } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 34, title: "Plants in the post", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Will a plant survive the trip?", answer: "Yes, from April to October. We post plants on Mondays only, so they never sit in a depot over a weekend." },
        { question: "What if it arrives looking sad?", answer: "Water it and give it three days. If it still looks bad, send a photo and we'll post another." },
        { question: "Do you ship plants outside Ontario?", answer: "Not plants, no. Tools, pots and hats go anywhere in Canada." },
        { question: "Can I collect my order?", answer: "Yes, on Saturdays between 9 and 4. Choose collection when you pay." } ] } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { pageTitleUppercase: false, blockColor: "#c5b3f2", linkColorHover: "#14281c", hideNewsletter: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "600", cardPriceSize: 16, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "600", navLinkOpacity: 1, contentWidthMode: "margins", contentSideMargin: 1, pdpTitleSize: 42, pdpPriceSize: 22, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 56, pageTitleSizePxMobile: 36, catalogHeadingSize: 56, catalogHeadingSizeMobile: 36, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.1, wordmarkWeight: "800", announcementBg: "#c5b3f2", announcementColor: "#14281c", buttonRadius: 6 },
};
