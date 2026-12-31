import { plainRow } from "./starterMaker/recipeParts";
// Each starter's own pages (26 November 2026, plan "Starters on par", step 2, owner's yes and pick C): About, Contact and
// Shipping & returns written for the starter's made-up brand instead of bracketed prompts, an About photo beside the
// story, a contact form on Contact (and a map for starters with a shop or studio to visit), and the two booking
// starters' own price lists and teams. A real shop gets these pages as drafts marked Sample (presetPagesToAdd), and their
// sections arrive marked Sample like the home page's, so nothing reaches shoppers until the owner publishes the page.
//
// Words are plain and the brand's own; never an email address, a review or a made-up press quote.

/** One of a booking starter's own services, shown in its price list and on Book a time in a preview. */
export type StarterService = { name: string; minutes: number; price: number; description: string; group: string; photo: string; places?: number;
  /** How the price and length show (booking menu plan, part 2): "From $150", "2 hr+". */ priceShown?: "from"; longer?: boolean };
/** One person on a booking starter's team. */
export type StarterTeamMember = { name: string; bio: string; photo?: string };

export type StarterPageSet = {
  /** Page words by Studio › Pages starter id (about, contact, shipping, box): plain HTML, headings and paragraphs only. */
  words: Partial<Record<"about" | "contact" | "shipping" | "box", string>>;
  /** The About page's photo band. */
  about: { eyebrow: string; title: string; body: string; photo: string; alt: string; ctaText: string; ctaUrl: string };
  /** The Contact page's form heading, and where the shop is when it has a place to visit (a map). */
  contact: { title: string; subtitle: string; buttonLabel: string; map?: { title: string; address: string } };
  services?: StarterService[];
  team?: StarterTeamMember[];
  /**
   * The starter's own Text & labels words where the general ones don't fit its brand (starter playbook part 7: Larder's
   * footer sign-up, thank-you page and back-in-stock box). A new shop gets them under its own words (`applyStarter`).
   */
  shopWords?: Record<string, string>;
  /** Page templates this starter lays out its own way (`page:about`…), in place of the shared About and Contact ones. */
  sections?: Record<string, { type: string; settings?: Record<string, any> }[]>;
};

const h2 = (t: string) => `<h2>${t}</h2>`;
const p = (t: string) => `<p>${t}</p>`;
const page = (...parts: string[]) => parts.join("");

/** The few shop words that ship in capitals, typed calmly for the starter maker's websites. */
const CALM_WORDS = { addToBagLabel: "Add to bag", newsletterButton: "Sign up" };

