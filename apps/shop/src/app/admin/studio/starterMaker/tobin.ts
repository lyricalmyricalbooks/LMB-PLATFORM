// Aurel: a small shop of bags, clothes and things for the table, sorted by colour (sample brand Tobin). Rebuilt on
// 23 December 2026 with one real photo shoot where each photo is a single colour. The colour names in the product titles
// are what "Shop by colour" searches for, so keep them when a title changes.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/tobin/clear/${n}.webp`;
const HUE: Record<string, string> = { Orange: "#dd6a1f", Butter: "#ecc06f", Pink: "#dc5b93", Raspberry: "#c9294c", "Pale pink": "#dfb3d3", "Pale blue": "#b9cbd6", Lime: "#c6cb7c", Blue: "#7f95ab", Ecru: "#e9e0cd", Sky: "#a9cfd8" };
const p = (title: string, file: string, category: string, price: number, colours: string[], description: string, material: string, sizes?: string[], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: more.photos ? Object.values(more.photos as Record<string, string[]>).flat().filter((x) => x !== at(file)) : [at(`${file}-2`)], description, material, details: { "Made by": more.madeBy as string || "Us, in the shop" },
  options: [{ name: "Colour", values: colours }, ...(sizes ? [{ name: "Size", values: sizes }] : [])], swatches: { Colour: Object.fromEntries(colours.map((c) => [c, HUE[c]])) }, ...(more.photos ? { choicePhotos: more.photos } : {}), ...(more.soldOut ? { soldOut: true } : {}),
});
const SIZES = ["XS", "S", "M", "L"];

