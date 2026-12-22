// Expedition: an established outdoor brand with a wide range and a repair service (sample brand Tarnfell).
import type { Recipe } from "./starterMaker";
const at = (n: string) => `/starters/tarnfell/${n}.jpg`;
const S = ["XS", "S", "M", "L", "XL"];
const COLOURS: Record<string, string> = { Pine: "#2f5545", Slate: "#5a7196", Ember: "#c4542a", Black: "#1f2224", Oat: "#cfc7b8", Grey: "#777b7d" };
/** What each piece is best for: the shop page's filter shows it. */
const BEST_FOR: Record<string, string> = { "ridge-28": "Day hikes", "storm-shell": "Rain and wind", "duffel-40": "Travel", "bottle": "Every day", "down-parka": "Deep cold", "summit-45": "Multi-day trips", "grid-fleece": "Layering", "cubes": "Travel", "rolltop-18": "Every day", "trail-vest": "Layering", "beanie": "Deep cold", "socks": "Day hikes" };
const p = (title: string, file: string, category: string, price: number, colours: string[], description: string, material: string, sizes?: string[], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, details: { "Best for": BEST_FOR[file] },
  options: [{ name: "Colour", values: colours }, ...(sizes ? [{ name: "Size", values: sizes }] : [])],
  swatches: { Colour: Object.fromEntries(colours.map((c) => [c, COLOURS[c]])) }, ...more,
});
const row = (title: string, category: string, across = 4) => ({ type: "ProductShowcaseGridSection", settings: { overlayOpacity: 0, grainOpacity: 0, eyebrow: "", title, linkText: `See all ${category.toLowerCase()}`, linkUrl: `/collections/${category.toLowerCase()}`, productSource: "category", productCategory: category, productLimit: 4, productLimitMobile: across === 3 ? 2 : 4, columnsDesktop: across, columnsMobile: 2, imageAspectRatio: "4:5", showCategoryTag: false, showQuickAdd: true, showFormatLine: false } });

