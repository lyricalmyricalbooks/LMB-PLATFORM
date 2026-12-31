// Commission: furniture made to order from old timber (sample brand Rushton). Rebuilt on 23 December 2026 with real furniture on
// one plain grey, which is also the page's own colour, and a real maker at a real bench. It ends with the enquiry form.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/rushton/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, weeks: string, description: string, dimensions: string, material: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, dimensions, material, details: { "Ready in": weeks }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const SIX = "6 weeks", TEN = "10 weeks", NOW = "In stock";

export const RUSHTON: Recipe = {
  id: "starter-commission", name: "Commission", brand: "Rushton",
  mood: "For things made to order: products standing on one plain grey, the maker at the bench, how an order works and an enquiry form",
  bestFor: ["Furniture makers", "Work made to order", "Shops that quote before they make"],
  colours: { paper: "#eeeef0", ink: "#1d1b19", soft: "#e2e2e5", muted: "#57555a", line: "#cbcbd0", accent: "#23523f", onAccent: "#ffffff", footer: "#23523f", onFooter: "#ffffff", footerMuted: "#cfe0d7" },
  fonts: { heading: "Hedvig Letters Serif", headingWeight: 400, body: "Manrope" },
  frame: { header: ["split"], product: ["quiet"], card: [""], shop: [""], footer: ["picture"], bag: ["page"] },
  shape: { corners: 0, photo: "1:1", columns: 4 },
  notice: "Order by 10 January for delivery in March", shopHeading: "Everything we make", shopIntro: "",
  products: [
    p("Ladder-back chair", "ladder", "Chairs", 390, SIX, "Five curved slats and a padded seat. The back leans a little further than most, which is why people stay at the table.", "46 x 52 x 88 cm", "Ash, wool seat", ["Seat", ["Charcoal wool", "Oat wool", "Black leather"]]),
    p("Cross-back chair", "cross", "Chairs", 340, NOW, "The café chair, made from old elm. Light enough to lift with one hand.", "45 x 50 x 89 cm", "Reclaimed elm, linen seat"),
    p("Painted slat chair", "slat", "Chairs", 280, NOW, "Made from boat timber that kept some of its paint. Every one comes out a different mix of colours.", "46 x 48 x 92 cm", "Reclaimed teak"),
    p("Painted slat armchair", "slat-arm", "Chairs", 360, SIX, "The same chair with arms, for the ends of the table.", "58 x 52 x 92 cm", "Reclaimed teak"),
    p("Upright chair, dark", "dark", "Chairs", 310, SIX, "Straight, heavy and very steady. The seat lifts out so you can have it covered again.", "45 x 50 x 86 cm", "Stained oak, leather seat", ["Seat", ["Black leather", "Brown leather"]]),
    p("Leather club chair", "club", "Sofas", 1450, TEN, "Hand-studded and stuffed with horsehair. It creaks for the first month, then it's yours.", "72 x 70 x 76 cm", "Beech frame, pull-up leather"),
    p("Rounded armchair, grey", "grey", "Sofas", 980, SIX, "A deep seat on short oak legs. The buttons are tied through, so they don't come off.", "82 x 78 x 80 cm", "Beech frame, wool blend"),
    p("Two-seat sofa, grey", "sofa", "Sofas", 1690, TEN, "The armchair, stretched. It goes through a 76 cm door with the legs off.", "152 x 78 x 80 cm", "Beech frame, wool blend", ["Fabric", ["Grey", "Moss", "Rust"]]),
    p("Striped dining table", "table", "Tables", 1850, TEN, "Strips of five different woods, glued and planed flat. Seats six, or eight if you like each other.", "190 x 90 x 75 cm", "Oak, walnut, ash, elm and cherry", ["Length", ["160 cm", "190 cm", "220 cm"]]),
    p("Oak table, steel legs", "trestle", "Tables", 1620, SIX, "One board, 4 cm thick, on folded steel. The legs come off with eight bolts.", "200 x 95 x 75 cm", "Oak, powder-coated steel", ["Length", ["180 cm", "200 cm", "240 cm"]]),
    p("Old plank bench", "stool", "Tables", 320, NOW, "A bench or a low table. The top is one floorboard from an old mill.", "95 x 30 x 46 cm", "Reclaimed pine"),
    p("Plank bench, blue leg", "painted", "Tables", 340, NOW, "Same bench, with legs cut from a painted door. There's only one with this blue.", "98 x 30 x 46 cm", "Reclaimed pine", undefined, { soldOut: true }),
    p("Four-drawer desk", "desk", "Tables", 1380, TEN, "Two drawers each side and room for your knees. There's a cable hole at the back if you want one.", "150 x 65 x 76 cm", "Solid oak"),
    p("Low media unit on wheels", "media", "Storage", 1240, SIX, "Three drawers, three open shelves, four wheels. Holds a 65 inch screen.", "170 x 42 x 48 cm", "Mixed reclaimed wood, steel"),
    p("Slatted cupboard", "cupboard", "Storage", 1160, SIX, "Two doors, one shelf and two baskets. The slats let air through, so it's good for shoes.", "100 x 50 x 92 cm", "Oak, woven rattan"),
    p("Boat shelf", "boat", "Storage", 890, NOW, "The front end of a fishing boat, stood upright, with five drawers built in.", "48 x 45 x 190 cm", "Reclaimed boat timber"),
  ],
  pages: {
    heroPage: [
      { type: "ImageCollageSection", settings: { layout: "opening", gap: 0, showCaptions: false, eyebrow: "", title: "Furniture to order,\nfrom old timber", ctaText: "See everything", ctaUrl: "/collections/all", secondaryCtaText: "Ask for a quote", secondaryCtaUrl: "/page/contact", items: [
        { imageUrl: at("cat-table"), alt: "A drawing of a long dining table with a striped top", linkUrl: "/collections/tables" },
        { imageUrl: at("cat-chair"), alt: "A drawing of a ladder-back wooden chair", linkUrl: "/collections/chairs" },
        { imageUrl: at("cat-club"), alt: "A drawing of a brown leather club chair", linkUrl: "/collections/sofas" },
        { imageUrl: at("cat-desk"), alt: "A drawing of an oak desk with two drawers on each side", linkUrl: "/collections/tables" } ] } },
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-left", eyebrow: "", title: "Made by three people in one workshop", body: "We build with old timber when we can find it and new oak when we can't. Come and see the boards on Saturdays.", ctaText: "About the workshop", ctaUrl: "/page/about", imageUrl: at("mark"), imageAlt: "A drawing of a maker marking a board with a pencil" } },
      plainRow("Chairs", "All chairs", "/collections/chairs", { headingSize: 38, productSource: "category", productCategory: "Chairs", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "1:1" }),
      { type: "MulticolumnSection", settings: { title: "How an order works", cardStyle: "plain", columns: 4, align: "left", mobileColumns: 1, headingSize: 38, items: [
        { imageUrl: at("draw"), imageAlt: "A drawing of a maker holding up a plan of a table and chair", title: "You tell us the size", body: "A photo of the room and rough measurements are enough to start." },
        { imageUrl: at("measure"), imageAlt: "A drawing of a maker holding a yellow measuring tape", title: "We send a price", body: "It's fixed, and it comes with a drawing. Changing the drawing is free." },
        { imageUrl: at("plank"), imageAlt: "A drawing of a maker holding a thick board", title: "You pick the board", body: "Come in, or we'll send photos of three. Then you pay a third." },
        { imageUrl: at("mark-wide"), imageAlt: "A drawing of a maker marking a board with a pencil", title: "We build and deliver it", body: "Six to ten weeks. We carry it in and take the packing away." } ] } },
      plainRow("Tables and benches", "All tables", "/collections/tables", { headingSize: 38, productSource: "category", productCategory: "Tables", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "1:1" }),
      { type: "ContactFormSection", settings: { layout: "card", eyebrow: "", title: "Ask for a quote", subtitle: "We answer within two working days, usually with a question.", buttonLabel: "Send", showPhone: true, showSubject: true, subjectLabel: "What is it?", subjectChoices: "Table\nChairs\nStorage\nRepair", messageLabel: "Sizes, wood and when you need it", visitTitle: "Visit the workshop", visitAddress: "12 Mill Street", visitHours: "Saturday | 10 am to 3 pm\nWeekdays | Phone first" } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 38, title: "Wood, delivery and repairs", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Where does the wood come from?", answer: "Barns, mills and boats within a day's drive, plus new oak and ash when old boards are too short. The product page says which." },
        { question: "How do you deliver?", answer: "In our own van within 200 km of the workshop, for $80. Farther away we use a furniture carrier and tell you the price before you pay." },
        { question: "Can I return it?", answer: "Anything in stock, yes, within 14 days. We can't take back something made to your size, but we'll fix it if it isn't right." },
        { question: "What if it breaks in ten years?", answer: "Bring it in. We repair our own work for the cost of the materials." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Joints first, glue second", showTitle: true, showBody: true, imageUrl: at("maker"), imageAlt: "A drawing of a maker in an apron" } },
    ],
    "page:contact": [
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Contact", showTitle: true, showBody: true, titleBeside: true, bodyOverride: "Send a photo of the room and rough sizes. We answer within two working days, usually with a question." } },
      { type: "ContactFormSection", settings: { layout: "card", eyebrow: "", title: "Ask for a quote", subtitle: "", buttonLabel: "Send", showPhone: true, showSubject: true, subjectLabel: "What is it?", subjectChoices: "Table\nChairs\nStorage\nRepair", messageLabel: "Sizes, wood and when you need it", visitTitle: "Visit the workshop", visitAddress: "12 Mill Street", visitHours: "Saturday | 10 am to 3 pm\nWeekdays | Phone first" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: at("cupboard"), imageAlt: "A drawing of a slatted wooden cupboard", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  menus: { footerPhotoUrl: at("measure") },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, pageTitleUppercase: false, hideNewsletter: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 60, pageTitleSizePxMobile: 38, catalogHeadingSize: 60, catalogHeadingSizeMobile: 38, navShopLink: "menu", headerActionsAsWords: true, wordmarkStyle: "two-part", wordmarkSize: 2.1, wordmarkWeight: "400", cardTitleFont: "Manrope", pdpTitleSize: 46, announcementBg: "#23523f", announcementColor: "#ffffff", buttonRadius: 0, pdpChipRadius: 0,
    pageGridSide: 40, pageGridSpace: 112, utilityPagesDesign: "open" },
};
