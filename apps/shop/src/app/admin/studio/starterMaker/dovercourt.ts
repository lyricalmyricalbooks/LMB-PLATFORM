// Wardrobe: a fashion label told by one photo shoot (sample brand Dovercourt). Rebuilt on 23 December 2026 as the standard
// for every starter: real photographs, plain words, and a page order of its own.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/dovercourt/clear/${n}.webp`;
const COLOURS: Record<string, string> = { Mint: "#8fd2a1", White: "#f4f3f0", Taupe: "#a08f88", Cream: "#efece4", Rose: "#c98690", "Pale grey": "#bcbcc8", "Black print": "#232326", "White print": "#e9eaec", Red: "#d9655c", Brown: "#5a3a35" };
const p = (title: string, file: string, category: string, price: number, colour: string, sizes: string[], fit: string, description: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, details: { "Fit": fit },
  options: [{ name: "Colour", values: [colour] }, { name: "Size", values: sizes }], swatches: { Colour: { [colour]: COLOURS[colour] } }, ...more,
});
const SIZES = ["XS", "S", "M", "L", "XL"], ONE = ["One size"];

export const DOVERCOURT: Recipe = {
  id: "starter-wardrobe", name: "Wardrobe", brand: "Dovercourt",
  mood: "Your pictures edge to edge, small plain type and wide rows of things in colour",
  bestFor: ["Small collections", "Shops with their own pictures", "A quiet, sharp look"],
  colours: { paper: "#ffffff", ink: "#111111", soft: "#efedea", muted: "#5f5c59", line: "#d5d2ce", accent: "#111111", onAccent: "#ffffff", footer: "#97d6a8", onFooter: "#111111", footerMuted: "#234a30" },
  fonts: { heading: "Archivo", headingWeight: 600, body: "Archivo" },
  frame: { header: ["rail"], product: ["mosaic"], card: [""], shop: ["staggered"], footer: ["signup"], bag: ["bottom"] },
  shape: { corners: 0, photo: "3:4", columns: 4 },
  notice: "New things every few weeks", shopHeading: "Everything", shopIntro: "",
  products: [
    p("Oversized blazer, mint", "mint-blazer", "Tailoring", 345, "Mint", SIZES, "Oversized", "Single-breasted, one button, with a dropped shoulder and flap pockets. Marta is 178 cm and wears a small.", "68% viscose, 28% linen, 4% elastane. Lined."),
    p("Flared trousers, mint", "mint-trousers", "Tailoring", 210, "Mint", SIZES, "Regular", "Flat front, side pockets and a slight flare from the knee. The hem comes unfinished at 86 cm so it can be taken up.", "68% viscose, 28% linen, 4% elastane"),
    p("Oversized blazer, white", "white-blazer", "Tailoring", 345, "White", SIZES, "Oversized", "The same cut as the mint blazer in a heavier cloth that doesn't show what's underneath.", "72% viscose, 28% linen. Lined."),
    p("Cropped trousers, white", "white-trousers", "Tailoring", 195, "White", SIZES, "Regular", "Straight leg, cut to finish above the ankle. Hook and zip at the front, two back pockets.", "72% viscose, 28% linen"),
    p("Silk square, black stripe", "black-scarf", "Accessories", 72, "Black print", ONE, "One size", "70 by 70 cm with a hand-rolled edge. Large enough to tie under the chin.", "100% silk twill"),
    p("Oval sunglasses, red", "red-glasses", "Accessories", 120, "Red", ONE, "One size", "Thin metal frame, 48 mm lenses. Category 2 tint: fine for the street, not for skiing.", "Stainless steel, CR-39 lenses"),
    p("Sleeveless knit top, taupe", "taupe-top", "Knitwear", 98, "Taupe", SIZES, "Close", "High neck, open back armhole and a wide rib with a fine openwork line. Sits at the waist.", "80% cotton, 20% recycled polyamide"),
    p("Wide knit trousers, taupe", "taupe-trousers", "Knitwear", 145, "Taupe", SIZES, "Relaxed", "Pull-on trousers with a folded waistband and no pockets. They stretch about 2 cm with wear and go back in the wash.", "80% cotton, 20% recycled polyamide"),
    p("Sleeveless knit top, cream", "cream-top", "Knitwear", 98, "Cream", SIZES, "Close", "The taupe top in undyed cotton. Slightly sheer, so wear a plain vest under it if you mind.", "80% cotton, 20% recycled polyamide"),
    p("Wide knit trousers, cream", "cream-trousers", "Knitwear", 145, "Cream", SIZES, "Relaxed", "Pull-on trousers in undyed cotton, long enough to cover a flat shoe at 180 cm.", "80% cotton, 20% recycled polyamide", { soldOut: true }),
    p("Seamless bra top, rose", "rose-bra", "Activewear", 58, "Rose", SIZES, "Close", "Racer back, medium support, no hooks or padding. The band under the bust is double thickness.", "92% recycled polyamide, 8% elastane"),
    p("Seamless leggings, rose", "rose-leggings", "Activewear", 84, "Rose", SIZES, "Close", "Full length with a high waist. Knitted in one tube, so there is no seam on the inside leg.", "92% recycled polyamide, 8% elastane"),
    p("Seamless bra top, pale grey", "grey-bra", "Activewear", 58, "Pale grey", SIZES, "Close", "Racer back, medium support. The grey marks with sweat less than you'd think, but it does mark.", "92% recycled polyamide, 8% elastane"),
    p("Seamless leggings, pale grey", "grey-leggings", "Activewear", 84, "Pale grey", SIZES, "Close", "Full length with a high waist and a denser knit at the seat and knee.", "92% recycled polyamide, 8% elastane"),
    p("Silk square, white line", "white-scarf", "Accessories", 72, "White print", ONE, "One size", "70 by 70 cm with a hand-rolled edge. The line print is drawn off-centre, so it folds differently each way.", "100% silk twill"),
    p("Oval sunglasses, brown", "brown-glasses", "Accessories", 120, "Brown", ONE, "One size", "Thin metal frame, 48 mm lenses. Category 3 tint. Comes with a cotton pouch.", "Stainless steel, CR-39 lenses"),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-wardrobe", "Oversized blazer, mint", "To wear"], ["starter-wardrobe", "Cropped trousers, white", "To wear"], ["starter-wardrobe", "Sleeveless knit top, taupe", "To wear"], ["starter-wardrobe", "Wide knit trousers, cream", "To wear"], ["starter-wardrobe", "Seamless leggings, rose", "To wear"], ["starter-toolroom", "Straw hat", "To wear"],
    ["starter-wardrobe", "Silk square, black stripe", "Accessories"], ["starter-wardrobe", "Oval sunglasses, red", "Accessories"], ["starter-wardrobe", "Silk square, white line", "Accessories"], ["starter-wardrobe", "Oval sunglasses, brown", "Accessories"],
    ["starter-homeware", "Speckled tumbler", "At home"], ["starter-homeware", "Tall vase", "At home"], ["starter-workshop", "Breakfast bowl", "At home"], ["juniper-slow-season", "Dark cups, set of three", "At home"],
    ["starter-salon", "Gift card, $100", "Gifts"], ["starter-salon", "Travel set, three bottles", "Gifts"], ["juniper-catalogue", "Sketchbook, green", "Gifts"], ["starter-toolroom", "Echeveria", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "pair", eyebrow: "", title: "Something new, in mint and white", body: "", ctaText: "See what to wear", ctaUrl: "/collections/to-wear", secondaryCtaText: "Shop everything", secondaryCtaUrl: "/collections/all", captionLeft: "", captionRight: "", imageUrl: at("suits-back"), imageAlt: "A drawing of a person in white on a lilac tile", secondImageUrl: at("suits-front"), secondImageAlt: "A drawing of a person in mint green on a green tile" } },
      plainRow("New this week", "Everything", "/collections/all", { productSource: "all", productLimit: 6, productLimitMobile: 4, columnsDesktop: 6 }),
      { type: "CollectionListSection", settings: { design: "wide", title: "", columns: 1, photoShape: "16:9", align: "left", items: [{ title: "The small things", subtitle: "Silk squares and sunglasses, from $72", linkUrl: "/collections/accessories", imageUrl: at("scarves") }] } },
      plainRow("To wear", "Everything to wear", "/collections/to-wear", { productSource: "category", productCategory: "To wear", productLimit: 4, columnsDesktop: 4, leadImageUrl: at("knits"), leadImageAlt: "Two drawn people in matching tops and trousers, one taupe and one cream", leadLinkUrl: "/collections/to-wear", leadSide: "right" }),
      plainRow("At home", "All at home", "/collections/at-home", { productSource: "category", productCategory: "At home", productLimit: 4, columnsDesktop: 4 }),
      { type: "FAQSection", settings: { layout: "ruled", title: "Sizing, delivery and returns", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "How do I choose a size?", answer: "Each product page says how it fits. If you're between two, write to us and we'll help." },
        { question: "How long does delivery take?", answer: "Two to four working days, or five to eight to another country. It's free over $150 and $12 below that." },
        { question: "How do returns work?", answer: "You have 30 days. Print the label from your order email and drop the parcel at any post office." },
        { question: "Do you wrap gifts?", answer: "Yes. Ask in the order notes and it costs nothing." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Five people and one long table", showTitle: true, showBody: true, imageUrl: at("knits-back"), imageAlt: "A drawing of two people in matching cream and taupe", photoInside: true } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Send us a message", subtitle: "Have your order number ready if you have one. We answer on weekdays, usually the same day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "Come and see us: 12 Mill Street, Thursday to Saturday, 11 to 6.", imageUrl: at("suits-front"), imageAlt: "A drawing of a person in mint green", photoInside: true } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("white-scarf"), imageAlt: "A drawing of a person in a white scarf", bodyRows: "lines", rowHeads: "plain", photoInside: true } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: { layout: "pair", eyebrow: "", title: "Book a visit with us", body: "", ctaText: "Book a time", ctaUrl: "/book", secondaryCtaText: "Ask us something", secondaryCtaUrl: "/page/contact", captionLeft: "", captionRight: "", imageUrl: at("suits-back"), imageAlt: "A drawing of a person in white on a lilac tile", secondImageUrl: at("suits-front"), secondImageAlt: "A drawing of a person in mint green on a green tile" } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "CollectionListSection", settings: { design: "wide", title: "", columns: 1, photoShape: "16:9", align: "left", items: [{ title: "Bring a friend", subtitle: "There's room for two, or a small group", linkUrl: "/book", imageUrl: at("scarves") }] } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left", title: "Pick a time" } },
        { type: "FAQSection", settings: { layout: "ruled", title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "How long should I allow?", answer: "Each time shows how long it takes. Come a few minutes early if you can." },
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." },
          { question: "Do I need to bring anything?", answer: "No. Just yourself, and any questions." } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Five people and one long table", showTitle: true, showBody: true, imageUrl: at("knits-back"), imageAlt: "A drawing of two people in matching cream and taupe", photoInside: true } },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "tray", pageTitleUppercase: false, hideNewsletter: false, footerCardRadius: 0, pageTitleSizePx: 34, pageTitleSizePxMobile: 28, catalogHeadingSize: 34, catalogHeadingSizeMobile: 28, navShopLink: "link", headerActionsAsWords: true, wordmarkStyle: "two-part", wordmarkSize: 1.8, wordmarkWeight: "700", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false,  showCollectionMeta: false, showCardSwatches: false, showCardHoverPhoto: true, showQuickView: false, announcementBg: "#97d6a8", announcementColor: "#111111", pdpTitleSize: 26, pdpPriceSize: 18, pdpDescSize: 16, pdpSwatchSize: 28, cardTitleSize: 15, cardTitleWeight: "400", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 15, navLinkWeight: "400", navLinkOpacity: 1,
    pageGridSide: 28, pageGridSpace: 96, productImageLayout: "stack", utilityPagesDesign: "open" },
};
