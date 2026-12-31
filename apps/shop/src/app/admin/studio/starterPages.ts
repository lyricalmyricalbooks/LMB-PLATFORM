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
      about: page(p("Tarlow is a small shop. It began at one table on a Saturday, with a few friends and more enthusiasm than skill."), h2("What we do"), p("A short list of things we use ourselves, and time with anyone who wants to learn. If something changes, we try it again before we offer it."), h2("Saturdays"), p("Small groups, round one table. You don't need to bring anything but yourself.")),
      contact: page(p("Tell us what you're looking for and send a photo if it helps. We've probably been asked something like it before."), h2("Where we are"), p("Wednesday to Saturday, 11 to 5. Come in and have a look round.")),
      shipping: page(h2("Delivery"), p("Parcels leave within two working days, packed in shredded paper. It's $9, and free over $80."), h2("Collecting"), p("Choose collection and we'll write when it's ready."), h2("Damaged in the post"), p("Send us a photo and we'll post another one the same day. You don't have to send the pieces back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/tilbrook/clear/shelfwide.webp", alt: "A drawing of shelves of cups, bowls and a teapot", ctaText: "See what's new", ctaUrl: "/collections/this-week" },
    contact: { title: "Ask us anything", subtitle: "", buttonLabel: "Send", map: { title: "Come and see us", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "New things and new dates", newsletterText: "One email about every six weeks.", footerAbout: "" },
  },
  "juniper-catalogue": {
    words: {
      about: page(p("Brunton is a small shop. We keep a short list, and when we add something we usually take something else away."), h2("How we choose"), p("We live with each thing for a month before anyone else sees it. What doesn't hold up doesn't stay."), h2("Groups and offices"), p("Plenty of people come to us for many at once. Tell us how many and by when.")),
      contact: page(p("We answer on weekdays, usually before lunch. For a group, tell us what you need, how many and by when."), h2("Visit"), p("Come and look before you decide.")),
      shipping: page(h2("Postage"), p("$4 for something small and $11 for everything else. It's free over $60."), h2("When it leaves"), p("The same day if you order before 2 on a weekday. Most people get it two or three days later."), h2("Returns"), p("30 days for anything unused. We'll send you a label.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/brunton/clear/navy.webp", alt: "A drawing of four notebooks, pencils, paper clips and a rubber", ctaText: "See the whole list", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send", map: { title: "Visit us", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, headerLine: "A short list, chosen slowly", footerHours: "Thursday to Saturday 10 to 5", catalogAllCategories: "All", footerAbout: "" },
  },
  "aurel-editorial": {
    words: {
      about: page(p("Tobin is a small shop with a soft spot for colour. We choose everything ourselves, mostly from people nearby."), h2("Why by colour"), p("People kept coming in and asking for 'something orange'. So we put the orange things together, and then the rest."), h2("How we work"), p("Two of us run the place. What we don't make ourselves comes from people we know by name."), h2("Visit"), p("We're open Tuesday to Saturday, 11 to 6.")),
      contact: page(p("We answer within one working day. Tell us what you're looking for and we'll say what we have."), h2("Come in"), p("Tuesday to Saturday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days, or five to eight to another country. It's free over $120 and $12 below that."), h2("Returns"), p("You have 30 days. Send it back unused and we'll refund you the day it arrives."), h2("Damaged in the post"), p("Send a photo within a week and we'll put it right.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/tobin/clear/mini-bag-2.webp", alt: "A drawing of a small orange bag with a top handle", ctaText: "See what's new", ctaUrl: "/collections/just-in" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "One email a month", newsletterText: "What's new, by colour. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-gallery": {
    words: {
      about: page(p("Osler is a small place run by people who would rather do a few things well than a lot of things quickly."), h2("How we work"), p("One thing at a time. We look at each one properly, in daylight, before we call it finished."), h2("What we leave out"), p("No rush, no small print and nothing we wouldn't have at home.")),
      contact: page(p("Not sure what you need? Send a photo and tell us what it's for. We'll answer with a suggestion."), h2("See us first"), p("Come on a Thursday or Friday, 11 to 5.")),
      shipping: page(h2("Delivery"), p("Small parcels are $12. Large or fragile things travel crated for $35, or $60 to another country."), h2("How long it takes"), p("We get it ready within five days. The post takes two to six more."), h2("Returns"), p("You have 30 days. Send it back as it came and we'll refund you when it's here.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/wabash/clear/teacher.webp", alt: "A drawing of a person in an apron holding a blue pot", ctaText: "See everything", ctaUrl: "/collections/all" },
    contact: { title: "Ask us anything", subtitle: "", buttonLabel: "Send", map: { title: "Come and see us", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "News, twice a year", newsletterText: "", newsletterButton: "Sign up", footerAbout: "" },
  },
  "starter-warehouse": {
    words: {
      about: page(p("Northline likes plain things that work. We started because we couldn't find them without a lot of fuss around them."), h2("One building"), p("Everything happens under one roof, with eighteen people who know each other's names."), h2("What we don't do"), p("No shouting, no sales, and nothing new just for the sake of it. When something works we keep doing it."), h2("Come by"), p("We're open Thursday to Saturday, 10 to 5.")),
      contact: page(p("Questions about anything: we answer within one working day. For a large group, tell us how many and the date."), h2("Visit"), p("Thursday to Saturday, 10 to 5.")),
      shipping: page(h2("Delivery"), p("Orders placed before 2 pm on a weekday leave the same day. It's free over $100 and $9 below that."), h2("Returns"), p("There's a prepaid label in the box. You have 60 days, as long as it's unused."), h2("Exchanges"), p("Email us what you'd like instead and we'll send it before the first one comes back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/northline/clear/legs.webp", alt: "A drawing of five people from the waist down", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "Hear what's new", newsletterText: "Two or three emails a month. Unsubscribe whenever you like.", footerAbout: "" },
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
      about: page(p("Palmerston is a small place with a few chairs and one long table. Elena opened it in 2019 in what used to be a print shop, painted it pink over a weekend and never changed it back."), h2("How it works"), p("You see one person from start to finish. We leave a little extra time for anyone new, so nobody is rushed out for the next one."), h2("If we're not right for you"), p("We'll say so, and tell you who is.")),
      contact: page(p("For anything about a booking, the link in your booking email is fastest. For everything else, write to us here and we'll answer the same day we're open."), h2("Opening hours"), p("Monday to Wednesday and Friday, 9 to 5. Thursday, 9 to 8. Saturday, 10 to 4. Closed on Sunday.")),
      shipping: page(h2("Delivery"), p("Parcels go out within two working days. It's $9 and free over $75, or pick them up from the desk."), h2("Returns"), p("Unopened things can come back within 30 days. If you've opened something and it isn't right, bring it in and we'll swap it."), h2("Changing a booking"), p("Change or cancel up to 24 hours before from the link in your booking email.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/palmerston/clear/room.webp", alt: "Two pink velvet armchairs and a lamp against a dark blue wall", ctaText: "Book a time", ctaUrl: "/book" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send", map: { title: "Find us", address: "12 Mill Street" } },
    services: [
      { name: "One-hour visit", minutes: 60, price: 95, description: "An hour with one of us, from start to finish.", group: "Visits", photo: "/starters/palmerston/clear/room.webp" },
      { name: "Longer visit", minutes: 75, price: 115, description: "For when an hour never quite does it.", group: "Visits", photo: "/starters/palmerston/clear/team-elena.webp" },
      { name: "Short visit", minutes: 45, price: 70, description: "In, sorted and on your way.", group: "Visits", photo: "/starters/palmerston/clear/curls.webp" },
      { name: "Children's visit", minutes: 30, price: 45, description: "Under 12, with a box of toys.", group: "Visits", photo: "/starters/palmerston/clear/team-joy.webp" },
      { name: "First hello", minutes: 45, price: 55, description: "Come and meet us, and ask anything.", group: "Visits", photo: "/starters/palmerston/clear/team-ruth.webp" },
      { name: "Half-day session", minutes: 120, price: 150, description: "Time to do it properly. Bigger jobs take longer.", group: "Sessions", photo: "/starters/palmerston/clear/mirror.webp", priceShown: "from", longer: true },
      { name: "Follow-up", minutes: 90, price: 105, description: "Back again, to carry on where we left off.", group: "Sessions", photo: "/starters/palmerston/clear/room.webp" },
      { name: "Session for two", minutes: 150, price: 190, description: "You and a friend, side by side.", group: "Sessions", photo: "/starters/palmerston/clear/team-ruth.webp", priceShown: "from", longer: true },
      { name: "Refresher", minutes: 45, price: 70, description: "A top-up between longer sessions.", group: "Sessions", photo: "/starters/palmerston/clear/curls.webp" },
      { name: "Planning hour", minutes: 50, price: 55, description: "We work out what you need and how long it takes.", group: "Extras", photo: "/starters/palmerston/clear/team-elena.webp" },
      { name: "Check-in", minutes: 35, price: 38, description: "A quick look and an honest answer.", group: "Extras", photo: "/starters/palmerston/clear/team-joy.webp" },
      { name: "Made to measure", minutes: 75, price: 80, description: "Tell us what you have in mind. We'll say if it needs longer.", group: "Extras", photo: "/starters/palmerston/clear/mirror.webp", priceShown: "from" },
      { name: "Quick question", minutes: 20, price: 15, description: "Free if you're booking a session.", group: "Extras", photo: "/starters/palmerston/clear/team-elena.webp" },
    ],
    team: [
      { name: "Elena", bio: "Started the place, and still does the Saturdays.", photo: "/starters/palmerston/clear/team-elena.webp" },
      { name: "Ruth", bio: "Takes the longer sessions and never hurries them.", photo: "/starters/palmerston/clear/team-ruth.webp" },
      { name: "Joy", bio: "In Tuesday to Saturday. Ask to see her sketchbook.", photo: "/starters/palmerston/clear/team-joy.webp" },
    ],
    shopWords: { ...CALM_WORDS, footerHours: "Monday to Wednesday 9 to 5\nThursday 9 to 8\nFriday 9 to 5\nSaturday 10 to 4", catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-workshop": {
    words: {
      about: page(p("Wabash is a few people and a long table in an old school building. Peter started it in 2011 when the spare room ran out of space."), h2("Who comes"), p("Mostly people trying something for the first time. About a third come back, and many bring a friend."), h2("How we work"), p("Small groups, plenty of time and no rush. Everything you need is here, so you only have to turn up.")),
      contact: page(p("Write to us about a booking, a gift or a group. We answer the same day when we can."), h2("Groups"), p("You can have the whole place on a Sunday for six to eight people. Tell us a date and we'll send a price."), h2("Open hours"), p("Weekdays, 9 to 5, and until 8 on Thursday. Saturday, 10 to 4.")),
      shipping: page(h2("Delivery"), p("We wrap everything carefully and send it within three working days. It's $14 and free over $120, or collect from us."), h2("If it arrives broken"), p("Send a photo within a week. We'll replace it, or refund you if it was the only one."), h2("Returns"), p("Unused things can come back within 14 days."), h2("Changing a booking"), p("Change or cancel up to 48 hours before from the link in your booking email. After that, you can send a friend instead.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/wabash/clear/teacher.webp", alt: "A drawing of a person in an apron holding a pot", ctaText: "See what you can book", ctaUrl: "/book" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send", map: { title: "Find us", address: "12 Mill Street" } },
    services: [
      { name: "A first session", minutes: 120, price: 65, description: "For anyone new. We go slowly and you leave knowing the basics.", group: "Groups", photo: "/starters/wabash/clear/class.webp", places: 8 },
      { name: "Friday evening group", minutes: 150, price: 65, description: "A relaxed group at the end of the week. Bring something to drink if you like.", group: "Groups", photo: "/starters/wabash/clear/pair.webp", places: 8 },
      { name: "Follow-up session", minutes: 90, price: 35, description: "Come back and carry on where you left off.", group: "Groups", photo: "/starters/wabash/clear/teacher.webp", places: 8 },
      { name: "A session for two", minutes: 90, price: 140, description: "Two people and one of us. The price is for both of you.", group: "One to one", photo: "/starters/wabash/clear/teacher-3.webp" },
    ],
    team: [
      { name: "Peter", bio: "Started us off. In on Wednesdays and Saturdays.", photo: "/starters/wabash/clear/teacher-2.webp" },
      { name: "Nora", bio: "Looks after the Friday group. She knows everyone by name.", photo: "/starters/wabash/clear/teacher-3.webp" },
      { name: "Dan", bio: "Takes the one to one sessions, and keeps everything running.", photo: "/starters/wabash/clear/teacher-4.webp" },
    ],
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-expedition": {
    words: {
      about: page(p("Pellerin started in 2016 because we couldn't find one good bag, so we went looking. Friends asked where we got it, and now we do this every day."), h2("How we choose"), p("Someone here uses each thing for a few weeks before we offer it. If it lets us down, you never see it."), h2("Who we are"), p("A small team that likes being outdoors, answers its own messages and remembers your name.")),
      contact: page(p("Ask us about anything. We answer within one working day, and faster if you're leaving on Friday."), h2("Come in"), p("Monday to Saturday, 10 to 6. The kettle is usually on.")),
      shipping: page(h2("Delivery"), p("Two to five working days. It's $11, and free over $150."), h2("Returns"), p("You have 60 days. Used is fine if it's clean and dry."), h2("Repairs"), p("If something we sold breaks, send a photo first and we'll give you a price.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/pellerin/handover.jpg", alt: "A drawing of two people holding a green bag between them", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Ask us something", subtitle: "", buttonLabel: "Send", map: { title: "Visit us", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "Hear when new things arrive", newsletterText: "About once a month. Unsubscribe whenever you like.", newsletterButton: "Sign up", footerAbout: "" },
  },
  "starter-ritual": {
    words: {
      about: page(p("Carlaw is small on purpose. Three of us choose everything here, and we know each other's favourites by heart."), h2("A short list"), p("We would rather offer a few things we love than a long list we can't stand behind. When something goes, we tell you a month before."), h2("What you can expect"), p("Honest answers, clear prices and a real person when you write."), h2("Visit"), p("We're open Wednesday to Sunday, 11 to 6. Come and see the colours in daylight.")),
      contact: page(p("Send a photo if it helps. We answer within one working day."), h2("Visit"), p("Wednesday to Sunday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days, or five to eight to another country. It's free over $50 and $8 below that."), h2("Returns"), p("You have 30 days, and you can return something you've opened once. Email us and we'll send a label."), h2("Broken in the post"), p("It happens. Send a photo within a week and we'll post another the same day.")),
    },
    about: { eyebrow: "", title: "Have a look around", body: "", photo: "/starters/carlaw/clear/shades.webp", alt: "Nine drawn ovals of colour on a pink tile", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, footerMovingLine: "A few good things and no filler", catalogAllCategories: "All", newsletterHeading: "New things first", newsletterText: "About once a month. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-homeware": {
    words: {
      about: page(p("Tilbrook started with one good thing we couldn't find anywhere, so we asked someone to make it and kept the ones we liked best."), p("We are still small. We work with a few people, take our time, and live with anything new before we offer it to you."), p("If it wouldn't suit our own home, you never see it.")),
      contact: page(p("Ask us anything. We answer within one working day.")),
      shipping: page(p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), p("Delivery is worked out at checkout from your address and the weight of the parcel."), p("You have 30 days to send something back unused. We refund you the day it arrives."), p("If something breaks on the way, keep the pieces, send us a photo and we post another one.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/tilbrook/clear/shelfwide.webp", alt: "A drawing of cups, bowls and a teapot on three shelves", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask us anything. We answer within one working day.", buttonLabel: "Send message" },
    services: [
      { name: "A visit", minutes: 30, price: 0, description: "Come and look around with one of us.", group: "Visits", photo: "/starters/tilbrook/clear/armchair.webp" },
      { name: "One to one", minutes: 60, price: 45, description: "An hour at our table, on whatever you like.", group: "Visits", photo: "/starters/tilbrook/clear/chair.webp" },
      { name: "Small class", minutes: 120, price: 55, description: "Six people and a long table. Everything is set out.", group: "Classes", photo: "/starters/tilbrook/clear/room.webp", places: 6 },
      { name: "A quiet hour for two", minutes: 60, price: 80, description: "For you and someone you'd like to bring.", group: "Visits", photo: "/starters/tilbrook/clear/table.webp" },
    ],
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "story", titleOverride: "We keep it small and use what we offer", showTitle: true, showBody: false } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 440, paddingTop: 0, items: [{ title: "", imageUrl: "/starters/tilbrook/clear/shelfwide.webp", alt: "A drawing of cups, bowls and a teapot on three shelves" }] } },
        { type: "PageContentSection", settings: { design: "story", showTitle: false, showBody: true, imageUrl: "/starters/tilbrook/clear/armchair.webp", imageAlt: "A drawing of a leather armchair beside a stool with a cup" } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 980, photoHeightPhone: 520, items: [{ title: "", imageUrl: "/starters/tilbrook/clear/room.webp", imageUrl__focalX: 50, imageUrl__focalY: 100, alt: "A drawing of a wooden table with a vase and a clay cup" }, { title: "", imageUrl: "/starters/tilbrook/clear/light.webp", imageUrl__focalX: 50, imageUrl__focalY: 80, alt: "A drawing of a vase of red leaves by an arched window" }] } },
        plainRow("From the shop", "Shop all", "/collections/all", { headingSize: 40, mobileHeadingSize: 30, productSource: "manual", productSort: "picked", manualSlugs: "dipped-mug, walnut-bowl, pleated-vase, speckled-tumbler", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", title: "Contact", subtitle: "Ask us anything. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@tilbrook.example", imageUrl: "/starters/tilbrook/clear/chair.webp", imageAlt: "A drawing of a wooden chair" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Delivery and returns", showTitle: true, showBody: true, linkText: "Ask us something else", linkUrl: "/page/contact", imageUrl: "/starters/tilbrook/clear/cup-books.webp", imageAlt: "A drawing of a clay tumbler on a pile of books" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", newsletterHeading: "New things, a few times a year", newsletterText: "", notFoundTitle: "This page isn't here", cartCheckoutButton: "Check out", cartTitle: "Bag", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", specDimensions: "Size", specMaterial: "Made of", relatedHeading: "Goes with", productDescriptionLabel: "", specDelivery: "Delivery", specDeliveryText: "Leaves within two working days.", specDeliveryLink: "Delivery and returns", newsletterPlaceholder: "Your email", footerCopyright: "© {year} {name}", coSummary: "Your order", trackTitle: "Track your order", coSlipFooter: "" },
  },
  "starter-spectrum": {
    words: {
      about: page(p("Hollin started with one orange thing and nowhere to put it. Everywhere we looked sorted things by what they were. We wanted to sort them by how they looked."), p("So we have four colours, and a few things in each. When we find a fifth thing we love, something else has to go."), p("It keeps things small. It also makes it very easy to find.")),
      contact: page(p("Ask us about anything: a choice, an order or a colour. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Returns"), p("Send anything back within 30 days, unused. You get your money back the day the parcel reaches us."), h2("Wrong colour"), p("It happens. Tell us which one you meant and we hold it for you while yours is in the post.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/hollin/lost.webp", alt: "A drawing of someone in orange, waving", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask us about anything. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Four colours, a few things in each", showTitle: true, showBody: true, imageUrl: "/starters/hollin/lost.webp", imageUrl__focalX: 50, imageUrl__focalY: 0, imageAlt: "A drawing of someone in orange, waving" } },
        { type: "ProductShowcaseGridSection", settings: { gridStyle: "band", title: "Hello", bandWordAt: "top-left", note: "", linkText: "See everything", linkUrl: "/collections/all", productSource: "manual", productSort: "picked", manualSlugs: "mug, bottle-vase, striped-cushion", productLimit: 3, overlayOpacity: 0 } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", title: "Contact", subtitle: "Ask us about anything. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@hollin.example", imageUrl: "/starters/hollin/romper2.webp", imageAlt: "A drawing of someone laughing, in pink" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/hollin/ruched2.webp", imageAlt: "A drawing of a yellow bag, close up" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Shop all", footerLinkShop: "Shop all", footerCopyright: "© {year} {name}", newsletterHeading: "One email a month", newsletterText: "", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", notFoundTitle: "Lost", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "Go to the shop", cartTitle: "Bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Looks good with", productDescriptionLabel: "", tabSizeGuide: "Size help", coSummary: "Your order" },
  },
  "starter-roster": {
    words: {
      about: page(p("Calloway is four people and a list on the wall. The list came first. We wrote down what we'd like to have, then worked out how to offer it."), p("Most things have stayed on it since. When something new goes up, we all have to want it twice in one week."), p("We start early. By the time you read this, the day is well under way.")),
      contact: page(p("Big orders, questions, something for Saturday: write to us, and tell us which day you need it.")),
      shipping: page(h2("Delivery"), p("Order before noon and it goes the next working day."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Pick-up"), p("Choose pick-up at checkout and it's ready with your name on it from nine."), h2("Something wrong"), p("Send a photo the same day. We replace it or give you your money back, whichever you like.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/hollin/lost.webp", alt: "A drawing of someone in orange, waving", ctaText: "", ctaUrl: "" },
    contact: { title: "Say hello", subtitle: "Big orders, questions, something for Saturday: tell us which day you need it.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", titleOverride: "Four people and a list", showTitle: true, showBody: true, imageUrl: "/starters/hollin/lost.webp", imageUrl__focalY: 0,imageAlt: "A drawing of someone in orange, waving" } },
        { type: "ProductShowcaseGridSection", settings: { gridStyle: "rows", title: "Start here", note: "", showBar: false, linkText: "The whole list", linkUrl: "/collections/all", productSource: "manual", productSort: "picked", manualSlugs: "country-sourdough, wing-chair, bud-vase", productLimit: 3, overlayOpacity: 0 } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", title: "Say hello", subtitle: "Big orders, questions, something for Saturday: tell us which day you need it.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@calloway.example", imageUrl: "/starters/hollin/mug2.webp", imageAlt: "A drawing of a blue mug, close up" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/tarlow/kit.jpg", imageAlt: "A drawing of a gift box" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "Everything", footerAbout: "", navShopLabel: "The list", footerLinkShop: "The list", footerCopyright: "© {year} {name}", footerHours: "Tuesday to Friday 8 to 4\nSaturday 8 to 2", notFoundTitle: "Not on the list", notFoundBody: "This page has sold out, or it never existed.", notFoundShop: "See the list", cartTitle: "Your bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Good with it", productDescriptionLabel: "", coSummary: "Your order" },
  },
  "starter-tableau": {
    words: {
      about: page(p("Ashdown started with one good chair and nowhere to put it. We drew the room on paper, moved the chair around, and found out what else it needed."), p("We still work that way. Nothing goes out until we have seen it beside the rest and it looks at home."), p("It is a small, careful collection, and we like it that way.")),
      contact: page(p("Tell us what you need. We'll tell you what fits, even when the answer is nothing.")),
      shipping: page(h2("Delivery"), p("We send it to your door. You pick the day by email after you order."), h2("Cost"), p("Worked out at checkout from your address and the size of the parcel."), h2("Returns"), p("Live with it for 30 days. If it isn't right, send it back and get your money back."), h2("The packaging"), p("It can all be recycled.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/ashdown/reading.webp", alt: "A drawing of a red wing chair, a lamp and a plant in a green room", ctaText: "", ctaUrl: "" },
    contact: { title: "Tell us what you need", subtitle: "Send a photo if it helps. We'll tell you what fits, even when the answer is nothing.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "ShoppablePhotoSection", settings: { layout: "scene", title: "One good seat", body: "", imageUrl: "/starters/ashdown/reading.webp", imageUrl__focalX: 52, imageAlt: "A drawing of a red wing chair, a lamp and a plant in a green room", items: [{ id: "a1", productSlug: "wing-chair", x: 49, y: 68 }, { id: "a2", productSlug: "floor-lamp", x: 69, y: 58 }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "And the rest of it", showTitle: true, showBody: true } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", title: "Tell us what you need", subtitle: "Send a photo if it helps. We'll tell you what fits, even when the answer is nothing.",buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@ashdown.example", imageUrl: "/starters/ashdown/empty.webp", imageUrl__focalX: 60, imageUrl__focalY: 50, imageAlt: "A drawing of an empty blue room with a lamp and a rug" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/ashdown/wing2.webp", imageAlt: "A drawing of a red wing chair, close up" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "Everything", footerAbout: "", navShopLabel: "Everything", footerLinkShop: "Everything", footerCopyright: "© {year} {name}", footerMovingLine: "Come in and look around", notFoundTitle: "Nobody home", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "See everything", cartTitle: "Your bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Goes well with", productDescriptionLabel: "", coSummary: "Your order", coSlipFooter: "", cartUpsellHeading: "Goes with it" },
  },
  "starter-duo": {
    words: {
      about: page(p("Merrin is a long room with a door at one end and a kettle at the other. Joan started it to have somewhere to do good work. People kept asking if they could join in."), p("So half the week we get things ready to take home, and half the week we have people in. Both get the same care."), p("Nobody has ever left without a cup of something.")),
      contact: page(p("Ask about an evening, an order or anything that went wrong. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Orders leave within three working days, wrapped twice. We email you a tracking link."), h2("Cost"), p("Worked out at checkout from your address and the weight of the box."), h2("Broken in the post"), p("Send us a photo and we send another. You don't need to post the pieces back."), h2("Returns"), p("Send anything back within 30 days and you get your money back."), h2("Booked evenings"), p("Move your place or get a refund up to two days before.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/merrin/teachers.webp", alt: "A drawing of two people in aprons, one holding a jug", ctaText: "", ctaUrl: "" },
    contact: { title: "Ask us anything", subtitle: "An evening, an order, or something else. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoSide: "left", titleOverride: "A door at one end, a kettle at the other", showTitle: true, showBody: true, imageUrl: "/starters/merrin/teachers.webp", imageAlt: "A drawing of two people in aprons, one holding a jug" } },
        { type: "MulticolumnSection", settings: { cardStyle: "halves", leadSide: "right", title: "When the door is open", subtitle: "", imageUrl: "/starters/merrin/teacher.webp", imageAlt: "A drawing of someone in a clay-coloured apron", items: [
          { title: "Monday", body: "Evenings only" }, { title: "Tuesday to Friday", body: "10:00 to 17:00, then the evening" }, { title: "Saturday", body: "10:00 to 14:00, and there's cake" }, { title: "Sunday", body: "Closed. We rest." } ] } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", photoSide: "left", fieldLook: "boxes", title: "Ask us anything", subtitle: "An evening, an order, or something else. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@merrin.example", imageUrl: "/starters/merrin/three.webp", imageAlt: "A drawing of someone laughing, in a red shirt and brown apron" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", photoSide: "left", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/merrin/nest.webp", imageAlt: "A drawing of four stacked bowls with blue rims" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Everything", footerLinkShop: "Everything", footerCopyright: "© {year} {name}", footerInviteHeading: "Come and see us", notFoundTitle: "This one got away", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "See everything", cartTitle: "Your bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Goes with it", productDescriptionLabel: "", coSummary: "Your order", coSlipFooter: "", cartUpsellHeading: "Goes with it" },
  },
  "starter-mural": {
    words: {
      about: page(p("Ordway is five people in one room who like things that go together. We started because we couldn't find them in one place."), p("Every new thing has to work with everything already here. If it needs something new to go with it, we leave it out."), p("That's why there are a few good things here and not four hundred.")),
      contact: page(p("Ask about an order, a choice or anything else. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Returns"), p("Send anything back within 30 days, unused. You get your money back the day the parcel reaches us."), h2("Wrong one"), p("Tell us which one you need and we hold it for you while yours is in the post.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/ordway/crew.webp", alt: "A drawing of four people side by side, on yellow", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask about an order or anything else. We answer within one working day.", buttonLabel: "Send message" },
    sections: {
      "page:about": [
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 720, photoHeightPhone: 320, paddingTop: 0, paddingBottom: 0, items: [{ title: "", imageUrl: "/starters/ordway/crew.webp", imageUrl__focalX: 50, imageUrl__focalY: 50, alt: "A drawing of four people side by side, on yellow" }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "Five people, a few good things", showTitle: true, showBody: true } },
        { type: "ProductShowcaseGridSection", settings: { gridStyle: "wall", title: "Start with these", note: "", linkText: "See everything", linkUrl: "/collections/all", wordsAfter: 0, firstLarge: false, showBar: false, showPick: false, productSource: "all", productLimit: 3, columnsDesktop: 4, columnsMobile: 2, overlayOpacity: 0, paddingTop: 0, paddingBottom: 0, mobilePaddingTop: 0, mobilePaddingBottom: 0 } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", fieldColor: "#ffffff", title: "Contact", subtitle: "Ask about an order or anything else. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@ordway.example", imageUrl: "/starters/ordway/zip2.webp", imageAlt: "A drawing of someone in a red zip top, hands in pockets" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/ordway/duffel.webp", imageAlt: "A drawing of a green bag" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Shop", footerLinkShop: "Everything", footerCopyright: "© {year} {name}", notFoundTitle: "Nothing here", notFoundBody: "The page may have moved, or the link may be wrong.", notFoundShop: "Go to the shop", cartTitle: "Bag", cartCheckoutButton: "Check out", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Goes well with", productDescriptionLabel: "", tabSizeGuide: "Size help" },
  },
  "starter-photobooks": {
    words: {
      about: page(p("Halfpenny began with a second-hand machine that nobody else would move. It came with its manual, a tin of orange paint and three missing bolts."), p("We look after a small range. Each new thing sits on our table for a while, and stays there until we are sure about it."), p("When something runs out, we ask ourselves whether to bring it back.")),
      contact: page(p("Write to us about an order, a question, or something you would like us to try.")),
      shipping: page(h2("Packing"), p("Everything is wrapped in paper and sent in a stiff card box, so it arrives as it left."), h2("When it leaves"), p("Within two working days. We email you a tracking link."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Damaged in the post"), p("Send us a photo within 14 days and we send another."), h2("Changed your mind"), p("Return it unused within 30 days and we refund it."), h2("Larger orders"), p("If you need a lot of one thing, write to us and ask for a price.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/halfpenny/printer.webp", alt: "A drawing of a person in an apron beside a black machine", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Write to us about an order, a question, or something you would like us to try.", buttonLabel: "Send message" },
    services: [
      { name: "A visit", minutes: 30, price: 0, description: "Come and see what we do.", group: "Visits", photo: "/starters/halfpenny/reading.webp" },
      { name: "One to one", minutes: 60, price: 45, description: "An hour at the table with one of us.", group: "Visits", photo: "/starters/halfpenny/printer.webp" },
      { name: "Saturday class", minutes: 150, price: 70, description: "A small group, and something to take home.", group: "Classes", photo: "/starters/halfpenny/bench.webp", places: 6 },
      { name: "A look at your project", minutes: 45, price: 35, description: "Bring it along and we'll talk it through.", group: "Visits", photo: "/starters/halfpenny/press.webp" },
    ],
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoInside: true, photoSide: "left", titleOverride: "A small team and a short list", showTitle: true, showBody: true, imageUrl: "/starters/halfpenny/printer.webp", imageUrl__focalX: 50, imageUrl__focalY: 80, imageAlt: "A drawing of a person in an apron beside a black machine" } },
        { type: "ImageCollageSection", settings: { layout: "joined", photosInside: true, wordsAt: "under", title: "", gap: 0, photoHeight: 704, photoHeightPhone: 268, items: [{ title: "", caption: "Every colour we use starts here.", imageUrl: "/starters/halfpenny/paper.webp", alt: "A drawing of stacks of orange, red and blue paper" }] } },
        { type: "MulticolumnSection", settings: { cardStyle: "plain", photoShape: "3:4", quietBody: true, phoneColumns: "1", headingSize: 28, mobileHeadingSize: 24, title: "How we work", subtitle: "", columns: 3, align: "left", items: [
          { title: "", body: "We try each new thing ourselves before anyone else does.", imageUrl: "/starters/halfpenny/bench.webp", imageAlt: "A drawing of a hand feeding a sheet into a black machine" },
          { title: "", body: "Each one is looked over more than once.", imageUrl: "/starters/halfpenny/drum.webp", imageAlt: "A drawing of a yellow roller in a black frame" },
          { title: "", body: "Then it is wrapped by hand and put by for you.", imageUrl: "/starters/halfpenny/cards.webp", imageAlt: "A drawing of two covers standing together" } ] } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", photoInside: true, photoSide: "left", title: "Contact", subtitle: "Write to us about an order, a question, or something you would like us to try.", buttonLabel: "Send message", nameLabel: "Name", showPhone: false, showSubject: false, note: "hello@halfpenny.example", imageUrl: "/starters/halfpenny/press.webp", imageAlt: "A drawing of a person behind two covers" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "story", titleBeside: true, bodyRows: "side", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true } },
        { type: "ImageCollageSection", settings: { layout: "joined", photosInside: true, title: "", gap: 0, photoHeight: 704, photoHeightPhone: 268, items: [{ title: "", imageUrl: "/starters/halfpenny/reading.webp", alt: "A drawing of two hands turning pages" }] } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Shop", cartPagePicksHeading: "On the same shelf", footerLinkShop: "Everything", newsletterHeading: "A letter when something new arrives", newsletterText: "", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", footerCopyright: "© {year} {name}", notFoundTitle: "This page is missing", notFoundBody: "The link may be old, or the page may have moved.", notFoundShop: "See everything", cartCheckoutButton: "Check out", cartTitle: "Bag", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "On the same shelf", productDescriptionLabel: "", specDimensions: "Size", specDelivery: "Delivery", specDeliveryText: "Leaves in two working days.", specDeliveryLink: "More", coSummary: "Your order", trackTitle: "Track your order", coSlipFooter: "" },
  },
  "starter-riso": {
    words: {
      about: page(p("Second Drum is two people, one busy room and a lot of colour. We started at a kitchen table and soon needed a bigger one."), p("We like things loud and we like them made with care. We try an idea, look at it for a week, and keep it only if it still makes us smile."), p("Everything here passes through our hands. We keep the list short, and when something runs out we usually start on something new.")),
      contact: page(p("Ask us about an order, a bigger order, or something you'd like us to make.")),
      shipping: page(h2("How it's packed"), p("Flat things go between two stiff boards. Everything else is wrapped in paper."), h2("When it leaves"), p("Within two working days. We email you a tracking link."), h2("Cost"), p("Worked out at checkout from your address. Things that go in the same parcel share the postage."), h2("If it arrives damaged"), p("Send us a photo within 14 days and we send another one."), h2("Changed your mind"), p("Send it back unused within 30 days and we refund it.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/second-drum/drawn/printer.webp", alt: "A drawing of a person in a striped jumper and a blue apron turning a wheel", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask us about an order, a bigger order, or something you'd like us to make.", buttonLabel: "Send message" },
    services: [
      { name: "Say hello", minutes: 30, price: 0, description: "Half an hour to talk about what you have in mind.", group: "Visits", photo: "/starters/second-drum/drawn/portrait.webp" },
      { name: "Saturday class", minutes: 180, price: 65, description: "Get your hands busy and take something home.", group: "Classes", photo: "/starters/second-drum/drawn/press-print.webp", places: 6 },
      { name: "One to one", minutes: 90, price: 80, description: "One of us, the room and your idea.", group: "Visits", photo: "/starters/second-drum/drawn/printer.webp" },
      { name: "Group evening", minutes: 150, price: 240, description: "The whole room for you and your friends.", group: "Classes", photo: "/starters/second-drum/drawn/shelves.webp" },
    ],
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "half", photoInside: true, photoSide: "left", titleOverride: "Two people and a loud room", showTitle: true, showBody: true, imageUrl: "/starters/second-drum/drawn/printer.webp", imageUrl__focalX: 50, imageUrl__focalY: 20, imageAlt: "A drawing of a person in a striped jumper and a blue apron turning a wheel" } },
        { type: "MulticolumnSection", settings: { cardStyle: "plain", photoShape: "4:5", textTransform: "uppercase", phoneColumns: "1", headingSize: 56, mobileHeadingSize: 36, title: "How we work", subtitle: "", columns: 3, align: "left", items: [
          { title: "Look", body: "We look closely, then closer. The small things are what people notice.", imageUrl: "/starters/second-drum/drawn/dog2.webp", imageAlt: "A drawing of a dog's eye close up, in blue dots" },
          { title: "Colour", body: "Bright on purpose. If it can be seen across the room, we are happy.", imageUrl: "/starters/second-drum/drawn/shelves.webp", imageAlt: "A drawing of tins and a row of red rollers on a wall" },
          { title: "Check", body: "Every one is checked by hand before it leaves the room.", imageUrl: "/starters/second-drum/drawn/okay2.webp", imageAlt: "A drawing of a hand making an OK sign, in pink and blue dots" } ] } },
        plainRow("New this month", "Shop all", "/collections/all", { gridStyle: "", textTransform: "uppercase", headingSize: 56, mobileHeadingSize: 36, productSource: "manual", productSort: "picked", manualSlugs: "good-dog, heron, birds-mostly, a-ok", productLimit: 4, columnsDesktop: 4, imageAspectRatio: "4:5" }),
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", photoInside: true, photoSide: "left", title: "Contact", subtitle: "Ask us about an order, a bigger order, or something you'd like us to make.", buttonLabel: "Send message", nameLabel: "Name", showPhone: false, showSubject: false, note: "hello@seconddrum.example", imageUrl: "/starters/second-drum/drawn/portrait.webp", imageUrl__focalX: 50, imageUrl__focalY: 20, imageAlt: "A drawing of a person in a striped jumper and a blue apron" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "story", titleBeside: true, bodyRows: "side", rowHeads: "plain", titleOverride: "Delivery and returns", showTitle: true, showBody: true } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", footerLinkShop: "Everything", navShopLabel: "Shop", newsletterHeading: "Hear when something new lands", newsletterText: "One email a month, with the new things in it.", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", notFoundTitle: "Nothing here", notFoundBody: "The link may be old, or the page may have moved.", notFoundShop: "See everything", cartCheckoutButton: "Check out", cartTitle: "Bag", cartPagePicksHeading: "Room for one more", relatedHeading: "Hang it next to", specDimensions: "Size", trackTitle: "Track your order" },
  },
  "starter-denim": {
    words: {
      about: page(p("Garrick began with one thing that wouldn't stay mended. We took it apart, saw where it had been skimped, and made a better one."), p("We still work that way. We make in small batches, take care over each one, and send them out the week after."), p("Whatever is left over finds its way into something else.")),
      contact: page(p("Ask about an order, a repair or an idea. We answer within one working day.")),
      shipping: page(h2("Delivery"), p("Orders leave within two working days. We email you a tracking link when the parcel is on its way."), h2("Cost"), p("Worked out at checkout from your address and the weight of the parcel."), h2("Not quite right"), p("Send it back within 30 days, unused, and we send you another."), h2("Refunds"), p("You get your money back the day the parcel reaches us."), h2("Repairs"), p("Free for as long as you own it. You pay the postage to us and we pay it back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/garrick/sewwide.webp", alt: "A drawing of a person at a white sewing machine", ctaText: "", ctaUrl: "" },
    contact: { title: "Contact", subtitle: "Ask about an order, a repair or an idea. We answer within one working day.", buttonLabel: "Send message" },
    services: [
      { name: "A first chat", minutes: 30, price: 0, description: "Tell us what you have in mind.", group: "Visits", photo: "/starters/garrick/jump.webp" },
      { name: "One to one", minutes: 60, price: 45, description: "An hour with one of us, at your pace.", group: "Visits", photo: "/starters/garrick/fitting.webp" },
      { name: "Saturday class", minutes: 180, price: 70, description: "A few people round one table, everything set out.", group: "Classes", photo: "/starters/garrick/sewclose.webp", places: 6 },
      { name: "Repair drop-in", minutes: 30, price: 15, description: "Bring it along and we look at it together.", group: "Visits", photo: "/starters/garrick/scissors.webp" },
    ],
    sections: {
      "page:about": [
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", titleOverride: "Four people, five machines and a lot of care", showTitle: true, showBody: false } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 420, paddingTop: 0, items: [{ title: "", imageUrl: "/starters/garrick/sewwide.webp", imageUrl__focalX: 84, imageUrl__focalY: 40, alt: "A drawing of a person at a white sewing machine" }] } },
        { type: "PageContentSection", settings: { design: "story", wordsStart: "edge", showTitle: false, showBody: true, imageUrl: "/starters/garrick/quilt2.webp", imageAlt: "A drawing of a person in a patchwork jacket" } },
        { type: "MulticolumnSection", settings: { cardStyle: "plain", photoShape: "3:4", quietBody: true, title: "", subtitle: "", columns: 3, align: "left", items: [
          { title: "Planned", body: "By hand, a little at a time.", imageUrl: "/starters/garrick/scissors.webp", imageAlt: "A drawing of gold-handled scissors" },
          { title: "Made", body: "One person sees each piece through.", imageUrl: "/starters/garrick/sewclose.webp", imageAlt: "A drawing of two hands working at a sewing machine" },
          { title: "Checked", body: "Once, twice, and once more.", imageUrl: "/starters/garrick/stackwide.webp", imageAlt: "A drawing of a neat stack in shades of blue" } ] } },
        { type: "ImageCollageSection", settings: { layout: "joined", title: "", gap: 0, photoHeight: 860, photoHeightPhone: 420, items: [{ title: "", imageUrl: "/starters/garrick/trio.webp", imageUrl__focalX: 50, imageUrl__focalY: 78, alt: "A drawing of three people standing side by side in blue" }] } },
      ],
      "page:contact": [
        { type: "ContactFormSection", settings: { layout: "photo", fieldLook: "boxes", fieldColor: "#ffffff", title: "Contact", subtitle: "Ask about an order, a repair or an idea. We answer within one working day.", buttonLabel: "Send message", showPhone: false, showSubject: false, note: "hello@garrick.example", imageUrl: "/starters/garrick/line.webp", imageUrl__focalX: 50, imageUrl__focalY: 20, imageAlt: "A drawing of a person reaching up to a washing line" } },
      ],
      "page:shipping-returns": [
        { type: "PageContentSection", settings: { design: "half", bodyRows: "lines", titleOverride: "Delivery and returns", showTitle: true, showBody: true, imageUrl: "/starters/garrick/stackwide.webp", imageUrl__focalX: 70, imageUrl__focalY: 100, imageAlt: "A drawing of a neat stack in shades of blue" } },
      ],
    },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", navShopLabel: "Everything", cartPagePicksHeading: "Goes well with", footerLinkShop: "Everything", newsletterHeading: "Hear when a new batch is ready", newsletterText: "", newsletterButton: "Sign up", newsletterPlaceholder: "Your email", footerCopyright: "© {year} {name}", notFoundTitle: "We can't find that page", notFoundBody: "It may have moved, or the link may be wrong.", notFoundShop: "Go to the shop", cartCheckoutButton: "Check out", cartTitle: "Bag", cartSubtotalLabel: "Items", cartShippingLabel: "Delivery", cartShippingValue: "Next step", cartTotalLabel: "Total", relatedHeading: "Goes well with", productDescriptionLabel: "", tabSizeGuide: "Size help", specDelivery: "Delivery", specDeliveryText: "Leaves within two working days.", specDeliveryLink: "Delivery and returns", coSummary: "Your order", trackTitle: "Track your order", coSlipFooter: "" },
  },
  "starter-residence": {
    words: {
      about: page(p("Lisgar is a few people with a good eye. Some things we make ourselves, and the rest comes from people we know well."), h2("How we choose"), p("We live with something before we offer it. If it doesn't earn its place in our own rooms, it doesn't earn one here."), h2("Looking after it"), p("If something we sold you goes wrong, tell us. We fix what we can for as long as you have it.")),
      contact: page(p("Send a photo if it helps. We'll tell you what we'd pick, even when the answer is nothing."), h2("Ask before you decide"), p("We can send more photos, measurements or a sample where there is one."), h2("Come in"), p("Tuesday to Saturday, 10 to 6.")),
      shipping: page(h2("Delivery"), p("Two people carry large things into the room you want, for $90. Small things come by post for $15."), h2("How long it takes"), p("About a week for most things. Anything made for you takes six to eight."), h2("Returns"), p("30 days for everything. We collect large things for $90 and refund the rest.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/lisgar/clear/strip.webp", alt: "A drawing of a grey corner sofa in a living room", ctaText: "See everything", ctaUrl: "/collections/all" },
    contact: { title: "Tell us what you're after", subtitle: "", buttonLabel: "Send", map: { title: "Visit us", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-wardrobe": {
    words: {
      about: page(h2("Who we are"), p("Dovercourt is five people in a second-floor room with big windows. We started in 2017 with one good idea and we still work on it."), h2("How we work"), p("Small runs, chosen slowly. When something runs out we ask whether it deserves to come back."), h2("Looking after it"), p("If something we sold you lets you down, bring it back and we'll put it right.")),
      contact: page(h2("Ask us anything"), p("If you have an order number, have it ready. We answer on weekdays, usually the same day."), h2("Visit"), p("Come and see us Thursday to Saturday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days, free over $150, $12 below. To another country: five to eight working days, $18."), h2("Returns"), p("30 days from the day it arrives, unused, with any tags on. Print the label from your order email and drop it at any post office."), h2("Refunds"), p("We refund the card you paid with within three days of getting the parcel back.")),
    },
    about: { eyebrow: "", title: "Come and see", body: "We're open Thursday to Saturday, 11 to 6.", photo: "/starters/dovercourt/clear/suits-front.webp", alt: "A drawing of a person in mint green on a green tile", ctaText: "Contact and address", ctaUrl: "/page/contact" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "", newsletterHeading: "Hear about new things first", newsletterText: "About twice a month. Unsubscribe whenever you like." },
  },
  "starter-toolroom": {
    words: {
      about: page(p("Haddon is a small shop run by two people who met as neighbours. We offer what we would use ourselves, and stop when we no longer would."), h2("How we choose"), p("Everything gets a while with us first. About a third of what we try never makes it any further."), h2("Who we work with"), p("A few small suppliers, most of them close by. We see them often, so we know how things are made.")),
      contact: page(p("Tell us what you're looking for, or send a photo if something isn't right. We answer most messages the same day, except Saturdays, when we're busy in the shop."), h2("In January"), p("We take a short break, but we still answer messages.")),
      shipping: page(h2("Delivery"), p("Orders take two to four working days. Delivery is free over $75 and $10 below that."), h2("Returns"), p("You have 45 days to send back anything unused."), h2("Looking after it"), p("Bring it in on a Saturday if something needs a small repair, and we'll see what we can do while you wait.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/haddon/clear/repot.webp", alt: "A drawing of two hands repotting a plant", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Ask us something", subtitle: "", buttonLabel: "Send", map: { title: "Visit the shop", address: "12 Mill Street" } },
    services: [
      { name: "First visit", minutes: 30, price: 0, description: "Come and tell us what you need. No charge.", group: "Visits", photo: "/starters/haddon/clear/path.webp" },
      { name: "One to one", minutes: 60, price: 45, description: "An hour with one of us, on whatever you like.", group: "Visits", photo: "/starters/haddon/clear/repot.webp" },
      { name: "Saturday class", minutes: 120, price: 40, description: "A small group, with everything set out for you.", group: "Classes", photo: "/starters/haddon/clear/prune.webp", places: 8 },
      { name: "Home visit", minutes: 90, price: 70, description: "We come to you and look together.", group: "Visits", photo: "/starters/haddon/clear/weed.webp" },
    ],
    shopWords: { ...CALM_WORDS, footerHours: "Wednesday to Friday 10 to 5\nSaturday 9 to 4", catalogAllCategories: "All", footerAbout: "" },
  },
  "starter-commission": {
    words: {
      about: page(p("Rushton is three people and a lot of patience. We would rather do fewer things and do each one properly."), h2("How we work"), p("We listen first, then put a price and a plan in writing. Nothing starts until you're happy with both."), h2("What we turn down"), p("Anything we can't do well. There are people nearby who do it better, and we'll give you their numbers.")),
      contact: page(p("Send a photo and a few notes. We answer within two working days, usually with a question."), h2("When you visit"), p("Phone first on a weekday, or just drop in on a Saturday.")),
      shipping: page(h2("Delivery"), p("We bring it ourselves within 200 km for $80. Farther away we use a carrier and tell you the price before you pay."), h2("How long it takes"), p("Things ready now arrive within two weeks. Made to order takes six to ten, and the product page says which."), h2("Returns"), p("Things ready now can come back within 14 days. Something made for you can't, but we'll fix it if it isn't right.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/rushton/clear/maker.webp", alt: "A drawing of a person in an apron holding a thick board", ctaText: "Ask for a quote", ctaUrl: "/page/contact" },
    contact: { title: "Ask for a quote", subtitle: "", buttonLabel: "Send", map: { title: "Visit us", address: "12 Mill Street" } },
    shopWords: { ...CALM_WORDS, footerInviteHeading: "Come and see us on Saturdays", catalogAllCategories: "All", footerAbout: "" },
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
