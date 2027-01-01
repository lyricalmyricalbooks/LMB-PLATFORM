// Larder: bread, buns and tarts (sample brand Marchmount Bread). Rebuilt on 23 December 2026 with real loaves from one home
// baker's photographs. White, near-black and a loud bakery red. It opens with the shop's categories as very large words on red.
import type { Recipe } from "./starterMaker";
import { POLISHED, plainRow } from "./recipeParts";
const at = (n: string) => `/starters/marchmount/clear/${n}.webp`;
const p = (title: string, file: string, category: string, price: number, days: string, description: string, material: string, dimensions: string, choice?: [string, string[]], more: Record<string, unknown> = {}) => ({
  title, category, price, photo: at(file), morePhotos: [at(`${file}-2`)], description, material, dimensions, details: { "Baked on": days }, ...(choice ? { options: [{ name: choice[0], values: choice[1] }] } : {}), ...more,
});
const DAILY = "Tuesday to Saturday", WEEKEND = "Friday and Saturday", ANY = "In stock all week";
const loaf = ["Slicing", ["Whole", "Sliced"]] as [string, string[]];

const W = (n: string) => `/starters/${n}.webp`;
export const MARCHMOUNT: Recipe = {
  id: "starter-larder", name: "Larder", brand: "Marchmount",
  mood: "For food and drink: your categories in very large words on a loud colour, then plain rows and what's made on which day",
  bestFor: ["Very large words", "Plain rows", "A weekly rhythm"],
  colours: { paper: "#ffffff", ink: "#221614", soft: "#f4f2f1", muted: "#655a57", line: "#ddd7d5", accent: "#b8261a", onAccent: "#ffffff", footer: "#c4291c", onFooter: "#ffffff", footerMuted: "#ffe3df" },
  fonts: { heading: "Nunito", headingWeight: 900, body: "Nunito Sans" },
  frame: { header: ["shelf"], product: ["market"], card: ["centred"], shop: [""], footer: ["ticket"], bag: ["corner"] },
  shape: { corners: 26, photo: "1:1", columns: 4 },
  notice: "Order online, pick up in the shop", shopHeading: "Everything in the shop", shopIntro: "",
  products: [
    p("Country sourdough", "country", "Bread", 9, DAILY, "The one we'd keep if we could only make one. Good for four days, and better toasted on day three.", "Wheat flour, water, sea salt", "900 g", loaf),
    p("Oat crust loaf", "oat", "Bread", 10, DAILY, "Rolled in oats before it goes in. They fall off when you slice it and you'll find them for a week.", "Wheat, oats, water, sea salt", "900 g", loaf),
    p("Seeded rye", "seeded", "Bread", 11, WEEKEND, "Sunflower, flax and sesame, and a third of it is rye. Heavy, so slice it thin.", "Rye, wheat, sunflower, flax, sesame", "850 g", loaf),
    p("Dark bake", "dark", "Bread", 10, DAILY, "The country loaf with twelve more minutes in the oven. It isn't burnt. Some people send it back anyway.", "Wheat flour, water, sea salt", "850 g"),
    p("Half a country loaf", "half", "Bread", 5, DAILY, "For one person, or for two who aren't sure.", "Wheat flour, water, sea salt", "450 g"),
    p("Sesame plait", "plait", "Bread", 12, WEEKEND, "Soft, a little sweet, and mostly gone by ten. Makes very good French toast on Sunday.", "Wheat, egg, butter, honey, sesame", "650 g"),
    p("Cinnamon knots, box of 6", "knots", "Buns and pastries", 24, DAILY, "Three with pearl sugar and three with almonds. Warm them for five minutes at 160 degrees.", "Wheat, butter, milk, cinnamon, almonds", "Six, 90 g each", ["Topping", ["Mixed", "Pearl sugar", "Almonds"]]),
    p("Chocolate babka", "babka", "Buns and pastries", 16, WEEKEND, "Two dozen layers and too much chocolate. It keeps for three days, in theory.", "Wheat, butter, egg, dark chocolate", "700 g"),
    p("Croissants, bag of 4", "croissants", "Buns and pastries", 18, WEEKEND, "They take us three days to make. Eat them on the first.", "Wheat, butter, milk", "Four, 75 g each"),
    p("Canelés, box of 6", "caneles", "Buns and pastries", 21, WEEKEND, "Crisp outside, custard inside, with rum and vanilla. The rum cooks off, mostly.", "Milk, egg, sugar, wheat, rum, vanilla", "Six, 55 g each"),
    p("Lemon meringue tart", "meringue", "Tarts and cakes", 38, WEEKEND, "Sharp underneath and sweet on top. We finish it with a blowtorch when you come to collect.", "Lemon, egg, butter, wheat, sugar", "Serves 8"),
    p("Burnt cheesecake", "cheesecake", "Tarts and cakes", 44, DAILY, "Black on top and soft in the middle. Take it out of the fridge an hour before you eat it.", "Cream cheese, egg, cream, sugar, wheat", "Serves 10", ["Size", ["Serves 6", "Serves 10"]]),
    p("Passion fruit tart", "custard", "Tarts and cakes", 36, WEEKEND, "Set just enough to slice. The pastry is thin, so carry it flat.", "Passion fruit, egg, butter, wheat, sugar", "Serves 8", undefined, { soldOut: true }),
    p("Apple and rhubarb slice", "apple", "Tarts and cakes", 7, DAILY, "On yesterday's brioche, which is why it's $7 and not $9.", "Apple, rhubarb, brioche, sugar", "One slice"),
    p("Kombucha, 1 litre", "kombucha", "Pantry", 12, ANY, "Brewed in the back for twelve days. Bring the bottle back and the next one is $10.", "Black tea, cane sugar, culture", "1 litre", ["Flavour", ["Unflavoured", "Ginger"]]),
    p("Cold black tea, 1 litre", "tea", "Pantry", 9, ANY, "Steeped overnight in cold water, so it's never bitter. No sugar in it.", "Assam tea, water", "1 litre"),
    p("Proving basket, oval", "basket", "Pantry", 28, ANY, "Cane, with a cotton cover. Dust it with rice flour or the dough will never leave.", "Cane, cotton", "25 cm long", ["Shape", ["Oval", "Round"]]),
    p("Bread flour, 2 kg", "flour", "Pantry", 11, ANY, "The same flour we use, milled an hour away. Use it within three months.", "Hard wheat", "2 kg"),
  ],
  // Sold as any shop: a few of its own drawings beside other starters', in four plain categories.
  mix: [
    ["starter-workshop", "Ribbed mug", "Just in"], ["juniper-slow-season", "Glazed cup candle", "Just in"], ["starter-larder", "Country sourdough", "Just in"], ["starter-homeware", "Stoneware jug", "Just in"], ["starter-salon", "Everyday shampoo", "Just in"], ["starter-larder", "Cinnamon knots, box of 6", "Just in"],
    ["juniper-slow-season", "Glass candles, set of three", "Favourites"], ["starter-homeware", "Teapot", "Favourites"], ["starter-larder", "Lemon meringue tart", "Favourites"], ["starter-workshop", "Dinner plate", "Favourites"],
    ["juniper-slow-season", "First candle box", "Gifts"], ["starter-workshop", "Speckled cup", "Gifts"], ["starter-larder", "Passion fruit tart", "Gifts"], ["starter-salon", "Fig room diffuser", "Gifts"],
    ["starter-larder", "Bread flour, 2 kg", "Everyday"], ["starter-larder", "Kombucha, 1 litre", "Everyday"], ["starter-homeware", "Round board", "Everyday"], ["starter-workshop", "Pinch bowl", "Everyday"],
  ],
  pages: {
    heroPage: [
      { type: "CollectionListSection", settings: { design: "names", title: "A small shop with a few good things.", subtitle: "", align: "left", items: [
        { title: "New", linkUrl: "/collections/just-in", imageUrl: "/starters/wabash/clear/mug.webp" }, { title: "Loved", linkUrl: "/collections/favourites", imageUrl: "/starters/tarlow/trio.jpg" }, { title: "Gifts", linkUrl: "/collections/gifts", imageUrl: "/starters/tarlow/kit.jpg" }, { title: "Daily", linkUrl: "/collections/everyday", imageUrl: "/starters/marchmount/clear/kombucha.webp" } ] } },
      plainRow("New in", "All new things", "/collections/just-in", { headingSize: 34, productSource: "category", productCategory: "Just in", productLimit: 6, productLimitMobile: 6, columnsDesktop: 3, imageAspectRatio: "1:1" }),
      { type: "MulticolumnSection", settings: { cardStyle: "halves", title: "How ordering works", subtitle: "", imageUrl: "/starters/tilbrook/clear/shelfwide.webp", imageAlt: "A drawing of shelves in the shop", items: [
        { title: "Choose", body: "Pick what you want and pay here." }, { title: "We get it ready", body: "We put it together and tell you when it is done." }, { title: "Collect or delivery", body: "Pick it up in the shop, or have it sent to you." } ] } },
      plainRow("Favourites", "All favourites", "/collections/favourites", { headingSize: 34, productSource: "category", productCategory: "Favourites", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "1:1" }),
      { type: "MulticolumnSection", settings: { title: "When we are open", cardStyle: "ruled", columns: 4, align: "left", mobileColumns: 1, headingSize: 34, items: [
        { title: "Monday", body: "Closed." },
        { title: "Tuesday to Thursday", body: "10 to 6." },
        { title: "Friday", body: "10 to 8." },
        { title: "Saturday", body: "9 to 5." } ] } },
      plainRow("Gifts", "All gifts", "/collections/gifts", { headingSize: 34, productSource: "category", productCategory: "Gifts", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "1:1" }),
      { type: "FAQSection", settings: { layout: "ruled", headingSize: 34, title: "Before you order", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
        { question: "Do you deliver?", answer: "Yes. You see the price before you pay, or choose to pick up in the shop for free." },
        { question: "Can I return something?", answer: "Tell us within 14 days and we will sort it out." },
        { question: "Do you sell gift cards?", answer: "Yes. Ask us in the shop." },
        { question: "I forgot to collect my order.", answer: "No trouble. We keep it for a week and send you a reminder." } ] } },
    ],
    "page:about": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "A few people and a small shop", showTitle: true, showBody: true, imageUrl: "/starters/tilbrook/clear/shelfwide.webp", imageAlt: "A drawing of shelves in the shop" } },
    ],
    "page:contact": [
      { type: "PageContentSection", settings: { design: "story", titleOverride: "Contact", showTitle: true, showBody: true, titleBeside: true } },
      { type: "ContactFormSection", settings: { layout: "card", eyebrow: "", title: "Send us a message", subtitle: "", buttonLabel: "Send message", showPhone: false, showSubject: false, visitTitle: "Find us", visitAddress: "12 Mill Street", visitHours: "Tuesday to Saturday | 10 to 6\nSunday and Monday | Closed" } },
    ],
    "page:shipping-returns": [
      { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/tarlow/kit.jpg", imageAlt: "A drawing of a gift box", bodyRows: "lines", rowHeads: "plain" } },
    ],
  },
  starterPages: ["about", "shipping", "contact"],
  bookings: {
    notice: "Booking is open. Pick a time online",
    pages: {
      heroPage: [
        { type: "CollectionListSection", settings: { design: "names", title: "Book a class, a visit or some time with us.", subtitle: "", align: "left", items: [
          { title: "Classes", linkUrl: "/book", imageUrl: W("wabash/clear/class") }, { title: "Visits", linkUrl: "/book", imageUrl: W("palmerston/clear/room") }, { title: "Lessons", linkUrl: "/book", imageUrl: W("wabash/clear/pair") }, { title: "Gifts", linkUrl: "/book", imageUrl: "/starters/tarlow/kit.jpg" } ] } },
        { type: "ServiceMenuSection", settings: { design: "columns", eyebrow: "", align: "left", showDescription: false, title: "What you can book" } },
        { type: "BookTimeSection", settings: { design: "photos", eyebrow: "", align: "left" } },
        { type: "MulticolumnSection", settings: { cardStyle: "halves", title: "How booking works", subtitle: "", imageUrl: W("wabash/clear/class"), imageAlt: "A drawing of someone teaching", items: [
          { title: "Pick a time", body: "Choose what you want and a time that suits you." }, { title: "Get a reminder", body: "We write to you before the day." }, { title: "Come in", body: "Everything you need is ready when you arrive." } ] } },
        { type: "BookingHoursSection", settings: { design: "plain", eyebrow: "", align: "left" } },
        { type: "FAQSection", settings: { layout: "ruled", headingSize: 34, title: "Before you book", subtitle: "", showSearch: false, contactText: "Ask us something else", contactUrl: "/page/contact", items: [
          { question: "Can I change my time?", answer: "Yes. Use the link in your confirmation, up to a day before." }, { question: "Do I need to bring anything?", answer: "No. Just yourself." }, { question: "Can someone else come instead of me?", answer: "Yes. Tell us their name in the notes." } ] } },
      ],
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "A few people and a warm room", showTitle: true, showBody: true, imageUrl: W("wabash/clear/pair"), imageAlt: "A drawing of two people in aprons" } },
      ],
    },
  },
  extra: { ...POLISHED, cartDrawerDesign: "receipt", pageTitleUppercase: false, blockColor: "#c4291c", linkColorHover: "#221614", hideNewsletter: true, footerCardRadius: 0, showFooterAccentLine: false, footerTextSize: 16, footerGroupHeadingsAccent: false, showCollectionMeta: false, showCardHoverPhoto: true, showCardSwatches: false, showQuickView: false, cardTitleTracking: 0, cardTitleSize: 17, cardTitleWeight: "700", cardPriceSize: 16, cardPriceWeight: "400", navLinkSize: 17, navLinkWeight: "700", navLinkOpacity: 1, pdpTitleSize: 44, pdpPriceSize: 24, pdpDescSize: 18, pdpSwatchSize: 32, pageTitleSizePx: 64, pageTitleSizePxMobile: 40, catalogHeadingSize: 64, catalogHeadingSizeMobile: 40, navShopLink: "menu", wordmarkStyle: "two-part", wordmarkSize: 1.9, wordmarkWeight: "900", announcementBg: "#221614", announcementColor: "#ffffff", buttonRadius: 26,
    pageGridSide: 32, pageGridGap: 24, pageGridSpace: 96, utilityPagesDesign: "soft" },
};
