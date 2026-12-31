// Gallery: a white, quiet shop of any kind where the pictures bring the colour (sample brand Osler). Rebuilt on 23 December 2026: one photographer's own
// photographs of Iceland, laid into real empty frames on real walls. White, black words, and no colour except the pictures.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/osler/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, wide: boolean, description: string, more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material: "Pigment ink on 310 g cotton paper", dimensions: wide ? "40 x 30 cm, 70 x 50 cm or 100 x 70 cm" : "30 x 40 cm, 50 x 70 cm or 70 x 100 cm", details: { "Shape": wide ? "Wide" : "Tall" },
  options: [{ name: "Size", values: ["Small", "Medium", "Large"] }, { name: "Frame", values: ["No frame", "Oak", "Black"] }], ...more,
});

export const OSLER: Recipe = {
  id: "starter-gallery", name: "Gallery", brand: "Osler",
  mood: "One wide picture, lots of white, serif headings and no colour except what is in the pictures",
  bestFor: ["Quiet, white pages", "Pictures first", "Serif lettering"],
  colours: { paper: "#ffffff", ink: "#151515", soft: "#f0eeeb", muted: "#5c5a57", line: "#dad7d2", accent: "#151515", onAccent: "#ffffff", footer: "#f0eeeb", onFooter: "#151515", footerMuted: "#5c5a57" },
  fonts: { heading: "EB Garamond", headingWeight: 400, body: "Work Sans" },
  frame: { header: ["split"], product: ["quiet"], card: ["centred"], shop: [""], footer: ["line"], bag: ["full"] },
  shape: { corners: 0, photo: "1:1", columns: 3 },
  notice: "Ready to send, usually within five days", shopHeading: "Everything", shopIntro: "",
  products: [
    p("Kirkjufell in August", "kirkjufell", "Mountains", 60, true, "Ten in the evening, with the sun still up. The shutter was open for four seconds, which is what the water is doing."),
    p("Black church", "church", "Places", 60, false, "It has been painted with tar so many times that the boards have gone round at the edges."),
    p("Ice, from above", "ice", "Water", 60, false, "A glacier in the south. The black lines are ash from old eruptions."),
    p("Puffin, resting", "puffin", "Wildlife", 60, true, "Taken from a small boat with the engine off. It looked at us for about a minute."),
    p("The road north", "road", "Places", 60, false, "We waited for a car and none came. We like it better empty."),
    p("Waterfall after rain", "skogafoss", "Water", 60, false, "The spray reaches the car park. Every photo from closer up is just white."),
    p("Two peaks, early", "two-peaks", "Mountains", 60, true, "Five in the morning. If you look along the bottom there are three horses."),
    p("Basalt canyon", "canyon", "Water", 60, false, "The river was brown until they built a dam upstream. Now it's this colour from June to August."),
    p("Two seals", "seals", "Wildlife", 60, false, "Low tide on the west coast. The pale one snored."),
    p("Lava field", "lava", "Mountains", 60, false, "Nothing here is taller than your knee for eleven kilometres, apart from the mountain."),
    p("Gulls following a boat", "gulls", "Wildlife", 60, true, "There are 84 birds in it. Someone who bought one counted."),
    p("Gorge", "gorge", "Mountains", 60, false, "Forty minutes' walk from the road, then a rope. Prints dark, so hang it somewhere bright."),
    p("Meltwater", "meltwater", "Water", 60, true, "A piece of ice the size of a dinner table, washed up on a black beach."),
    p("Harbour in the north", "ship", "Places", 60, false, "An oak boat from the 1950s that now takes people to see whales."),
    p("Humpback", "whale", "Wildlife", 60, true, "The third one that morning. The other two are photos of splashes.", { soldOut: true }),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-gallery", "Kirkjufell in August", "For the wall"], ["starter-gallery", "Black church", "For the wall"], ["starter-gallery", "Humpback", "For the wall"], ["starter-riso", "Heron", "For the wall"], ["starter-residence", "Oak floor lamp", "For the wall"],
    ["starter-homeware", "Teapot", "For the table"], ["starter-homeware", "Ribbed carafe", "For the table"], ["starter-workshop", "Dinner plate", "For the table"], ["starter-workshop", "Milk jug", "For the table"],
    ["starter-homeware", "Tall vase", "For the shelf"], ["starter-photobooks", "Grazing", "For the shelf"], ["starter-photobooks", "Same Sea", "For the shelf"], ["starter-toolroom", "Terracotta pot", "For the shelf"],
    ["starter-photobooks", "Swan", "To give"], ["starter-riso", "Six postcards", "To give"], ["juniper-catalogue", "Sketchbook, green", "To give"], ["starter-ritual", "Brush set, three", "To give"],
  ],
  pages: {
    heroPage: [
      { type: "PhotoOpeningSection", settings: {"layout": "pair", "eyebrow": "", "title": "A few good things,\nchosen slowly", "body": "", "ctaText": "See everything", "ctaUrl": "/collections/all", "secondaryCtaText": "Help with sizes", "secondaryCtaUrl": "/page/contact", "captionLeft": "", "captionRight": "", "imageUrl": "/starters/northline/clear/summer.webp", "imageAlt": "A drawing of three people standing on green, yellow and lilac panels"} },
      plainRow("Most often bought", "See everything", "/collections/all", {"headingSize": 32, "productSource": "all", "productLimit": 6, "productLimitMobile": 6, "columnsDesktop": 3, "imageAspectRatio": "1:1"}),
      { type: "MulticolumnSection", settings: {"title": "Which size?", "cardStyle": "plain", "photoShape": "4:5", "columns": 3, "align": "left", "mobileColumns": 1, "headingSize": 32, "items": [{"imageUrl": "/starters/tilbrook/clear/room.webp", "imageAlt": "A drawing of a small vase and cup on a little table", "title": "Small", "body": "For a shelf, a narrow corner or a row of three."}, {"imageUrl": "/starters/tilbrook/clear/table.webp", "imageAlt": "A drawing of a jug and bowls on a table", "title": "Medium", "body": "The one most people take home."}, {"imageUrl": "/starters/lisgar/clear/living.webp", "imageAlt": "A drawing of an armchair, a floor lamp and a picture on the wall", "title": "Large", "body": "Needs a space of its own, and sometimes two people to carry."}]} },
      { type: "CollectionListSection", settings: {"design": "wide", "title": "By place at home", "headingSize": 32, "columns": 4, "photoShape": "4:5", "align": "left", "items": [{"title": "For the wall", "linkUrl": "/collections/for-the-wall", "imageUrl": "/starters/osler/clear/lava-2.webp"}, {"title": "For the table", "linkUrl": "/collections/for-the-table", "imageUrl": "/starters/tilbrook/clear/table-carafe.webp"}, {"title": "For the shelf", "linkUrl": "/collections/for-the-shelf", "imageUrl": "/starters/tilbrook/clear/shelf.webp"}, {"title": "To give", "linkUrl": "/collections/to-give", "imageUrl": "/starters/tarlow/kit.jpg"}]} },
      plainRow("For the table", "All for the table", "/collections/for-the-table", {"productSource": "category", "productCategory": "For the table", "productLimit": 4, "columnsDesktop": 4, "imageAspectRatio": "1:1", "headingSize": 32}),
      { type: "ImageWithTextSection", settings: {"design": "edge", "layout": "image-left", "eyebrow": "", "title": "How we look after it", "body": "Each thing is checked by hand before it leaves, wrapped in paper and packed so nothing moves. If it isn't right, we put it right.", "ctaText": "About Osler", "ctaUrl": "/page/about", "imageUrl": "/starters/merrin/teacher.webp", "imageAlt": "A drawing of a person in an apron on a yellow background", "fact1Title": "Five days", "fact1Text": "To get it ready", "fact2Title": "Packed by hand", "fact2Text": "So it arrives whole", "fact3Title": "30 days", "fact3Text": "To send it back"} },
      { type: "FAQSection", settings: {"layout": "ruled", "title": "Questions and delivery", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Can you wrap it as a present?", "answer": "Yes. Add your note at checkout and we tuck it in."}, {"question": "Can I see it before I buy?", "answer": "Yes. Come on a Thursday or Friday, 11 to 5."}, {"question": "How long does it take?", "answer": "Five days to get it ready, then two to six in the post."}, {"question": "What if it arrives damaged?", "answer": "Send us a photo and we'll replace it."}], "headingSize": 32} },
    ],
    "page:about": [
      { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 640, "photoHeightPhone": 280, "items": [{"title": "", "imageUrl": "/starters/ashdown/study.webp", "alt": "A drawing of a yellow room with a desk, an armchair and shelves"}], "paddingTop": 0, "paddingBottom": 0} },
      { type: "PageContentSection", settings: {"design": "story", "titleOverride": "Started small, and kept it that way", "showTitle": true, "showBody": true, "titleBeside": true, "bodyRows": "lines", "rowHeads": "plain"} },
    ],
    "page:contact": [
      { type: "ContactFormSection", settings: {"layout": "photo", "title": "Ask us anything", "subtitle": "Not sure what you need? Send a photo and tell us what it's for. We'll answer with a suggestion.", "buttonLabel": "Send message", "showPhone": false, "showSubject": false, "note": "Come and look: 12 Mill Street, Thursday and Friday, 11 to 5.", "imageUrl": "/starters/lisgar/clear/living.webp", "imageAlt": "A drawing of an armchair, a floor lamp and a picture on the wall", "photoInside": true} },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: {"design": "half", "titleOverride": "Delivery and returns", "showTitle": true, "showBody": true, "imageUrl": "/starters/tarlow/kit.jpg", "imageAlt": "A drawing of a wooden box of things", "bodyRows": "lines", "rowHeads": "plain", "photoInside": true} },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "PhotoOpeningSection", settings: {"layout": "pair", "eyebrow": "", "title": "Time set aside,\njust for you", "body": "", "ctaText": "Book a time", "ctaUrl": "/book", "secondaryCtaText": "Ask a question", "secondaryCtaUrl": "/page/contact", "captionLeft": "", "captionRight": "", "imageUrl": "/starters/northline/clear/summer.webp", "imageAlt": "A drawing of three people standing on green, yellow and lilac panels"} },
        { type: "ServiceMenuSection", settings: {"design": "left", "eyebrow": "", "align": "left", "title": "What you can book"} },
        { type: "MulticolumnSection", settings: {"title": "How long do you need?", "cardStyle": "plain", "photoShape": "4:5", "columns": 3, "align": "left", "mobileColumns": 1, "headingSize": 32, "items": [{"imageUrl": "/starters/wabash/clear/teacher.webp", "imageAlt": "A drawing of a person holding a blue pot", "title": "A short visit", "body": "For one question, or to meet us."}, {"imageUrl": "/starters/wabash/clear/class.webp", "imageAlt": "A drawing of someone teaching beside a blackboard", "title": "An hour", "body": "The one most people book."}, {"imageUrl": "/starters/wabash/clear/pair.webp", "imageAlt": "A drawing of two people in aprons", "title": "Half a day", "body": "For bigger jobs, or for two people together."}]} },
        { type: "BookTimeSection", settings: {"design": "photos", "eyebrow": "", "align": "left"} },
        { type: "ImageWithTextSection", settings: {"design": "edge", "layout": "image-left", "eyebrow": "", "title": "How we look after you", "body": "We read your notes before you come, start on time and leave room to talk. If something isn't right, tell us and we'll put it right.", "ctaText": "About Osler", "ctaUrl": "/page/about", "imageUrl": "/starters/rushton/clear/draw.webp", "imageAlt": "A drawing of a person holding up a sketch", "fact1Title": "A reminder", "fact1Text": "The day before", "fact2Title": "On time", "fact2Text": "So you're not kept waiting", "fact3Title": "One day", "fact3Text": "Notice to change"} },
        { type: "BookingHoursSection", settings: {"design": "plain", "eyebrow": "", "align": "left"} },
        { type: "FAQSection", settings: {"layout": "ruled", "title": "Before you book", "subtitle": "", "showSearch": false, "contactText": "Ask us something else", "contactUrl": "/page/contact", "items": [{"question": "Can I change my time?", "answer": "Yes. Use the link in your confirmation, up to a day before."}, {"question": "Can I bring someone?", "answer": "Yes. Say so in the notes."}, {"question": "Do I need to bring anything?", "answer": "Only what you'd like us to look at."}, {"question": "Where do I go?", "answer": "12 Mill Street. It's in your confirmation too."}], "headingSize": 32} },
      ],
      "page:about": [
        { type: "ImageCollageSection", settings: {"layout": "joined", "title": "", "gap": 0, "photoHeight": 640, "photoHeightPhone": 280, "items": [{"title": "", "imageUrl": "/starters/lisgar/clear/room.webp", "alt": "A drawing of a room with a blue sofa, plants and a lamp"}], "paddingTop": 0, "paddingBottom": 0} },
        { type: "PageContentSection", settings: {"design": "story", "titleOverride": "Started small, and kept it that way", "showTitle": true, "showBody": true, "titleBeside": true, "bodyRows": "lines", "rowHeads": "plain"} },
      ],
    },
  },
  extra: { ...POLISHED, pageTitleUppercase: false, hideNewsletter: false, footerSignup: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 15, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleFont: "Work Sans", cardTitleTracking: 0, cardTitleSize: 16, cardTitleWeight: "400", cardPriceSize: 15, cardPriceWeight: "400", navLinkSize: 16, navLinkWeight: "400", navLinkOpacity: 1, pdpTitleSize: 44, pdpPriceSize: 20, pdpDescSize: 17, pdpSwatchSize: 32, productImageLayout: "grid", pageTitleSizePx: 60, pageTitleSizePxMobile: 38, catalogHeadingSize: 60, catalogHeadingSizeMobile: 38, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 2.2, wordmarkWeight: "400", announcementBg: "#151515", announcementColor: "#ffffff",
    pageGridSide: 48, pageGridGap: 32, pageGridRow: 64, pageGridSpace: 128, cartDrawerDesign: "halves", checkoutLook: "halves", checkoutSlipBg: "#f0eeeb", bandColor1: "#f0eeeb", bandColor2: "#f0eeeb", bandColor3: "#f0eeeb", bandColor4: "#f0eeeb", utilityPagesDesign: "open", headerActionsAsWords: true },
};
