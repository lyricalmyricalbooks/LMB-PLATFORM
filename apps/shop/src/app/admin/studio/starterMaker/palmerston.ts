// Salon: a neighbourhood hair and nail salon people book online (sample brand Palmerston). Rebuilt on 23 December 2026 with
// one real photo shoot in one real salon. The price list comes straight after the opening, because that's what people look for.
import type { Recipe } from "./starterMaker";
import { plainRow } from "./recipeParts";
const at = (n: string) => `/starters/palmerston/${n}.jpg`;
const p = (title: string, file: string, category: string, price: number, goodFor: string, description: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, ...(material ? { material } : {}), ...(goodFor ? { details: { "Good for": goodFor } } : {}), ...more,
});

export const PALMERSTON: Recipe = {
  id: "starter-salon", name: "Salon", brand: "Palmerston", shortShelf: true,
  mood: "For salons and studios that take bookings: a big blue opening, a full price list, portraits of the team and opening hours",
  bestFor: ["Hair and nail salons", "Beauty and wellness", "Anything booked by the hour"],
  colours: { paper: "#ffffff", ink: "#0b2a3a", soft: "#fbe9ec", muted: "#4c626e", line: "#d9dfe3", accent: "#0c4a66", onAccent: "#ffffff", footer: "#f3c3cd", onFooter: "#0b2a3a", footerMuted: "#3c3f52" },
  fonts: { heading: "Bodoni Moda", headingWeight: 500, body: "DM Sans" },
  frame: { header: ["modern", "centered", "minimal"], product: ["quiet", "open", "split"], card: ["", "centred", "caption"], shop: [""], footer: ["line", "full", "card"], bag: ["right", "full", "left"] },
  shape: { corners: 0, photo: "4:5", columns: 4 },
  notice: "Now booking for January", shopHeading: "To take home", shopIntro: "",
  products: [
    p("Everyday shampoo", "shampoo", "Hair care", 26, "All hair", "What we use at the basin. It rinses out fast and doesn't strip colour.", "250 ml. No sulphates, light pear scent."),
    p("Everyday conditioner", "conditioner", "Hair care", 28, "Dry hair", "Leave it on for as long as it takes to wash the rest of you. Fine hair only needs it on the ends.", "250 ml. Oat oil and glycerin."),
    p("Curl cream", "curl-cream", "Hair care", 30, "Curly hair", "Rake it through soaking wet hair, scrunch, then leave it alone until it's dry.", "200 ml. Shea butter, flaxseed, no silicone."),
    p("Repair mask", "mask", "Hair care", 34, "Coloured hair", "Ten minutes, once a week. Elena sends everyone who bleaches home with one.", "200 ml. Plant keratin and avocado oil."),
    p("Travel set, three bottles", "travel", "Hair care", 32, "All hair", "Shampoo, conditioner and curl cream in 90 ml bottles that pass airport security. We refill them for $6 each.", "3 x 90 ml, silicone bottles."),
    p("Detangling brush", "brush", "For home", 24, "Wet hair", "Bends instead of pulling. Start at the ends and work up.", "Nylon bristles, 23 cm long."),
    p("Fig room diffuser", "diffuser", "For home", 48, "", "The smell people ask about when they walk in. Lasts about three months in a small room.", "120 ml, glass and beech.", { soldOut: true }),
    p("Gift card, $50", "gift", "Gift cards", 50, "", "Comes by email straight away, with your note. It works for appointments and products and doesn't run out.", ""),
    p("Gift card, $100", "gift-2", "Gift cards", 100, "", "Covers a cut, with a little left over. Comes by email straight away, with your note.", "", { morePhotos: [at("gift")] }),
  ],
  pages: {
    heroPage: [
      { type: "SplitOpeningSection", settings: { layout: "image-right", panel: "button", linkStyle: "buttons", buttonShape: "site", phonePhotoFirst: true, eyebrow: "", accentWord: "", titleSizePx: 104, titleSizePxMobile: 52, title: "Cuts, colour and nails", body: "Palmerston Avenue, Toronto. Open Monday to Saturday, late on Thursdays.", ctaText: "Book a time", ctaUrl: "/book", secondaryCtaText: "Shop hair care", secondaryCtaUrl: "/collections/hair-care", imageUrl: at("mirror"), imageAlt: "A stylist cutting a client's curly hair in front of round mirrors in a pink salon" } },
      { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", title: "Prices", subtitle: "Every cut includes a wash and a blow-dry. If your hair needs longer than we booked, the price stays the same.", buttonLabel: "Book a time", showLength: true, showDescription: false, showBook: true, align: "left" } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: at("nail-bar"), alt: "A nail technician working on a client's hand at a table with plants behind", title: "", linkUrl: "/book", size: "big" },
        { title: "Gel colours, 90 of them", caption: "Book a manicure", tileColor: "#f3c3cd", tileTextColor: "#0b2a3a", linkUrl: "/book" },
        { imageUrl: at("swatches"), alt: "A fan of nail colour samples on a pink towel", title: "", linkUrl: "/book" },
        { imageUrl: at("curls"), alt: "A smiling client with a fresh curly bob", title: "", linkUrl: "/book" },
        { title: "Curly hair, cut dry", caption: "Book a curl cut", linkUrl: "/book" } ] } },
      { type: "BookingTeamSection", settings: { design: "portraits", eyebrow: "", title: "Who you'll see", showServices: false, align: "left" } },
      plainRow("What we use, to take home", "Shop everything", "/collections/all", { headingSize: 40, productSource: "category", productCategory: "Hair care", productLimit: 5, productLimitMobile: 4, columnsDesktop: 5, imageAspectRatio: "4:5" }),
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 40, title: "Before you come", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "What if I need to change my time?", answer: "Use the link in your booking email, up to 24 hours before. After that, please phone, because someone may be waiting for a place." },
        { question: "Do I need a test before colour?", answer: "Yes, if it's your first time with us. It takes five minutes and has to be done two days before, so drop in whenever we're open." },
        { question: "Can I bring my child?", answer: "Yes. There's a low chair and a box of toys, and children under 12 have their own price." },
        { question: "What if I don't like it?", answer: "Tell us within a week and we'll fix it for free. It happens a few times a year and nobody minds." } ] } },
      { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", title: "Hours and address", address: "Palmerston Avenue, Toronto", showMap: true, showCancelRule: false, align: "left" } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ImageCollageSection", settings: { layout: "tiles", gap: 0, showCaptions: false, title: "", items: [
        { imageUrl: at("room"), alt: "Two pink velvet armchairs and a lamp against a dark blue wall", title: "", linkUrl: "/book" }, { imageUrl: at("shelf"), alt: "Shelves of hair products on a pink wall", title: "", linkUrl: "/collections/all" },
        { imageUrl: at("trim"), alt: "Hands combing and cutting a client's hair", title: "", linkUrl: "/book" }, { imageUrl: at("nails"), alt: "A nail file against a client's fingertip on a pink towel", title: "", linkUrl: "/book" } ] } },
      { type: "BookingTeamSection", settings: { design: "portraits", eyebrow: "", title: "The team", showServices: false, align: "left" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { pageTitleUppercase: false, hideNewsletter: true, footerCardRadius: 0, footerBrandAlign: "start", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, contentWidthMode: "margins", contentSideMargin: 1, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 64, pageTitleSizePxMobile: 40, catalogHeadingSize: 64, catalogHeadingSizeMobile: 40, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.3, wordmarkWeight: "500", cardTitleFont: "DM Sans", pdpTitleSize: 48, announcementBg: "#f3c3cd", announcementColor: "#0b2a3a", buttonColor: "#0c4a66", buttonTextColor: "#ffffff", buttonHoverBgColor: "#0b2a3a", buttonHoverTextColor: "#ffffff", buttonRadius: 0, pdpChipRadius: 0 },
};
