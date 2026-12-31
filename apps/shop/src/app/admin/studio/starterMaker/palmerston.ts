// Salon: a small place people book online, with things to take home (sample brand Palmerston). The price list comes straight
// after the opening, because that's what people look for.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/palmerston/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, goodFor: string, description: string, material: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, ...(material ? { material } : {}), ...(goodFor ? { details: { "Good for": goodFor } } : {}), ...more,
});

export const PALMERSTON: Recipe = {
  id: "starter-salon", name: "Salon", brand: "Palmerston", shortShelf: true,
  mood: "A big split opening in deep blue and pink, a full price list, portraits of the team and opening hours",
  bestFor: ["Booking by the hour", "A small team", "Fine serif lettering"],
  colours: { paper: "#ffffff", ink: "#0b2a3a", soft: "#fbe9ec", muted: "#4c626e", line: "#d9dfe3", accent: "#0c4a66", onAccent: "#ffffff", footer: "#f3c3cd", onFooter: "#0b2a3a", footerMuted: "#3c3f52" },
  fonts: { heading: "Bodoni Moda", headingWeight: 500, body: "DM Sans" },
  frame: { header: ["modern"], product: ["quiet"], card: ["caption"], shop: [""], footer: ["boxes"], bag: ["middle"] },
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
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-salon", "Everyday shampoo", "Shelf"], ["starter-salon", "Curl cream", "Shelf"], ["starter-ritual", "Nail polish", "Shelf"], ["juniper-slow-season", "Glazed cup candle", "Shelf"], ["starter-homeware", "Dipped mug", "Shelf"],
    ["starter-salon", "Fig room diffuser", "For home"], ["starter-homeware", "Tall vase", "For home"], ["starter-toolroom", "Seagrass basket", "For home"], ["starter-toolroom", "Kalanchoe, orange", "For home"],
    ["starter-roster", "Croissants", "Treats"], ["starter-roster", "Cinnamon knots", "Treats"], ["starter-roster", "Lemon meringue", "Treats"], ["starter-ritual", "Lipstick", "Treats"],
    ["starter-salon", "Gift card, $50", "Gifts"], ["starter-salon", "Gift card, $100", "Gifts"], ["starter-riso", "Strawberry", "Gifts"], ["starter-spectrum", "Mini bag", "Gifts"],
  ],
  pages: {
    heroPage: [
      { type: "SplitOpeningSection", settings: {"layout": "image-right", "panel": "button", "linkStyle": "buttons", "buttonShape": "site", "phonePhotoFirst": true, "eyebrow": "", "accentWord": "", "titleSizePx": 104, "titleSizePxMobile": 52, "title": "Come and see us", "body": "Open Monday to Saturday, late on Thursdays.", "ctaText": "Book a time", "ctaUrl": "/book", "secondaryCtaText": "See the shelf", "secondaryCtaUrl": "/collections/shelf", "imageUrl": "/starters/palmerston/clear/room.webp", "imageAlt": "A drawing of two pink armchairs and a lamp against a dark blue wall"} },
      { type: "ServiceMenuSection", settings: {"design": "columns", "eyebrow": "", "title": "Prices", "subtitle": "Times are a guide. If we run over, the price stays the same.", "buttonLabel": "Book a time", "showLength": true, "showDescription": false, "showBook": true, "align": "left"} },
      { type: "ImageCollageSection", settings: {"layout": "tiles", "gap": 0, "showCaptions": false, "title": "", "items": [{"imageUrl": "/starters/wabash/clear/class.webp", "alt": "A drawing of someone teaching beside a blackboard", "title": "", "linkUrl": "/book", "size": "big"}, {"title": "New faces welcome", "caption": "Book a first visit", "linkUrl": "/book", "tileColor": "#f3c3cd", "tileTextColor": "#0b2a3a"}, {"imageUrl": "/starters/merrin/teacher.webp", "alt": "A drawing of a smiling person in an apron", "title": "", "linkUrl": "/book"}, {"imageUrl": "/starters/lisgar/clear/living.webp", "alt": "A drawing of an armchair and a lamp", "title": "", "linkUrl": "/book"}, {"title": "Something for everyone", "caption": "Book a time", "linkUrl": "/book"}]} },
      { type: "BookingTeamSection", settings: {"design": "portraits", "eyebrow": "", "title": "Who you'll see", "showServices": false, "align": "left"} },
      plainRow("Take something home", "Shop everything", "/collections/all", {"productSource": "category", "productCategory": "Shelf", "productLimit": 5, "columnsDesktop": 5, "imageAspectRatio": "4:5", "headingSize": 40, "productLimitMobile": 4}),
      { type: "FAQSection", settings: {"layout": "ruled", "title": "Before you come", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Do I need a booking?", "answer": "Not for a look round. For time with one of us, pick it online. You can move it up to 24 hours before."}, {"question": "I haven't been before. What happens?", "answer": "Come in and say hello. We'll show you round and hear what you'd like."}, {"question": "Can I bring my child?", "answer": "Yes. There's a low chair and a box of toys."}, {"question": "What if I'm not happy?", "answer": "Tell us within a week and we'll put it right. It happens a few times a year and nobody minds."}], "headingSize": 40} },
      { type: "BookingHoursSection", settings: {"design": "plain", "eyebrow": "", "title": "Hours and address", "address": "12 Mill Street", "showMap": false, "showCancelRule": false, "note": "Look for the pink door. There are two parking spots at the back.", "align": "left"} },
    ],
    "page:about": [
      { type: "PageContentSection", settings: {"design": "half", "titleOverride": "Painted pink over a weekend, and never changed back", "showTitle": true, "showBody": true, "imageUrl": "/starters/palmerston/clear/room.webp", "imageAlt": "A drawing of two pink armchairs and a lamp against a dark blue wall"} },
      { type: "BookingTeamSection", settings: {"design": "portraits", "eyebrow": "", "title": "The team", "showServices": false, "align": "left"} },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: {"layout": "photo", "title": "Send us a message", "subtitle": "For anything about a booking, the link in your booking email is fastest. For everything else, we'll answer the same day we're open.", "buttonLabel": "Send message", "showPhone": false, "showSubject": false, "note": "12 Mill Street. Late on Thursdays, until 8.", "imageUrl": "/starters/wabash/clear/pair.webp", "imageAlt": "A drawing of two people in aprons", "photoSide": "left"} },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: {"design": "half", "titleOverride": "Delivery and returns", "showTitle": true, "showBody": true, "imageUrl": "/starters/tilbrook/clear/shelf.webp", "imageAlt": "A drawing of shelves of cups, bowls and a teapot", "bodyRows": "lines", "rowHeads": "plain"} },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  extra: { ...POLISHED, cartDrawerDesign: "window", pageTitleUppercase: false, hideNewsletter: true, footerCardRadius: 0, footerBrandAlign: "start", showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "500", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "500", navLinkOpacity: 1, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 64, pageTitleSizePxMobile: 40, catalogHeadingSize: 64, catalogHeadingSizeMobile: 40, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.3, wordmarkWeight: "500", cardTitleFont: "DM Sans", pdpTitleSize: 48, announcementBg: "#f3c3cd", announcementColor: "#0b2a3a", buttonColor: "#0c4a66", buttonTextColor: "#ffffff", buttonHoverBgColor: "#0b2a3a", buttonHoverTextColor: "#ffffff", buttonRadius: 0, pdpChipRadius: 0,
    pageGridSide: 40, pageGridSpace: 112, utilityPagesDesign: "open" },
};