export const TARNFELL: Recipe = {
  id: "starter-expedition", name: "Expedition", brand: "Tarnfell",
  mood: "For a big, established range: a campaign photo, categories in pictures, a row for each part of the range and a service story",
  bestFor: ["A wide range", "Established brands", "Shops with stores"],
  colours: { paper: "#fbfcfc", ink: "#14191b", soft: "#eceeef", muted: "#566064", line: "#d5dadc", accent: "#b5441c", onAccent: "#ffffff", footer: "#17302a", onFooter: "#f4f7f5", footerMuted: "#a9bcb4" },
  fonts: { heading: "Familjen Grotesk", headingWeight: 600, body: "Schibsted Grotesk" },
  frame: { header: ["market"], product: ["split", "open", "hero"], card: ["", "caption", "framed"], shop: [""], footer: ["line", "", "contact"], bag: ["right", "full", "left"] },
  shape: { corners: 4, photo: "4:5", columns: 4 },
  notice: "Free delivery over $120", shopHeading: "All gear", shopIntro: "Packs, shells and layers built for long days in bad weather, and repaired for as long as you own them.",
  products: [
    p("Ridge 28 pack", "ridge-28", "Packs", 210, ["Pine", "Slate", "Black"], "A 28 litre pack for day hikes and hut trips. The back panel stands off your shirt so air moves behind it.", "Recycled 210D ripstop nylon", undefined, { dimensions: "52 x 29 x 24 cm, 1.05 kg" }),
    p("Storm shell jacket", "storm-shell", "Jackets", 380, ["Ember", "Pine", "Black"], "A three-layer waterproof shell with a hood that turns with your head. Every seam is taped and every zip can be replaced.", "Three-layer recycled polyester, 20,000 mm", S, { care: "Wash at 30 degrees, then tumble low to renew the water repellency" }),
    p("Travel duffel 40", "duffel-40", "Travel", 185, ["Black", "Slate"], "Forty litres that open flat like a suitcase and carry like a pack. It fits the overhead bin on most airlines.", "Recycled 600D polyester with a wipe-clean base", undefined, { dimensions: "54 x 34 x 23 cm, 1.2 kg" }),
    p("Insulated bottle", "bottle", "Accessories", 42, ["Pine", "Black"], "Keeps tea hot for twelve hours and water cold for twenty-four. The lid comes apart so you can clean it properly.", "18/8 stainless steel", undefined, { dimensions: "750 ml" }),
    p("Down parka", "down-parka", "Jackets", 460, ["Pine", "Black"], "Our warmest coat, for standing still in the cold. The down is traceable to the farm.", "750 fill power responsible down", S),
    p("Summit 45 pack", "summit-45", "Packs", 290, ["Slate", "Pine"], "A 45 litre pack for three or four nights out. The hip belt and back length both adjust, so the weight sits on your hips.", "Recycled 210D ripstop nylon", undefined, { dimensions: "66 x 32 x 28 cm, 1.6 kg" }),
    p("Grid fleece half-zip", "grid-fleece", "Jackets", 145, ["Oat", "Slate"], "A warm layer that dries quickly and packs small. Wear it alone in autumn and under a shell in winter.", "Recycled polyester grid fleece", S),
    p("Packing cubes, set of 3", "cubes", "Travel", 58, ["Slate", "Black"], "Three sizes that fill the duffel exactly. A second zip presses the air out.", "Recycled 70D nylon"),
    p("Roll-top 18 pack", "rolltop-18", "Packs", 160, ["Ember", "Black"], "A waterproof daily pack with a padded laptop sleeve. The top rolls down to 18 litres and up to 24.", "Welded TPU-coated nylon", undefined, { dimensions: "46 x 28 x 15 cm, 0.8 kg" }),
    p("Trail vest", "trail-vest", "Jackets", 175, ["Slate", "Black"], "Warm in the middle, free in the arms. It packs into its own pocket.", "Recycled synthetic insulation", S),
    p("Merino beanie", "beanie", "Accessories", 38, ["Ember", "Grey"], "Soft merino in a close rib that stays put under a hood. It doesn't itch and it doesn't smell.", "100% merino wool"),
    p("Trail socks, 2 pairs", "socks", "Accessories", 34, ["Grey", "Oat"], "Merino socks with a cushioned heel and a flat toe seam. If you wear them through, we replace them.", "70% merino, 28% nylon, 2% elastane", ["S", "M", "L"], { soldOut: true }),
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { eyebrow: "The winter range", title: "Built for bad weather.", body: "Shells, layers and packs tested on wet hills, and repaired for as long as you own them.", linkStyle: "buttons", ctaText: "Shop the winter range", ctaUrl: "/collections/all", secondaryCtaText: "See jackets", secondaryCtaUrl: "/collections/jackets", showScrollCue: false, shadeOpacity: 0.75, imageUrl: at("opening"), imageAlt: "Two hikers with packs on a mountain path under a snowy peak", captionLeft: "", captionRight: "" } },
      { type: "CollectionListSection", settings: { design: "bar", title: "Shop by category", columns: 4, align: "left", countLabel: "{count} style|{count} styles", items: [
        { title: "Jackets", linkUrl: "/collections/jackets", imageUrl: at("jackets") }, { title: "Packs", linkUrl: "/collections/packs", imageUrl: at("packs") },
        { title: "Travel", linkUrl: "/collections/travel", imageUrl: at("travel") }, { title: "Accessories", linkUrl: "/collections/accessories", imageUrl: at("accessories") } ] } },
      row("Shells and warm layers", "Jackets"),
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "text-left", eyebrow: "Repairs", title: "Torn it? Send it back and we'll fix it.", body: "Our repair room mends zips, seams and torn fabric for as long as you own the piece. Most repairs are back with you in ten days.", fact1Title: "10 days", fact1Text: "Usual turnaround", fact2Title: "Free", fact2Text: "Zips and seams", fact3Title: "For life", fact3Text: "Every product", ctaText: "How repairs work", ctaUrl: "/page/shipping", imageUrl: at("repair"), imageAlt: "A technician mending an orange jacket at a sewing machine", colorSchemeId: "scheme-inverse" } },
      row("Packs for a day or a week", "Packs", 3),
      { type: "ShoppablePhotoSection", settings: { title: "Packed for a long weekend", body: "One duffel, three cubes, and room left over.", layout: "words-left", aspect: "portrait", imageUrl: at("travel"), imageAlt: "A black duffel and blue packing cubes on the back of an old truck", items: [{ productSlug: "travel-duffel-40", x: 58, y: 64 }, { productSlug: "packing-cubes-set-of-3", x: 52, y: 48 }] } },
      { type: "FAQSection", settings: { title: "Before you buy", subtitle: "Sizes, delivery and returns, answered.", showSearch: false, imageUrl: at("packs"), imageAlt: "A green pack standing on a mossy boulder in a pine forest", contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Which pack size do I need?", answer: "Take 18 to 28 litres for a day out, and 45 litres for three or four nights with a tent. If you carry a camera or a rope, go up one size." },
        { question: "How do your jackets fit?", answer: "They're cut to go over a fleece. If you're between two sizes and mostly wear a thin layer, take the smaller one." },
        { question: "How long does delivery take?", answer: "Two to four working days in Canada. Orders over $120 travel free." },
        { question: "Can I return something I've worn outside?", answer: "Yes, within 60 days. Clean it first and tell us what didn't work, because that's how the next version gets better." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-left", eyebrow: "The repair room", title: "We'd rather mend it than sell you another", body: "Every zip, buckle and strap we use can be replaced, so a jacket that's ten years old is still worth fixing.", imageUrl: at("repair"), imageAlt: "A technician mending an orange jacket at a sewing machine", ctaText: "Shop all gear", ctaUrl: "/collections/all" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { footerSignup: true, footerLinksAlign: "start", footerBrandAlign: "start", hideNewsletter: false, showCollectionMeta: false, showCardSwatches: true, showQuickView: false, pdpTitleSize: 44, pdpPriceSize: 26, pdpDescSize: 16, navDropdownLayout: "columns", pdpSwatchSize: 30, cardTitleSize: 15, cardPriceSize: 14, cardPriceWeight: "500", navLinkSize: 15, navLinkWeight: "500", showPdpSizeGuide: true, contentWidthMode: "margins", contentSideMargin: 3, stickyHeaderHideOnScroll: true, productImageLayout: "slider" },
};
