// Commission: furniture made to order from old timber (sample brand Rushton). Rebuilt on 23 December 2026 with real furniture on
// one plain grey, which is also the page's own colour, and a real maker at a real bench. It ends with the enquiry form.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/rushton/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, weeks: string, description: string, dimensions: string, material: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, dimensions, material, details: { "Ready in": weeks }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const SIX = "6 weeks", TEN = "10 weeks", NOW = "In stock";
const any = (n: string) => `/starters/${n}.webp`;

export const RUSHTON: Recipe = {
  id: "starter-commission", name: "Commission", brand: "Rushton",
  mood: "For things made or chosen to order: one plain grey page, big pictures, four steps and an enquiry form",
  bestFor: ["Things made to order", "A price before you buy", "Larger, careful purchases"],
  colours: { paper: "#eeeef0", ink: "#1d1b19", soft: "#e2e2e5", muted: "#57555a", line: "#cbcbd0", accent: "#23523f", onAccent: "#ffffff", footer: "#23523f", onFooter: "#ffffff", footerMuted: "#cfe0d7" },
  fonts: { heading: "Hedvig Letters Serif", headingWeight: 400, body: "Manrope" },
  frame: { header: ["split"], product: ["quiet"], card: [""], shop: [""], footer: ["picture"], bag: ["page"] },
  shape: { corners: 0, photo: "1:1", columns: 4 },
  notice: "Made to order, with a price before we start", shopHeading: "Everything we offer", shopIntro: "",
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
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-commission", "Ladder-back chair", "Made to order"], ["starter-commission", "Striped dining table", "Made to order"], ["starter-commission", "Leather club chair", "Made to order"], ["starter-larder", "Lemon meringue tart", "Made to order"], ["starter-homeware", "Teapot", "Made to order"], ["starter-workshop", "Dinner plate", "Made to order"],
    ["starter-commission", "Old plank bench", "Ready now"], ["starter-commission", "Plank bench, blue leg", "Ready now"], ["juniper-catalogue", "Large notebook, blue", "Ready now"], ["starter-toolroom", "Long wicker basket", "Ready now"], ["juniper-slow-season", "Glass candle", "Ready now"],
    ["juniper-catalogue", "Wooden ruler", "Small things"], ["starter-homeware", "Walnut bowl", "Small things"], ["starter-toolroom", "Garden snips", "Small things"],
    ["starter-salon", "Gift card, $50", "Gifts"], ["juniper-slow-season", "First candle box", "Gifts"], ["starter-salon", "Fig room diffuser", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "ImageCollageSection", settings: { layout: "opening", gap: 0, showCaptions: false, eyebrow: "", title: "Made to order,\nor ready now", ctaText: "See everything", ctaUrl: "/collections/all", secondaryCtaText: "Ask for a quote", secondaryCtaUrl: "/page/contact", items: [
        { imageUrl: at("cat-table"), alt: "A drawing of a long table with a striped top", linkUrl: "/collections/made-to-order" },
        { imageUrl: any("tilbrook/clear/teapot"), alt: "A drawing of a clay teapot", linkUrl: "/collections/small-things" },
        { imageUrl: at("cat-chair"), alt: "A drawing of a wooden chair", linkUrl: "/collections/ready-now" },
        { imageUrl: any("haddon/clear/wicker"), alt: "A drawing of a long wicker basket", linkUrl: "/collections/gifts" } ] } },
      { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-left", eyebrow: "", title: "Made by a few people who care", body: "We use good materials and take the time each thing needs. Come and see them on Saturdays.", ctaText: "About us", ctaUrl: "/page/about", imageUrl: at("mark"), imageUrl__focalY: 0, imageAlt: "A drawing of a person marking a board with a pencil" } },
      plainRow("Made to order", "All made to order", "/collections/made-to-order", { headingSize: 38, productSource: "category", productCategory: "Made to order", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "1:1" }),
      { type: "MulticolumnSection", settings: { title: "How an order works", cardStyle: "plain", columns: 4, align: "left", mobileColumns: 1, headingSize: 38, items: [
        { imageUrl: at("draw"), imageAlt: "A drawing of a person in an apron holding up a plan", title: "You tell us what you want", body: "A photo and a few notes are enough to start." },
        { imageUrl: at("measure"), imageAlt: "A drawing of a person holding a yellow measuring tape", title: "We send a price", body: "It's fixed, and changing your mind before you say yes is free." },
        { imageUrl: at("plank"), imageAlt: "A drawing of a person in an apron holding a thick board", title: "You choose the details", body: "Come in, or we'll send photos of three. Then you pay a third." },
        { imageUrl: at("mark-wide"), imageAlt: "A drawing of a person marking a board with a pencil", title: "We make it and hand it over", body: "Most take six to ten weeks. Collect it, or we bring it to you." } ] } },
      plainRow("Ready now", "All ready now", "/collections/ready-now", { headingSize: 38, productSource: "category", productCategory: "Ready now", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "1:1" }),
      { type: "ContactFormSection", settings: { layout: "card", eyebrow: "", title: "Ask for a quote", subtitle: "We answer within two working days, usually with a question.", buttonLabel: "Send", showPhone: true, showSubject: true, subjectLabel: "What is it?", subjectChoices: "Something made to order\nSomething ready now\nA repair\nSomething else", messageLabel: "What you need, and when you need it", visitTitle: "Visit us", visitAddress: "12 Mill Street", visitHours: "Saturday | 10 am to 3 pm\nWeekdays | Phone first" } },
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 38, title: "Materials, delivery and repairs", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "What is it made from?", answer: "Every product page says what it's made of and where that came from, as far as we know it." },
        { question: "How do you deliver?", answer: "Within 200 km we bring it ourselves for $80. Farther away we use a carrier and tell you the price before you pay." },
        { question: "Can I return it?", answer: "Anything ready now, yes, within 14 days. We can't take back something made for you, but we'll fix it if it isn't right." },
        { question: "What if it breaks?", answer: "Bring it in. We repair our own work for the cost of the materials." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Careful work, no shortcuts", showTitle: true, showBody: true, imageUrl: at("maker"), imageAlt: "A drawing of a person in an apron" } },
    ],
    "page:contact": [
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Contact", showTitle: true, showBody: true, titleBeside: true } },
      { type: "ContactFormSection", settings: { layout: "card", eyebrow: "", title: "Ask for a quote", subtitle: "", buttonLabel: "Send", showPhone: true, showSubject: true, subjectLabel: "What is it?", subjectChoices: "Something made to order\nSomething ready now\nA repair\nSomething else", messageLabel: "What you need, and when you need it", visitTitle: "Visit us", visitAddress: "12 Mill Street", visitHours: "Saturday | 10 am to 3 pm\nWeekdays | Phone first" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: any("haddon/clear/wicker"), imageAlt: "A drawing of a long wicker basket", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  menus: { footerPhotoUrl: at("measure") },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. A first conversation is free",
    pages: {
      heroPage: [
        { type: "ImageCollageSection", settings: { layout: "opening", gap: 0, showCaptions: false, eyebrow: "", title: "Book a time,\nand talk it through", ctaText: "Book a time", ctaUrl: "/book", secondaryCtaText: "Ask for a quote", secondaryCtaUrl: "/page/contact", items: [
          { imageUrl: at("draw"), alt: "A drawing of a person in an apron holding up a plan", linkUrl: "/book" },
          { imageUrl: at("measure"), alt: "A drawing of a person holding a yellow measuring tape", linkUrl: "/book" },
          { imageUrl: at("maker"), alt: "A drawing of a person in an apron holding a thick board", linkUrl: "/book" },
          { imageUrl: at("mark"), alt: "A drawing of a person marking a board with a pencil", linkUrl: "/book" } ] } },
        { type: "ImageWithTextSection", settings: { design: "edge", layout: "image-left", eyebrow: "", title: "Made by a few people who care", body: "We take the time each job needs. Come in and talk it over before you decide anything.", ctaText: "About us", ctaUrl: "/page/about", imageUrl: at("mark"), imageUrl__focalY: 0, imageAlt: "A drawing of a person marking a board with a pencil" } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "MulticolumnSection", settings: { title: "How a visit works", cardStyle: "plain", columns: 4, align: "left", mobileColumns: 1, headingSize: 38, items: [
          { imageUrl: at("draw"), imageAlt: "A drawing of a person in an apron holding up a plan", title: "Pick a time", body: "Choose what you want to talk about and when." },
          { imageUrl: at("measure"), imageAlt: "A drawing of a person holding a yellow measuring tape", title: "Tell us a little", body: "A photo or a few notes help us prepare." },
          { imageUrl: at("plank"), imageAlt: "A drawing of a person in an apron holding a thick board", title: "Come in", body: "We show you examples and answer your questions." },
          { imageUrl: at("mark-wide"), imageAlt: "A drawing of a person marking a board with a pencil", title: "Get a written price", body: "It follows within two working days, with no pressure to say yes." } ] } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left", title: "Choose a time" } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", headingSize: 38, title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Does the first visit cost anything?", answer: "A first conversation is free. Longer sessions show their price when you book." },
          { question: "What should I bring?", answer: "A photo, rough measurements and any ideas you have saved." },
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." } ] } },
        { type: "ContactFormSection", settings: { layout: "card", eyebrow: "", title: "Ask for a quote", subtitle: "Prefer to write first? We answer within two working days.", buttonLabel: "Send", showPhone: true, showSubject: true, subjectLabel: "What is it?", subjectChoices: "A visit\nA quote\nA repair\nSomething else", messageLabel: "What you need, and when you need it", visitTitle: "Visit us", visitAddress: "12 Mill Street", visitHours: "Saturday | 10 am to 3 pm\nWeekdays | Phone first" } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Careful work, no shortcuts", showTitle: true, showBody: true, imageUrl: at("maker"), imageAlt: "A drawing of a person in an apron" } },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "letter", pageTitleUppercase: false, hideNewsletter: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 60, pageTitleSizePxMobile: 38, catalogHeadingSize: 60, catalogHeadingSizeMobile: 38, navShopLink: "menu", headerActionsAsWords: true, wordmarkStyle: "two-part", wordmarkSize: 2.1, wordmarkWeight: "400", cardTitleFont: "Manrope", pdpTitleSize: 46, announcementBg: "#23523f", announcementColor: "#ffffff", buttonRadius: 0, pdpChipRadius: 0,
    pageGridSide: 40, pageGridSpace: 112, utilityPagesDesign: "open" },
};