export const TOBIN: Recipe = {
  id: "aurel-editorial", name: "Aurel", brand: "Tobin",
  mood: "For a small, colourful range: one very large photo, shopping by colour, and bags, clothes and objects side by side",
  bestFor: ["Bags and accessories", "Small, mixed ranges", "Shops with a strong eye for colour"],
  colours: { paper: "#f6f6f7", ink: "#17140f", soft: "#e9e9ec", muted: "#5d5a57", line: "#d3d2d4", accent: "#b84a0c", onAccent: "#ffffff", footer: "#f0a328", onFooter: "#17140f", footerMuted: "#4f3506" },
  fonts: { heading: "Schibsted Grotesk", headingWeight: 700, body: "Schibsted Grotesk" },
  frame: { header: ["centered"], product: ["gallery"], card: ["caption"], shop: ["staggered"], footer: ["links"], bag: ["right"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Free delivery over $120", shopHeading: "Everything", shopIntro: "",
  products: [
    p("Mini bag, orange", "mini-bag", "Bags", 148, ["Orange"], "A stiff little top-handle bag. It holds a phone, cards and a lipstick, and that's about it. A longer strap clips on inside.", "Vegetable-tanned leather, brass hardware. 18 x 14 x 7 cm."),
    p("Ruched bag, butter yellow", "ruched-bag", "Bags", 165, ["Butter"], "Soft and roomy, with a gathered handle that sits on your shoulder without slipping. Closes with a magnet.", "Lambskin, cotton lining. 32 x 20 x 10 cm."),
    p("Phone pouch, pink", "pouch", "Bags", 64, ["Pink"], "Big enough for any phone and two cards. Wear it across your body or take the cord off and drop it in a bigger bag.", "Calf leather. 19 x 10 cm, cord 120 cm."),
    p("Cropped jumper, orange", "jumper", "Tops", 135, ["Orange"], "A chunky rib with wide sleeves that finishes at the waist. Size down if you're between two.", "70% wool, 30% recycled polyamide", SIZES, { madeBy: "A small knitwear maker" }),
    p("Heavy tee", "pink-tee", "Tops", 48, ["Pale pink", "Butter"], "A boxy tee in thick cotton that keeps its shape. Our model is 185 cm and wears a large.", "100% cotton, 240 g", SIZES, { madeBy: "A small knitwear maker", photos: { "Pale pink": [at("pink-tee"), at("pink-tee-2")], Butter: [at("butter-tee"), at("butter-tee-2")] } }),
    p("Boxy tee, butter yellow", "butter-tee", "Tops", 42, ["Butter"], "A lighter tee in the same boxy cut. It fades a little in the first few washes and then stops.", "100% cotton, 180 g", SIZES, { madeBy: "A small knitwear maker" }),
    p("Denim vest, pale blue", "denim-vest", "Tops", 92, ["Pale blue"], "Button front, two pockets and no sleeves. Works on its own in summer and over a shirt the rest of the year.", "100% cotton denim", SIZES),
    p("Linen dress, ecru", "linen-dress", "Dresses", 178, ["Ecru"], "A straight, sleeveless dress with side slits and one pocket. It creases, as linen does.", "100% linen, pre-washed", SIZES),
    p("Playsuit, raspberry pink", "romper", "Dresses", 156, ["Raspberry"], "Short sleeves, a proper collar and a tie at the waist. Has pockets.", "55% linen, 45% cotton", SIZES, { soldOut: true }),
    p("Slip dress, lime", "slip-dress", "Dresses", 142, ["Lime"], "Cut on the bias so it moves. Thin straps, and it ends just above the knee.", "Washed viscose", SIZES),
    p("Bottle vase, blue", "bottle-vase", "For the table", 58, ["Blue"], "Tall and narrow, for one or two stems. Glazed inside, bare and matte outside.", "Stoneware. 27 cm tall.", undefined, { madeBy: "A pottery nearby" }),
    p("Faceted mug, blue", "mug", "For the table", 34, ["Blue"], "Cut by hand while the clay is still soft, so no two match exactly. Holds 300 ml and goes in the dishwasher.", "Stoneware, pink glaze inside", undefined, { madeBy: "A pottery nearby" }),
    p("Straight mug, sky blue", "white-mug", "For the table", 26, ["Sky"], "A plain cylinder with a handle that fits four fingers. Holds 350 ml.", "Porcelain", undefined, { madeBy: "A pottery nearby" }),
    p("Bud vase, orange", "bud-vase", "For the table", 39, ["Orange"], "Holds a single stem upright. Turned from one piece of beech and dyed, with a glass tube inside for the water.", "Beech, glass. 14 cm tall.", undefined, { madeBy: "A pottery nearby" }),
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: { layout: "pair", eyebrow: "", title: "Bags, clothes and tableware,\nsorted by colour", body: "", ctaText: "Shop everything", ctaUrl: "/collections/all", secondaryCtaText: "Shop bags", secondaryCtaUrl: "/collections/bags", captionLeft: "", captionRight: "", imageUrl: at("duo-a"), imageAlt: "A drawing of a person in a blue shirt on a yellow tile", secondImageUrl: at("duo-b"), secondImageAlt: "A drawing of a person in a red hoodie on a pink tile" } },
      { type: "CollectionListSection", settings: { design: "wide", title: "Shop by colour", columns: 4, photoShape: "3:4", align: "left", items: [
        { title: "Orange", linkUrl: "/collections/all?q=orange", imageUrl: at("orange") }, { title: "Butter yellow", linkUrl: "/collections/all?q=yellow", imageUrl: at("ruched-bag-2") },
        { title: "Pink", linkUrl: "/collections/all?q=pink", imageUrl: at("romper") }, { title: "Blue", linkUrl: "/collections/all?q=blue", imageUrl: at("denim-vest") } ] } },
      plainRow("Bags", "All bags", "/collections/bags", { productSource: "category", productCategory: "Bags", productLimit: 3, productLimitMobile: 3, columnsDesktop: 3, imageAspectRatio: "1:1" }),
      { type: "ImageWithTextSection", settings: { design: "band", layout: "image-left", eyebrow: "", title: "The orange things", body: "A bag, a jumper and a bud vase, from $39", ctaText: "Shop orange", ctaUrl: "/collections/all?q=orange", imageUrl: at("mini-bag-2"), imageAlt: "A drawing of a small orange bag with a top handle", bandWords: "apart", panelColor: "#f0a328", panelTextColor: "#17140f" } },
      plainRow("Tops", "All tops", "/collections/tops", { productSource: "category", productCategory: "Tops", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      plainRow("For the table", "All tableware", "/collections/for-the-table", { productSource: "category", productCategory: "For the table", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "1:1" }),
      { type: "MulticolumnSection", settings: { title: "", cardStyle: "ruled", numbered: false, columns: 3, align: "left", items: [
        { title: "Delivery", body: "Two to four working days, or five to eight to another country. Free over $120." },
        { title: "Returns", body: "You have 30 days. Send it back unworn and we'll refund you the day it arrives." },
        { title: "Repairs", body: "We mend our own bags. New stitching is free, and new hardware is $20." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "People kept asking for something orange", showTitle: true, showBody: true, imageUrl: at("orange"), imageAlt: "A drawing of a person in an orange dress with an orange bag" } },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: { layout: "photo", title: "Contact", subtitle: "We answer within one working day. For a repair, send a photo of the damage and we'll tell you what it costs before you post it.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "12 Mill Street. Tuesday to Saturday, 11 to 6.", imageUrl: at("slip-dress"), imageAlt: "A drawing of a person in a green dress, waving", fieldLook: "boxes" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("pouch-2"), imageAlt: "A drawing of a pink phone pouch", bodyRows: "lines", rowHeads: "plain", photoSide: "left" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, pageTitleUppercase: false, cardTitleTracking: 0, hideNewsletter: false, footerSignup: true, footerCardRadius: 0, pageTitleSizePx: 48, pageTitleSizePxMobile: 32, catalogHeadingSize: 48, catalogHeadingSizeMobile: 32, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2, wordmarkWeight: "800", headerActionsAsWords: true, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardSwatches: false, showCardHoverPhoto: true, showQuickView: false, announcementBg: "#17140f", announcementColor: "#ffffff", pdpTitleSize: 40, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 16, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1,
    pageGridSide: 32, pageGridSpace: 104, productImageLayout: "grid", utilityPagesDesign: "open", cartDrawerDesign: "soft" },
};