export const STARTER_PAGES: Record<string, StarterPageSet> = {
  "juniper-slow-season": {
    words: {
      about: page(p("Tarlow is a small candle shop. We started by making twelve candles for a friend's wedding, and nine of them worked."), h2("What we sell"), p("The candles we make, and exactly the same wax, wicks and glasses we make them with. If a supplier changes something, we test it before it goes on the shelf."), h2("Classes"), p("Most Saturdays, six people round a kitchen table. You don't need to bring anything except an old shirt.")),
      contact: page(p("Tell us what happened to your candle and send a photo if you can. We've probably done the same thing ourselves."), h2("The shop"), p("Wednesday to Saturday, 11 to 5. Classes run from 10 to 12, before we open.")),
      shipping: page(h2("Delivery"), p("Candles and wax leave within two working days, packed in shredded paper. It's $9, and free over $80."), h2("In hot weather"), p("From June to August we post on Mondays only, so nothing sits in a warm van all weekend."), h2("Broken glass"), p("Send us a photo and we'll post another one the same day. You don't have to send the pieces back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/tarlow/wide.jpg", alt: "A drawing of four candles on a mint background", ctaText: "See the candles", ctaUrl: "/collections/candles" },
    contact: { title: "Ask us, or join a class", subtitle: "", buttonLabel: "Send", map: { title: "Visit the shop", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "New class dates", newsletterText: "One email when they go up, about every six weeks.", footerAbout: "" },
  },
  "juniper-catalogue": {
    words: {
      about: page(p("Brunton is a small stationery shop, and this website. We sell seventeen things. When we add one, we usually take one away."), h2("How we choose"), p("We use each thing at our own desks for a month. The pens that leak and the notebooks that won't lie flat don't come back."), h2("Offices and schools"), p("We send boxes of the same few things to about forty offices and two schools. Ask for a price if you need twenty or more.")),
      contact: page(p("We answer on weekdays, usually before lunch. For an office order, tell us what you need, how many and by when."), h2("In the shop"), p("You can try every pen before you buy it.")),
      shipping: page(h2("Postage"), p("$4 for anything that fits through a letterbox and $11 for everything else. It's free over $60."), h2("When it leaves"), p("The same day if you order before 2 on a weekday. Most people get it two or three days later."), h2("Returns"), p("30 days for anything you haven't written in. We'll send you a label.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/brunton/clear/navy.webp", alt: "A drawing of four notebooks, pencils, paper clips and a rubber", ctaText: "See the whole list", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send", map: { title: "Visit the shop", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, headerLine: "A small stationery shop", footerHours: "Thursday to Saturday 10 to 5", catalogAllCategories: "All", footerAbout: "" },
  },
  "aurel-editorial": {
    words: {
      about: page(p("Tobin is a small shop. We make the bags in the back, and we buy the clothes and the pottery from people within an hour's drive."), h2("Why by colour"), p("People kept coming in and asking for 'something orange'. So we put the orange things together, and then the rest."), h2("How things are made"), p("The bags are cut and stitched by two of us. The knits and tees come from a small knitwear maker, and the mugs and vases from a pottery nearby."), h2("Visit"), p("We're open Tuesday to Saturday, 11 to 6. The shelves change when something sells out.")),
      contact: page(p("We answer within one working day. For a repair, send a photo of the damage and we'll tell you what it costs before you post it."), h2("Come in"), p("Tuesday to Saturday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days, or five to eight to another country. It's free over $120 and $12 below that."), h2("Returns"), p("You have 30 days. Send it back unworn and we'll refund you the day it arrives."), h2("Repairs"), p("We mend our own bags. New stitching is free, and new hardware is $20.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/tobin/clear/mini-bag-2.webp", alt: "A drawing of a small orange bag with a top handle", ctaText: "Shop bags", ctaUrl: "/collections/bags" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "One email a month", newsletterText: "What's new, by colour. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-gallery": {
    words: {
      about: page(p("Osler sells one person's photographs of Iceland. They were taken on five trips between 2019 and 2025, mostly by waiting in a parked car for the rain to stop."), h2("The printing"), p("We print in a small unit behind the shop. It's pigment ink on cotton paper, one print at a time, and we look at each one under daylight before it's packed."), h2("What we leave out"), p("No colours that weren't there and nothing added to the sky. We do take out dust and the odd plastic bag.")),
      contact: page(p("Not sure about a size? Send a photo of the wall with something in it we can measure against, like a door or a chair. We'll send it back with the print drawn on."), h2("See them first"), p("There are about thirty prints on the wall here. Come on a Thursday or Friday, 11 to 5.")),
      shipping: page(h2("Delivery"), p("Prints without a frame go in a tube for $12. Framed prints go flat in a wooden crate for $35, or $60 to another country."), h2("How long it takes"), p("We print and frame within five days. The post takes two to six more."), h2("Returns"), p("You have 30 days, even for framed prints. Send it back in the same crate and we'll refund you when it's here.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/osler/clear/held-2.webp", alt: "A drawing of a person holding up a framed print", ctaText: "See all the prints", ctaUrl: "/collections/all" },
    contact: { title: "Ask about a print", subtitle: "", buttonLabel: "Send", map: { title: "See them on the wall", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "New photographs, twice a year", newsletterText: "", newsletterButton: "Sign up", footerAbout: "" },
  },
  "starter-warehouse": {
    words: {
      about: page(p("Northline makes plain sportswear. We started because we wanted a hoodie without a name across the front, and couldn't find a good one."), h2("One factory"), p("Everything is sewn in one building by eighteen people. The cotton is knitted nearby and the stretch cloth comes from Italy."), h2("What we don't do"), p("No logos on the outside, no sales, and no new colour every month. When a style works we keep making it."), h2("Try it on"), p("There's a small shop at the front of the factory, open Thursday to Saturday, 10 to 5.")),
      contact: page(p("Questions about a size or an order: we answer within one working day. For team orders of ten or more, tell us the sizes and the date you need them."), h2("The factory shop"), p("Thursday to Saturday, 10 to 5.")),
      shipping: page(h2("Delivery"), p("Orders placed before 2 pm on a weekday leave the same day. It's free over $100 and $9 below that."), h2("Returns"), p("There's a prepaid label in the box. You have 60 days, as long as you haven't trained in it."), h2("Exchanges"), p("Email us the size you want and we'll send it before the first one comes back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/northline/clear/legs.webp", alt: "A drawing of five people from the waist down in joggers and shorts", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "Hear when sizes are back", newsletterText: "Two or three emails a month. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-larder": {
    words: {
      about: page(p("Marchmount is a small bakery with one oven and four people. We bake what's been ordered, plus a few more for whoever walks in."), h2("The flour"), p("Most of it comes from one mill, an hour and a half away. It changes a little every harvest, so the bread does too."), h2("What happens to the leftovers"), p("There isn't much. What's left at three goes to the community fridge down the street.")),
      contact: page(p("For a big order or a birthday, write at least three days before. We can't do wedding cakes, but we know someone who can."), h2("Finding us"), p("It's the green door, not the garage.")),
      shipping: page(h2("Collecting"), p("Order by noon and it's ready from 8 the next morning. We're closed on Sunday and Monday, so Saturday's orders are ready on Tuesday."), h2("Delivery"), p("Fridays and Saturdays by bicycle, within 5 km of the bakery, for $6."), h2("Something wrong?"), p("Tell us the same day and we'll bake it again or give you your money back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/marchmount/clear/baker.webp", alt: "A drawing of a baker holding a tray of loaves in front of bread shelves", ctaText: "See everything we bake", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send", map: { title: "Find the bakery", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, footerHours: "Tuesday to Saturday 8 to 3", catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-salon": {
    words: {
      about: page(p("Palmerston is a hair and nail salon with four chairs and one long nail table. Elena opened it in 2019 in what used to be a print shop, painted it pink over a weekend and never changed it back."), h2("How it works"), p("You see one person from start to finish. We book a little extra time for new clients, so nobody is rushed out for the next one."), h2("What we don't do"), p("Perms, extensions and anything that needs a doctor. If we're not the right people for your hair, we'll tell you who is.")),
      contact: page(p("For anything about a booking, the link in your booking email is fastest. For everything else, write to us here and we'll answer the same day we're open."), h2("Opening hours"), p("Monday to Wednesday and Friday, 9 to 5. Thursday, 9 to 8. Saturday, 10 to 4. Closed on Sunday.")),
      shipping: page(h2("Delivery"), p("Products go out within two working days. It's $9 and free over $75, or pick them up from the desk."), h2("Returns"), p("Unopened products can come back within 30 days. If you've opened something and it doesn't suit your hair, bring it in and we'll swap it."), h2("Changing a booking"), p("Change or cancel up to 24 hours before from the link in your booking email.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/palmerston/clear/room.webp", alt: "Two pink velvet armchairs and a lamp against a dark blue wall", ctaText: "Book a time", ctaUrl: "/book" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send", map: { title: "Find the salon", address: "12 Mill Street" } },
    services: [
      { name: "Cut and blow-dry", minutes: 60, price: 95, description: "Wash, cut and blow-dry, any length.", group: "Cuts", photo: "/starters/palmerston/clear/cut.webp" },
      { name: "Curl cut", minutes: 75, price: 115, description: "Cut dry, curl by curl, then washed and set.", group: "Cuts", photo: "/starters/palmerston/clear/curls.webp" },
      { name: "Short cut", minutes: 45, price: 70, description: "Clippers, scissors or both.", group: "Cuts", photo: "/starters/palmerston/clear/trim.webp" },
      { name: "Children's cut", minutes: 30, price: 45, description: "Under 12, with a box of toys.", group: "Cuts", photo: "/starters/palmerston/clear/trim.webp" },
      { name: "Blow-dry", minutes: 45, price: 55, description: "Wash and a smooth or bouncy finish.", group: "Cuts", photo: "/starters/palmerston/clear/mirror.webp" },
      { name: "Full colour", minutes: 120, price: 150, description: "All-over colour, then a blow-dry. Long or thick hair takes more colour.", group: "Colour", photo: "/starters/palmerston/clear/colour.webp", priceShown: "from", longer: true },
      { name: "Roots", minutes: 90, price: 105, description: "Up to 3 cm of regrowth.", group: "Colour", photo: "/starters/palmerston/clear/colour.webp" },
      { name: "Highlights", minutes: 150, price: 190, description: "Half or full head, with a gloss at the end.", group: "Colour", photo: "/starters/palmerston/clear/curls.webp", priceShown: "from", longer: true },
      { name: "Gloss", minutes: 45, price: 70, description: "Brings colour and shine back between visits.", group: "Colour", photo: "/starters/palmerston/clear/colour.webp" },
      { name: "Gel manicure", minutes: 50, price: 55, description: "Shape, cuticles and gel. Lasts about two weeks.", group: "Nails", photo: "/starters/palmerston/clear/nails.webp" },
      { name: "Plain manicure", minutes: 35, price: 38, description: "Shape, cuticles and polish, or no polish.", group: "Nails", photo: "/starters/palmerston/clear/nails-2.webp" },
      { name: "Nail art", minutes: 75, price: 80, description: "Bring a picture. We'll say if it needs longer.", group: "Nails", photo: "/starters/palmerston/clear/swatches.webp", priceShown: "from" },
      { name: "Gel removal", minutes: 20, price: 15, description: "Free if you're having a new set.", group: "Nails", photo: "/starters/palmerston/clear/nails-2.webp" },
    ],
    team: [
      { name: "Elena", bio: "Cuts and curls. She opened the salon and still does the Saturdays.", photo: "/starters/palmerston/clear/team-elena.webp" },
      { name: "Ruth", bio: "Colour, from one grey hair to a full bleach.", photo: "/starters/palmerston/clear/team-ruth.webp" },
      { name: "Joy", bio: "Nails, Tuesday to Saturday. Ask to see her sketchbook.", photo: "/starters/palmerston/clear/team-joy.webp" },
    ],
    shopWords: { ...CALM_WORDS, footerHours: "Monday to Wednesday 9 to 5\nThursday 9 to 8\nFriday 9 to 5\nSaturday 10 to 4", catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-workshop": {
    words: {
      about: page(p("Wabash Pottery is six wheels, two kilns and a long table in an old school building. Peter started it in 2011 when his basement ran out of room."), h2("Who comes"), p("Mostly people who have never touched clay. About a third come back, and a few now sell pots on our shelf."), h2("What we use"), p("Stoneware and terracotta from a local supplier, and glazes we mix ourselves. Everything is safe to eat from and goes in the dishwasher.")),
      contact: page(p("Write to us about a class, a gift or a group. We answer in the evening, once the wheels are clean."), h2("Groups"), p("You can have the whole studio on a Sunday for six to eight people. It's $480 with a teacher, clay and firing."), h2("Open hours"), p("Weekdays, 9 to 5, and until 8 on Thursday. Saturday, 10 to 4. The shelf is open whenever a class is on.")),
      shipping: page(h2("Delivery"), p("We wrap pots in paper and send them within three working days. It's $14 and free over $120, or collect from the studio."), h2("If it arrives broken"), p("Send a photo within a week. We'll replace it, or refund you if it was the only one."), h2("Returns"), p("Unused pots can come back within 14 days."), h2("Moving a class"), p("Change or cancel up to 48 hours before from the link in your booking email. After that, you can send a friend instead.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/wabash/clear/teacher.webp", alt: "A drawing of Peter in an apron", ctaText: "See the classes", ctaUrl: "/book" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send", map: { title: "Find the studio", address: "12 Mill Street" } },
    services: [
      { name: "First time on the wheel", minutes: 120, price: 65, description: "Centre, open and pull. You'll make two or three pots and keep the best ones.", group: "Classes", photo: "/starters/wabash/clear/wheel.webp", places: 8 },
      { name: "Friday hand-building", minutes: 150, price: 65, description: "Bowls and planters without a wheel. Bring something to drink if you like.", group: "Classes", photo: "/starters/wabash/clear/handles.webp", places: 8 },
      { name: "Glazing", minutes: 90, price: 35, description: "Come back and colour what you made. We fire it that week.", group: "Classes", photo: "/starters/wabash/clear/glazing.webp", places: 8 },
      { name: "One wheel, two people", minutes: 90, price: 140, description: "A lesson for two with one teacher. The price is for both of you.", group: "Private lessons", photo: "/starters/wabash/clear/pair.webp" },
    ],
    team: [
      { name: "Peter", bio: "Started the studio. Teaches the wheel on Wednesdays and Saturdays.", photo: "/starters/wabash/clear/teacher-2.webp" },
      { name: "Nora", bio: "Hand-building on Fridays. She makes most of the bowls on our shelf.", photo: "/starters/wabash/clear/teacher-3.webp" },
      { name: "Dan", bio: "Glazing and private lessons. He also runs the kilns.", photo: "/starters/wabash/clear/teacher-4.webp" },
    ],
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-expedition": {
    words: {
      about: page(p("Pellerin started in 2016 because our own tent leaked and nobody would mend it. We mended it, then we mended other people's, and now we make them too."), h2("Where it's made"), p("Tents and packs are sewn here by nine people. Sleeping bags come from a factory we visit twice a year. Boots are the one thing we buy in."), h2("How we test"), p("Someone here sleeps in every tent for ten nights, at least two of them wet. If the seams drip we start again.")),
      contact: page(p("Ask about a size, a repair or what to bring. We answer within one working day, and faster if you're leaving on Friday."), h2("The shop"), p("Monday to Saturday, 10 to 6. There's a yard at the back where we'll pitch any tent for you.")),
      shipping: page(h2("Delivery"), p("Two to five working days. Tents ship free, and everything else is $11 or free over $150."), h2("Returns"), p("You have 60 days. Used is fine if it's clean and dry."), h2("Repairs"), p("Send a photo first and we'll give you a price. Most tents cost between $25 and $70, plus the postage.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/pellerin/morning.jpg", alt: "A yellow tent among trees in the morning", ctaText: "Shop all gear", ctaUrl: "/collections/all" },
    contact: { title: "Ask us something", subtitle: "", buttonLabel: "Send", map: { title: "Visit the shop", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "Get told when repairs open", newsletterText: "We take 40 tents a month. The list fills in about a week.", newsletterButton: "Sign up", footerAbout: "" },
  },
  "starter-ritual": {
    words: {
      about: page(p("Carlaw is a small make-up shop. Three of us choose the shades, a lab nearby makes them, and we pack every order in the back room."), h2("Short range, on purpose"), p("We sell fifteen things. When a shade stops selling we stop making it, and we say so on the product page a month before."), h2("What's in it"), p("Every product page lists the ingredients in full. Nothing is tested on animals, and nothing for the face has added fragrance."), h2("Visit"), p("The shop is open Wednesday to Sunday, 11 to 6. You can try everything, and we'll match your foundation by the window.")),
      contact: page(p("For a shade match, send a photo taken by a window with no make-up on. We answer within one working day."), h2("Visit"), p("Wednesday to Sunday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days, or five to eight to another country. It's free over $50 and $8 below that."), h2("Returns"), p("You have 30 days, and you can return something you've opened once. Email us and we'll send a label."), h2("Broken in the post"), p("Powders sometimes crack. Send a photo within a week and we'll post another the same day.")),
    },
    about: { eyebrow: "", title: "Shop by what it's for", body: "", photo: "/starters/carlaw/clear/shades.webp", alt: "Nine drawn foundation shades, from very fair to deep, on a pink tile", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, footerMovingLine: "Fifteen things and no filler", catalogAllCategories: "All", newsletterHeading: "New shades first", newsletterText: "About once a month. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-homeware": {
    words: {
      about: page(p("Tilbrook started with a cup. We couldn't find a plain one that felt good to hold, so we asked a potter to make us forty and sold the ones we didn't keep."), p("The shop is still small. We work with four makers, order in short runs, and live with each piece for a few months before we put it on sale."), p("If it chips, sticks or annoys us, you never see it.")),
      contact: page(p("Ask about an order or a product. We answer within one working day.")),
      shipping: page(p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), p("Delivery is worked out at checkout from your address and the weight of the parcel."), p("You have 30 days to send something back unused. We refund you the day it arrives."), p("If something breaks on the way, keep the pieces, send us a photo and we post another one.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/tilbrook/clear/shelfwide.webp", alt: "A drawing of cups, bowls and a teapot on three shelves", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask about an order or a product. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "story", titleOverride: "We sell twelve things and use all of them", showTitle: true, showBody: false } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 440, paddingTop: 0, items: [{ title: "", imageUrl: "/starters/tilbrook/clear/shelfwide.webp", alt: "A drawing of cups, bowls and a teapot on three shelves" }] } },
        { type: "PageContentSection", settings: { design: "story", showTitle: false, showBody: true, imageUrl: "/starters/tilbrook/clear/armchair.webp", imageAlt: "A drawing of a leather armchair beside a stool with a cup" } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 980, photoHeightPhone: 520, items: [{ title: "", imageUrl: "/starters/tilbrook/clear/room.webp", imageUrl__focalX: 50, imageUrl__focalY: 100, alt: "A drawing of a wooden table with a vase and a clay cup" }, { title: "", imageUrl: "/starters/tilbrook/clear/light.webp", imageUrl__focalX: 50, imageUrl__focalY: 80, alt: "A drawing of a vase of red leaves by an arched window" }] } },
        plainRow("From the shop", "Shop all", "/collections/all", { headingSize: 40, mobileHeadingSize: 30, productSource: "manual", productSort: "picked", manualSlugs: "dipped-mug, walnut-bowl, pleated-vase, speckled-tumbler", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", title: "Contact", subtitle: "Ask about an order or a product. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@tilbrook.example", imageUrl: "/starters/tilbrook/clear/chair.webp", imageAlt: "A drawing of a wooden chair" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, linkText: "Ask us something else", linkUrl: "/page/contact", imageUrl: "/starters/tilbrook/clear/cup-books.webp", imageAlt: "A drawing of a clay tumbler on a pile of books" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", newsletterHeading: "New things, a few times a year", newsletterText: "", notFoundTitle: "This page isn't here", cartCheckoutButton: "Check out", cartTitle: "Bag", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", specDimensions: "Size", specMaterial: "Made of", relatedHeading: "Goes with", productDescriptionLabel: "", specDelivery: "Delivery", specDeliveryText: "Leaves within two working days.", specDeliveryLink: "Delivery and returns", newsletterPlaceholder: "Your email", footerCopyright: "© {year} {name}", coSummary: "Your order", trackTitle: "Track your order", coSlipFooter: "" },
  },
  "starter-spectrum": {
    words: {
      about: page(p("Hollin started with one orange bag and nowhere to put it. Every shelf we tried sorted things by what they were. We wanted to sort them by how they looked."), p("So we have four colours, and a few things in each. When we find a fifth thing we love, something else has to go."), p("It keeps the shop small. It also makes it very easy to find.")),
      contact: page(p("Ask about a size, an order or a colour. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Returns"), p("Send anything back within 30 days, unused. You get your money back the day the parcel reaches us."), h2("Wrong colour"), p("It happens. Tell us which one you meant and we hold it for you while yours is in the post.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/hollin/lost.webp", alt: "Someone in an orange dress, waving", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask about a size, an order or a colour. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Four colours, sixteen things", showTitle: true, showBody: true, imageUrl: "/starters/hollin/lost.webp", imageUrl__focalX: 50, imageUrl__focalY: 0, imageAlt: "Someone in an orange dress, waving" } },
        { type: "ProductShowcaseGridSection", settings: { gridStyle: "band", title: "Hello", bandWordAt: "top-left", note: "", linkText: "See everything", linkUrl: "/collections/all", productSource: "manual", productSort: "picked", manualSlugs: "mug, bottle-vase, striped-cushion", productLimit: 3, overlayOpacity: 0 } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", title: "Contact", subtitle: "Ask about a size, an order or a colour. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@hollin.example", imageUrl: "/starters/hollin/romper2.webp", imageAlt: "Someone laughing in a pink romper" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/hollin/ruched2.webp", imageAlt: "A gathered yellow bag, close up" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Shop all", footerLinkShop: "Shop all", footerCopyright: "© {year} {name}", newsletterHeading: "One email a month", newsletterText: "", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", notFoundTitle: "Lost", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "Go to the shop", cartTitle: "Bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Looks good with", productDescriptionLabel: "", tabSizeGuide: "Size help", coSummary: "Your order" },
  },
  "starter-roster": {
    words: {
      about: page(p("Calloway is two ovens, four people and a list on the wall. The list came first. We wrote down what we'd like to eat, then worked out how to make it."), p("Most things have stayed on it since. When something new goes up, we all have to want it twice in one week."), p("We start at two in the morning. By the time you read this, the first loaves are out.")),
      contact: page(p("Big orders, allergies, a cake for Saturday: write to us, and tell us which day you need it.")),
      shipping: page(h2("Delivery"), p("Bread leaves the morning it's baked. Order before noon and it goes the next day."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Pick-up"), p("Choose pick-up at checkout and it's bagged with your name on it from nine."), h2("Something wrong"), p("Send a photo the same day. We bake it again or give you your money back, whichever you like.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/calloway/baker.webp", alt: "A baker carrying three loaves on a board", ctaText: "", ctaUrl: "" },
    contact: { title: "Say hello", subtitle: "Big orders, allergies, a cake for Saturday: tell us which day you need it.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Two ovens and a list", showTitle: true, showBody: true, imageUrl: "/starters/calloway/oat2.webp", imageAlt: "An oat loaf, close up" } },
        { type: "ProductShowcaseGridSection", settings: { gridStyle: "rows", title: "Start here", note: "", showBar: false, linkText: "The whole list", linkUrl: "/collections/all", productSource: "manual", productSort: "picked", manualSlugs: "country-sourdough, croissants, burnt-cheesecake", productLimit: 3, overlayOpacity: 0 } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", title: "Say hello", subtitle: "Big orders, allergies, a cake for Saturday: tell us which day you need it.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@calloway.example", imageUrl: "/starters/calloway/knots2.webp", imageAlt: "A cinnamon knot, close up" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/calloway/flour2.webp", imageAlt: "A bag of flour and a scoop" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "Everything", footerAbout: "", navShopLabel: "The list", footerLinkShop: "The list", footerCopyright: "© {year} {name}", footerHours: "Tuesday to Friday 8 to 4\nSaturday 8 to 2", notFoundTitle: "Not on the list", notFoundBody: "This page has sold out, or it never existed.", notFoundShop: "See the list", cartTitle: "Your bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Good with it", productDescriptionLabel: "", coSummary: "Your order" },
  },
  "starter-tableau": {
    words: {
      about: page(p("Ashdown started in a flat with one good chair and nowhere to put it. We drew the room on paper, moved the chair around, and found out what else it needed."), p("We still work that way. Nothing goes on sale until it has stood in a room with the other things and looked at home."), p("There are fifteen pieces now. They all know each other.")),
      contact: page(p("Send us a photo of the room. We'll tell you what fits, even when the answer is nothing.")),
      shipping: page(h2("Delivery"), p("Two people carry it into the room you want. You pick the day by email after you order."), h2("Cost"), p("Worked out at checkout from your address and the size of the piece."), h2("Returns"), p("Live with it for 30 days. If it isn't right we collect it and give you your money back."), h2("The packaging"), p("We take it away with us.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/ashdown/reading.webp", alt: "A drawing of a red wing chair, a lamp and a plant in a green room", ctaText: "", ctaUrl: "" },
    contact: { title: "Tell us about the room", subtitle: "Send a photo if you have one. We'll tell you what fits, even when the answer is nothing.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "ShoppablePhotoSection", settings: { layout: "scene", title: "One good chair", body: "", imageUrl: "/starters/ashdown/reading.webp", imageUrl__focalX: 52, imageAlt: "A drawing of a red wing chair, a lamp and a plant in a green room", items: [{ id: "a1", productSlug: "wing-chair", x: 49, y: 68 }, { id: "a2", productSlug: "floor-lamp", x: 69, y: 58 }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "Then the rest of the room", showTitle: true, showBody: true } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", title: "Tell us about the room", subtitle: "Send a photo if you have one. We'll tell you what fits, even when the answer is nothing.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@ashdown.example", imageUrl: "/starters/ashdown/empty.webp", imageUrl__focalX: 60, imageUrl__focalY: 50, imageAlt: "A drawing of an empty blue room with a lamp and a rug" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/ashdown/wing2.webp", imageAlt: "A drawing of a red wing chair, close up" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "Everything", footerAbout: "", navShopLabel: "Everything", footerLinkShop: "Everything", footerCopyright: "© {year} {name}", footerMovingLine: "Sit down, stay a while", notFoundTitle: "Nobody home", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "See everything", cartTitle: "Your bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Next to the others", productDescriptionLabel: "", coSummary: "Your order", coSlipFooter: "", cartUpsellHeading: "Goes with it" },
  },
  "starter-duo": {
    words: {
      about: page(p("Merrin is a long room with a kiln at one end and a kettle at the other. Joan started it to have somewhere to make pots. People kept asking if they could try."), p("So half the week we make things to sell, and half the week we show people how. The pots on the shelf and the ones you make come out of the same kiln."), p("Nobody has ever gone home without a pot. Some have gone home with a flat one.")),
      contact: page(p("Ask about an evening, an order or a pot that arrived in two. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Pots leave within three working days, wrapped twice. We email you a tracking link."), h2("Cost"), p("Worked out at checkout from your address and the weight of the box."), h2("Broken in the post"), p("Send us a photo and we send another. You don't need to post the pieces back."), h2("Returns"), p("Send anything back within 30 days and you get your money back."), h2("Classes"), p("Move your place or get a refund up to two days before.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/merrin/shelf.webp", alt: "A drawing of three shelves of mugs, bowls and jugs", ctaText: "", ctaUrl: "" },
    contact: { title: "Ask us anything", subtitle: "An evening, an order, or a pot that arrived in two. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoSide: "left", titleOverride: "A kiln at one end, a kettle at the other", showTitle: true, showBody: true, imageUrl: "/starters/merrin/shelf.webp", imageAlt: "A drawing of three shelves of mugs, bowls and jugs" } },
        { type: "MulticolumnSection", settings: { cardStyle: "halves", leadSide: "right", title: "When the door is open", subtitle: "", imageUrl: "/starters/merrin/teacher.webp", imageAlt: "A drawing of a potter in a clay-coloured apron", items: [
          { title: "Monday", body: "Glaze night, and that's all" }, { title: "Tuesday to Friday", body: "10:00 to 17:00, then the evening class" }, { title: "Saturday", body: "10:00 to 14:00, and there's cake" }, { title: "Sunday", body: "Closed. The kiln is too hot." } ] } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", photoSide: "left", fieldLook: "boxes", title: "Ask us anything", subtitle: "An evening, an order, or a pot that arrived in two. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@merrin.example", imageUrl: "/starters/merrin/three.webp", imageAlt: "A drawing of a laughing potter in a red shirt and brown apron" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", photoSide: "left", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/merrin/nest.webp", imageAlt: "A drawing of four stacked bowls with blue rims" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Everything", footerLinkShop: "Everything", footerCopyright: "© {year} {name}", footerInviteHeading: "Come and see it being made", notFoundTitle: "This one didn't survive the kiln", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "See everything", cartTitle: "Your bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Goes with it", productDescriptionLabel: "", coSummary: "Your order", coSlipFooter: "", cartUpsellHeading: "Goes with it" },
  },
  "starter-mural": {
    words: {
      about: page(p("Ordway is five people in one room, making clothes that go together. We started because our own wardrobes didn't."), p("Every new piece has to work with everything already on the rail. If it needs something new to go with it, we don't make it."), p("That's why there are fourteen things here and not four hundred.")),
      contact: page(p("Ask about a size, an order or a repair. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Returns"), p("Send anything back within 30 days, unworn. You get your money back the day the parcel reaches us."), h2("Wrong size"), p("Tell us which one you need and we hold it for you while yours is in the post.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/ordway/crew.webp", alt: "Four people side by side in the same few clothes, on yellow", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask about a size, an order or a repair. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 720, photoHeightPhone: 320, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: "/starters/ordway/crew.webp", imageUrl__focalX: 50, imageUrl__focalY: 50, alt: "Four people side by side in the same few clothes, on yellow" }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "Five people, fourteen things", showTitle: true, showBody: true } },
        { type: "ProductShowcaseGridSection", settings: { gridStyle: "wall", title: "Start with these", note: "", linkText: "See everything", linkUrl: "/collections/all", wordsAfter: 0, firstLarge: false, showBar: false, showPick: false, productSource: "all", productLimit: 3, columnsDesktop: 4, columnsMobile: 2, overlayOpacity: 0, paddingTop: 0, paddingBottom: 0, mobilePaddingTop: 0, mobilePaddingBottom: 0 } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", fieldColor: "#ffffff", title: "Contact", subtitle: "Ask about a size, an order or a repair. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@ordway.example", imageUrl: "/starters/ordway/zip2.webp", imageAlt: "Someone in a red zip jacket, hands in pockets" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/ordway/duffel.webp", imageAlt: "A green duffel bag" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Clothing", footerLinkShop: "Everything", footerCopyright: "© {year} {name}", notFoundTitle: "Nothing here", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "Go to the shop", cartTitle: "Bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Wear it with", productDescriptionLabel: "", tabSizeGuide: "Size help" },
  },
  "starter-photobooks": {
    words: {
      about: page(p("Halfpenny Books began with a second-hand press that nobody else would move. It came with its manual, a tin of orange ink and three missing bolts."), p("We make books of photographs that would be lost on a phone. Each starts as a box of prints on the table, and stays there until the order feels right."), p("We print small runs, usually 600. When a book sells out we ask the photographer whether to print it again.")),
      contact: page(p("Write to us about an order, a shop that would like to stock our books, or a box of photographs you think could be one.")),
      shipping: page(h2("Packing"), p("Every book is wrapped in paper and posted in a stiff card box, so the corners arrive as they left."), h2("When it leaves"), p("Within two working days. We email you a tracking link."), h2("Cost"), p("Worked out at checkout from your address and the weight of the books."), h2("Damaged in the post"), p("Send us a photo within 14 days and we post another copy."), h2("Changed your mind"), p("Return it unread within 30 days and we refund the book."), h2("Shops"), p("We sell to bookshops at trade price. Write to us and ask for the list.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/halfpenny/printer.webp", alt: "The printer standing beside a black press", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Write to us about an order, a shop that would like to stock our books, or a box of photographs you think could be one.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoInside: true, photoSide: "left", titleOverride: "One printer, one press, a few books a year", showTitle: true, showBody: true, imageUrl: "/starters/halfpenny/printer.webp", imageUrl__focalX: 50, imageUrl__focalY: 80, imageAlt: "The printer standing beside a black press" } },
        { type: "ImageCollageSection", settings: { layout: "joined", photosInside: true, wordsAt: "under", title: "", gap: 0, photoHeight: 704, photoHeightPhone: 268, items: [{ title: "", caption: "The paper wall. Every cover colour starts here.", imageUrl: "/starters/halfpenny/paper.webp", alt: "Shelves of orange, pink and red paper" }] } },
        { type: "MulticolumnSection", settings: { cardStyle: "plain", photoShape: "3:4", quietBody: true, phoneColumns: "1", headingSize: 28, mobileHeadingSize: 24, title: "How we make a book", subtitle: "", columns: 3, align: "left", items: [
          { title: "", body: "The first sheet is checked against the photographer's own print.", imageUrl: "/starters/halfpenny/bench.webp", imageAlt: "Laying a sheet on the press by hand" },
          { title: "", body: "Each sheet goes through once for every colour.", imageUrl: "/starters/halfpenny/drum.webp", imageAlt: "Orange ink on the drum of the press" },
          { title: "", body: "Then it is folded, sewn, glued and pressed overnight.", imageUrl: "/starters/halfpenny/cards.webp", imageAlt: "Two finished books, standing" } ] } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", photoInside: true, photoSide: "left", title: "Contact", subtitle: "Write to us about an order, a shop that would like to stock our books, or a box of photographs you think could be one.", buttonLabel: "Send message", nameLabel: "Name", showPhone: false, showSubject: false, note: "hello@halfpenny.example", imageUrl: "/starters/halfpenny/press.webp", imageAlt: "The printer behind two finished books" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "story", titleBeside: true, bodyRows: "side", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true } },
        { type: "ImageCollageSection", settings: { layout: "joined", photosInside: true, title: "", gap: 0, photoHeight: 704, photoHeightPhone: 268, items: [{ title: "", imageUrl: "/starters/halfpenny/reading.webp", alt: "Someone turning the pages of a photo book" }] } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Books", cartPagePicksHeading: "On the same shelf", footerLinkShop: "All books", newsletterHeading: "A letter when a new book is out", newsletterText: "", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", footerCopyright: "© {year} {name}", notFoundTitle: "This page is missing", notFoundBody: "The link may be old, or the page may have moved.", notFoundShop: "See all books", cartCheckoutButton: "Check out", cartTitle: "Bag", cartSubtotalLabel: "Books", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "On the same shelf", productDescriptionLabel: "", specDimensions: "Size", specDelivery: "Delivery", specDeliveryText: "Leaves in two working days.", specDeliveryLink: "More", coSummary: "Your order", trackTitle: "Track your order", coSlipFooter: "" },
  },
  "starter-riso": {
    words: {
      about: page(p("Second Drum is two people, one printing machine and a lot of tins. The machine was made to print school newsletters. We bought it from a school."), p("It prints one ink at a time, so a picture in three colours goes through three times. We take a photo, turn it into dots, and split it into its inks. Then we find out if we were right."), p("Everything here was printed by us, in this room. We print a small run, and when it's gone we usually start on something else.")),
      contact: page(p("Ask us about an order, a shop that would like to sell our prints, or something you'd like printed.")),
      shipping: page(h2("How it's packed"), p("A4 prints, zines and cards go flat between two stiff boards. A3 prints and posters go in a tube."), h2("When it leaves"), p("Within two working days. We email you a tracking link."), h2("Cost"), p("Worked out at checkout from your address. Prints that go in the same tube share the postage."), h2("If it arrives bent"), p("Send us a photo within 14 days and we post another one. Keep the bent one."), h2("Changed your mind"), p("Send it back unframed within 30 days and we refund it."), h2("Will the ink rub off?"), p("A little, if you try. It's the kind of ink newspapers use, so handle it by the edges and frame it behind glass.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/second-drum/drawn/printer.webp", alt: "The printer at the press, in a striped jumper and a blue apron", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask us about an order, a shop that would like to sell our prints, or something you'd like printed.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoInside: true, photoSide: "left", titleOverride: "Two people and a loud machine", showTitle: true, showBody: true, imageUrl: "/starters/second-drum/drawn/printer.webp", imageUrl__focalX: 50, imageUrl__focalY: 20, imageAlt: "The printer at the press, in a striped jumper and a blue apron" } },
        { type: "MulticolumnSection", settings: { cardStyle: "plain", photoShape: "4:5", textTransform: "uppercase", phoneColumns: "1", headingSize: 56, mobileHeadingSize: 36, title: "How we print", subtitle: "", columns: 3, align: "left", items: [
          { title: "Dots", body: "A photo becomes thousands of dots. Big ones make the dark parts, small ones the light.", imageUrl: "/starters/second-drum/drawn/dog2.webp", imageAlt: "A dog's eye close up, made of blue dots" },
          { title: "Ink", body: "Each colour is its own tin and its own trip through the machine. We have nine.", imageUrl: "/starters/second-drum/drawn/shelves.webp", imageAlt: "Tins of ink and a row of red rollers on a studio wall" },
          { title: "Overlap", body: "Where two inks cross you get a third for free. Pink and blue make this purple.", imageUrl: "/starters/second-drum/drawn/okay2.webp", imageAlt: "Pink and blue dots crossing to make purple" } ] } },
        plainRow("Printed this month", "Shop all", "/collections/all", { gridStyle: "", textTransform: "uppercase", headingSize: 56, mobileHeadingSize: 36, productSource: "manual", productSort: "picked", manualSlugs: "good-dog, heron, birds-mostly, a-ok", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", photoInside: true, photoSide: "left", title: "Contact", subtitle: "Ask us about an order, a shop that would like to sell our prints, or something you'd like printed.", buttonLabel: "Send message", nameLabel: "Name", showPhone: false, showSubject: false, note: "hello@seconddrum.example", imageUrl: "/starters/second-drum/drawn/portrait.webp", imageUrl__focalX: 50, imageUrl__focalY: 20, imageAlt: "The printer in a striped jumper and a blue apron, facing the camera" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "story", titleBeside: true, bodyRows: "side", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", footerLinkShop: "Everything", navShopLabel: "Shop", newsletterHeading: "Hear when the ink is dry", newsletterText: "One email a month, with the new sheets in it.", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", notFoundTitle: "Nothing printed here", notFoundBody: "The link may be old, or the page may have moved.", notFoundShop: "See everything", cartCheckoutButton: "Check out", cartTitle: "Bag", cartPagePicksHeading: "Room for one more", relatedHeading: "Hang it next to", specDimensions: "Size", trackTitle: "Track your order" },
  },
  "starter-denim": {
    words: {
      about: page(p("Garrick began with one pair of jeans that wouldn't stay mended. We unpicked them, saw where they had been skimped, and made a better pair."), p("We still work that way. Each batch is about sixty pairs. We cut on Monday, sew through the week, and post them the week after."), p("What's left on the floor goes into the jackets.")),
      contact: page(p("Ask about sizes, repairs or an order. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Wrong size"), p("Send them back within 30 days, unworn, and we post the next size up or down."), h2("Refunds"), p("You get your money back the day the parcel reaches us."), h2("Repairs"), p("Free for as long as you own them. You pay the postage to us and we pay it back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/garrick/sewwide.webp", alt: "Sewing dark blue cloth at a white machine", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask about sizes, repairs or an order. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "Four people, five machines and a lot of denim", showTitle: true, showBody: false } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 420, paddingTop: 0, items: [{ title: "", imageUrl: "/starters/garrick/sewwide.webp", imageUrl__focalX: 84, imageUrl__focalY: 40, alt: "Sewing dark blue cloth at a white machine" }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", showTitle: false, showBody: true, imageUrl: "/starters/garrick/quilt2.webp", imageAlt: "A jacket quilted from triangles of leftover denim" } },
        { type: "MulticolumnSection", settings: { cardStyle: "plain", photoShape: "3:4", quietBody: true, title: "", subtitle: "", columns: 3, align: "left", items: [
          { title: "Cut", body: "By hand, a few layers at a time.", imageUrl: "/starters/garrick/scissors.webp", imageAlt: "Gold-handled scissors" },
          { title: "Sewn", body: "One person makes the whole pair.", imageUrl: "/starters/garrick/sewclose.webp", imageAlt: "Cloth passing under the needle" },
          { title: "Washed", body: "Once, twice, or not at all.", imageUrl: "/starters/garrick/stackwide.webp", imageAlt: "Finished jeans in a stack" } ] } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 420, items: [{ title: "", imageUrl: "/starters/garrick/trio.webp", imageUrl__focalX: 50, imageUrl__focalY: 78, alt: "Three people in denim jackets, jeans and a skirt" }] } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", fieldColor: "#ffffff", title: "Contact", subtitle: "Ask about sizes, repairs or an order. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@garrick.example", imageUrl: "/starters/garrick/line.webp", imageUrl__focalX: 50, imageUrl__focalY: 20, imageAlt: "Reaching up to a washing line hung with denim" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/garrick/stackwide.webp", imageUrl__focalX: 70, imageUrl__focalY: 100, imageAlt: "Folded jeans in a stack" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Everything", cartPagePicksHeading: "Wear them with", footerLinkShop: "Everything", newsletterHeading: "Hear when a new batch is ready", newsletterText: "", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", footerCopyright: "© {year} {name}", notFoundTitle: "We can't find that page", notFoundBody: "It may have moved, or the link may be wrong.", notFoundShop: "Go to the shop", cartCheckoutButton: "Check out", cartTitle: "Bag", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Wear them with", productDescriptionLabel: "", tabSizeGuide: "Size help", specDelivery: "Delivery", specDeliveryText: "Leaves within two working days.", specDeliveryLink: "Delivery and returns", coSummary: "Your order", trackTitle: "Track your order", coSlipFooter: "" },
  },
  "starter-residence": {
    words: {
      about: page(p("Lisgar makes sofas and chairs in our own workshop, and buys tables, shelves and lamps from people we know. There are eleven of us."), h2("How a sofa is made"), p("The frame is beech, glued and screwed. One person covers it from start to finish and signs the underside, so you can see who to thank."), h2("Repairs"), p("We fix our own sofas for as long as you own them. New cushions cost $90 each, and new covers are about a third of the price of the sofa.")),
      contact: page(p("Send a photo of the room and the width of your front door. We'll tell you what fits, even when the answer is nothing."), h2("Fabric samples"), p("Tell us the name of the sofa and we'll post you every colour it comes in. They're free and you can keep them."), h2("The showroom"), p("Tuesday to Saturday, 10 to 6. Please sit on everything.")),
      shipping: page(h2("Delivery"), p("Two people carry it into the room you want, for $90. Lamps, cushions and small tables come by post for $15."), h2("How long it takes"), p("Six to eight weeks for a sofa. About a week for anything else."), h2("Returns"), p("30 days for everything, even a sofa we made for you. We collect it for $90 and refund the rest.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/lisgar/clear/strip.webp", alt: "A drawing of a grey corner sofa in a living room", ctaText: "See all the furniture", ctaUrl: "/collections/all" },
    contact: { title: "Tell us about the room", subtitle: "", buttonLabel: "Send", map: { title: "Visit the showroom", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-wardrobe": {
    words: {
      about: page(h2("Who we are"), p("Dovercourt is five people in a second-floor studio above a hardware shop. We started in 2017 with one blazer and still make it."), h2("Where the clothes are made"), p("Tailoring is sewn in our studio. The seamless pieces are knitted by a family mill, and the cotton knits in Porto."), h2("Repairs"), p("Bring or post anything back to us with a hole or a lost button. We'll fix it for the cost of the postage.")),
      contact: page(h2("Questions about an order"), p("Have your order number ready, it's in your confirmation email. We answer on weekdays, usually the same day."), h2("Visit the studio"), p("You can try everything on. We're open Thursday to Saturday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days, free over $150, $12 below. To another country: five to eight working days, $18."), h2("Returns"), p("30 days from the day it arrives, unworn, with the tag on. Print the label from your order email and drop it at any post office."), h2("Refunds"), p("We refund the card you paid with within three days of getting the parcel back.")),
    },
    about: { eyebrow: "", title: "Try it on", body: "The studio is open Thursday to Saturday, 11 to 6.", photo: "/starters/dovercourt/clear/suits-front.webp", alt: "A drawing of a person in a mint green suit on a green tile", ctaText: "Contact and address", ctaUrl: "/page/contact" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "Clothing made in small runs.", newsletterHeading: "Hear about new clothes first", newsletterText: "About twice a month. Unsubscribe whenever you like." },
  },
  "starter-toolroom": {
    words: {
      about: page(p("Haddon is a small garden shop run by two people who met on an allotment waiting list. We sell what we use and we stop selling it when it breaks."), h2("How we choose"), p("Everything gets one summer in our own beds first. About a third of it doesn't make it to the shop."), h2("Where the plants come from"), p("Two growers, both less than an hour away. We collect on Friday morning, so Saturday is the day to visit.")),
      contact: page(p("Send a photo of the plant if something's wrong with it. We answer most questions the same day, except Saturdays, when we're in the shop."), h2("In January"), p("The shop is closed, but we still answer messages.")),
      shipping: page(h2("Delivery"), p("Tools, pots and hats take two to four working days. It's free over $75 and $10 below that."), h2("Returns"), p("You have 45 days for anything that isn't alive. Soil on it is fine."), h2("Sharpening"), p("Bring any secateurs in on a Saturday and we'll sharpen them for $8 while you wait.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/haddon/clear/repot.webp", alt: "A drawing of two hands repotting a plant", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Ask us something", subtitle: "", buttonLabel: "Send", map: { title: "Visit the shop", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, footerHours: "Wednesday to Friday 10 to 5\nSaturday 9 to 4", catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-commission": {
    words: {
      about: page(p("Rushton is three people in one workshop. We make furniture from old timber when we can find it and new oak when we can't."), h2("How we build"), p("Joints first, glue second, and screws only where something has to come apart again. Everything gets three coats of oil."), h2("What we turn down"), p("Kitchens, stairs and anything painted white. There are people nearby who do those better, and we'll give you their numbers.")),
      contact: page(p("Send a photo of the room and rough sizes. We answer within two working days, usually with a question."), h2("When you visit"), p("Phone first on a weekday. Bring your measurements and old shoes.")),
      shipping: page(h2("Delivery"), p("We bring it in our own van within 200 km of the workshop for $80. Farther away we use a furniture carrier and tell you the price before you pay."), h2("How long it takes"), p("Pieces in stock arrive within two weeks. Made to order takes six to ten, and the product page says which."), h2("Returns"), p("Stock pieces can come back within 14 days. Something made to your size can't, but we'll fix it if it isn't right.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/rushton/clear/maker.webp", alt: "A drawing of a furniture maker holding a thick board", ctaText: "Ask for a quote", ctaUrl: "/page/contact" },
    contact: { title: "Ask for a quote", subtitle: "", buttonLabel: "Send", map: { title: "Visit the workshop", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, footerInviteHeading: "Come and see the wood on Saturdays", catalogAllCategories: "All", footerAbout: "" },
  },
};

/** Every starter's own words, by starter id: `applyStarter` drops another starter's word that nobody changed. */
export function starterShopWords(): Record<string, Record<string, string>> {
  return Object.fromEntries(Object.entries(STARTER_PAGES).filter(([, set]) => set.shopWords).map(([id, set]) => [id, set.shopWords!]));
}

/**
 * The section lists a starter's About and Contact pages arrive with (Studio page templates `page:about`, `page:contact`).
 * `asTyped` keeps their titles as written: starters from the starter maker never use capitals.
 */
export function starterPageSections(id: string, asTyped = false): Record<string, { type: string; settings?: Record<string, any> }[]> {
  const set = STARTER_PAGES[id];
  if (!set) return {};
  const a = set.about, c = set.contact;
  const pages: Record<string, { type: string; settings: Record<string, any> }[]> = {
    "page:about": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ImageWithTextSection", settings: { eyebrow: a.eyebrow, title: a.title, body: a.body, imageUrl: a.photo, imageAlt: a.alt, layout: "image-left", ctaText: a.ctaText, ctaUrl: a.ctaUrl, colorSchemeId: "scheme-accent" } },
    ],
    "page:contact": [
      { type: "PageContentSection", settings: { showTitle: true, showBody: true } },
      { type: "ContactFormSection", settings: { title: c.title, subtitle: c.subtitle, buttonLabel: c.buttonLabel, showPhone: false, showSubject: true, ...(asTyped ? { layout: "left" } : {}) } },
      ...(c.map ? [{ type: "MapSection", settings: { title: c.map.title, address: c.map.address } }] : []),
    ],
  };
  if (asTyped) for (const s of Object.values(pages).flat()) s.settings.textTransform = "none";
  return pages;
}

/**
 * The library with every starter's pages added: its page words, its About and Contact sections and, for the booking
 * starters, its own price list and team. Looks without an entry come back unchanged.
 */
export function withStarterPages<T extends readonly any[]>(library: T): T {
  return library.map((look: any) => {
    const set = STARTER_PAGES[look.id];
    if (!set) return look;
    const content = look.content || {};
    // The starter maker's websites never use capitals.
    const calm = look.global?.templateHeadingCase === "none";
    return {
      ...look,
      content: {
        ...content,
        pageWords: set.words,
        // A starter's own page sections (Larder's bakery and contact pages) win over the shared About and Contact ones.
        sections: { ...starterPageSections(look.id, calm), ...set.sections, ...(content.sections || {}) },
        ...(set.services ? { sampleServices: set.services } : {}),
        ...(set.team ? { sampleTeam: set.team } : {}),
        ...(set.shopWords ? { shopWords: set.shopWords } : {}),
      },
    };
  }) as unknown as T;
}

/**
 * A booking starter's own price list and team in the shape Book a time's preview answers with (bookTimePreview.ts), for
 * the demo shops' preview snapshot. Empty lists for a starter without its own.
 */
export function starterBookingSamples(look: any): { starterServices: any[]; starterTeam: any[] } {
  const services: StarterService[] = look?.content?.sampleServices || [];
  const team: StarterTeamMember[] = look?.content?.sampleTeam || [];
  return {
    starterServices: services.map((s, i) => ({
      id: `starter-service-${i + 1}`, name: s.name, description: s.description, minutes: s.minutes, priceMinor: Math.round(s.price * 100),
      payment: "full", location: "The studio", group: s.group, photo: s.photo, ...(s.places && s.places > 1 ? { places: s.places } : {}),
      ...(s.priceShown ? { priceShown: s.priceShown } : {}), ...(s.longer ? { lengthAtLeast: true } : {}),
    })),
    starterTeam: team.map((t, i) => ({ id: `starter-team-${i + 1}`, name: t.name, bio: t.bio, ...(t.photo ? { photo: t.photo } : {}), serviceIds: [], days: [[2, 3, 4, 5], [3, 4, 5, 6], [1, 2, 4]][i % 3] })),
  };
}
