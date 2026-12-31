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
  mood: "For a fashion label: your photos edge to edge, small plain type, and rows of clothes on people",
  bestFor: ["Clothing labels", "Small collections", "Shops with their own photography"],
  colours: { paper: "#ffffff", ink: "#111111", soft: "#efedea", muted: "#5f5c59", line: "#d5d2ce", accent: "#111111", onAccent: "#ffffff", footer: "#97d6a8", onFooter: "#111111", footerMuted: "#234a30" },
  fonts: { heading: "Archivo", headingWeight: 600, body: "Archivo" },
  frame: { header: ["rail"], product: ["mosaic"], card: [""], shop: ["staggered"], footer: ["signup"], bag: ["bottom"] },
  shape: { corners: 0, photo: "3:4", columns: 4 },
  notice: "Free delivery over $150", shopHeading: "All clothing", shopIntro: "",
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
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "pair", eyebrow: "", title: "The linen suit, in mint and white", body: "", ctaText: "Shop tailoring", ctaUrl: "/collections/tailoring", secondaryCtaText: "Shop everything", secondaryCtaUrl: "/collections/all", captionLeft: "", captionRight: "", imageUrl: at("suits-back"), imageAlt: "A drawing of a person in a white suit on a lilac tile", secondImageUrl: at("suits-front"), secondImageAlt: "A drawing of a person in a mint green suit on a green tile" } },
      plainRow("New this week", "All clothing", "/collections/all", { productSource: "all", productLimit: 6, productLimitMobile: 4, columnsDesktop: 6 }),
      { type: "CollectionListSection", settings: { design: "wide", title: "", columns: 1, photoShape: "16:9", align: "left", items: [{ title: "Scarves and sunglasses", subtitle: "Two silk squares and two tints, from $72", linkUrl: "/collections/accessories", imageUrl: at("scarves") }] } },
      plainRow("Knitwear", "All knitwear", "/collections/knitwear", { productSource: "category", productCategory: "Knitwear", productLimit: 4, columnsDesktop: 4, leadImageUrl: at("knits"), leadImageAlt: "Two drawn people in matching knit tops and wide trousers, one taupe and one cream", leadLinkUrl: "/collections/knitwear", leadSide: "right" }),
      plainRow("Activewear", "All activewear", "/collections/activewear", { productSource: "category", productCategory: "Activewear", productLimit: 4, columnsDesktop: 4 }),
      { type: "FAQSection", settings: { layout: "ruled", title: "Sizing, delivery and returns", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "What size are the models wearing?", answer: "Both are 178 cm and wear a small in everything. The blazers are cut two sizes wide, so take your usual size." },
        { question: "How long does delivery take?", answer: "Two to four working days, or five to eight to another country. It's free over $150 and $12 below that." },
        { question: "How do returns work?", answer: "You have 30 days. Print the label from your order email and drop the parcel at any post office. We refund you within three days of getting it back." },
        { question: "Can the knits go in the machine?", answer: "Yes, at 30 degrees in a net bag. Dry them flat or they'll grow." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Five people above a hardware shop", showTitle: true, showBody: true, imageUrl: at("knits-back"), imageAlt: "A drawing of two people in knit tops and wide trousers", photoInside: true } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Send us a message", subtitle: "Have your order number ready, it's in your confirmation email. We answer on weekdays, usually the same day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "Try it on: 12 Mill Street, Thursday to Saturday, 11 to 6.", imageUrl: at("suits-front"), imageAlt: "A drawing of a person in a mint green suit", photoInside: true } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("white-scarf"), imageAlt: "A drawing of a person in a white scarf", bodyRows: "lines", rowHeads: "plain", photoInside: true } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, cartDrawerDesign: "tray", pageTitleUppercase: false, hideNewsletter: false, footerCardRadius: 0, pageTitleSizePx: 34, pageTitleSizePxMobile: 28, catalogHeadingSize: 34, catalogHeadingSizeMobile: 28, navShopLink: "link", headerActionsAsWords: true, wordmarkStyle: "two-part", wordmarkSize: 1.8, wordmarkWeight: "700", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false,  showCollectionMeta: false, showCardSwatches: false, showCardHoverPhoto: true, showQuickView: false, announcementBg: "#97d6a8", announcementColor: "#111111", pdpTitleSize: 26, pdpPriceSize: 18, pdpDescSize: 16, pdpSwatchSize: 28, cardTitleSize: 15, cardTitleWeight: "400", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 15, navLinkWeight: "400", navLinkOpacity: 1,
    pageGridSide: 28, pageGridSpace: 96, productImageLayout: "stack", utilityPagesDesign: "open" },
};
