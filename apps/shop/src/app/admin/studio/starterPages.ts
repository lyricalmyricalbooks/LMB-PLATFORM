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
export type StarterTeamMember = { name: string; bio: string };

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
};

const h2 = (t: string) => `<h2>${t}</h2>`;
const p = (t: string) => `<p>${t}</p>`;
const page = (...parts: string[]) => parts.join("");

/** Delivery words most product starters share, with their own free-delivery line. */
const shipping = (free: string, extra: string) => page(
  h2("Delivery"), p(`${free} Orders placed before 2 pm on a weekday leave the same day; anything later goes out the next morning.`),
  h2("How long it takes"), p("Two to four working days within Canada and four to eight to the United States. You get a tracking link as soon as the parcel leaves."),
  h2("Returns"), p(`You have 30 days to send back anything unused, in its original packaging. ${extra}`),
  h2("Damaged or missing parcels"), p("Write to us through the Contact page with your order number and a photo, and we'll send a replacement or a refund straight away."),
);

/** The few shop words that ship in capitals, typed calmly for the starter maker's websites. */
const CALM_WORDS = { addToBagLabel: "Add to bag", newsletterButton: "Sign up" };

export const STARTER_PAGES: Record<string, StarterPageSet> = {
  "juniper-slow-season": {
    words: {
      about: page(h2("A shop for the slow months"), p("We started with a market stall and a box of mugs from a friend's studio. Ten years on we still sell only what we would keep at home: wool, wax and stoneware made in small runs."), h2("Who makes it"), p("Six makers within a day's drive of the shop. We visit each studio, pay on time and order again when a run sells out, never a cheaper copy."), h2("Made to last"), p("Anything we sell, we will mend. Send it back with a note and we'll fix it or find someone who can.")),
      contact: page(h2("Write to us"), p("We answer every message within a day, Monday to Friday."), h2("For shops and studios"), p("We sell to a small number of shops each season. Tell us about yours and we'll send the wholesale list.")),
      shipping: shipping("Delivery is free on orders over $100, and $9 below that.", "We refund the price as soon as it reaches us; return postage is yours unless the piece arrived damaged."),
    },
    about: { eyebrow: "How we work", title: "Small runs, made near the shop", body: "Every candle, throw and mug comes from a maker we know by name. When a run is gone, it's gone until the next one.", photo: "/starters/slow-season/still-life.jpg", alt: "A mug, a candle and a folded throw on a wooden table", ctaText: "See the collection", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "Questions about an order, a piece or a gift: we reply within a day.", buttonLabel: "Send message" },
    // Figma's footer (2 December 2026): a "Visit" column and the shop's line in the bottom bar.
    shopWords: { footerExploreHeading: "Visit", footerConnectHeading: "Help", footerAbout: "Made for taking it slow.", footerCopyright: "\u00a9 {year} {name}" },
  },
  "juniper-catalogue": {
    words: {
      about: page(h2("A numbered catalogue"), p("We put out four catalogues a year, each a short list of paper, clay and cloth from small studios. Every piece is in stock when it's listed."), h2("How we choose"), p("We buy what we would use every day and nothing that needs explaining. Each catalogue keeps a few favourites and adds about a dozen new things."), h2("Where we are"), p("A small packing room and an office upstairs. Orders go out within two days, wrapped in paper we can recycle.")),
      contact: page(h2("Write to us"), p("Questions about an order or a piece in the catalogue: send a message and we reply within a day."), h2("For makers"), p("We look at new work twice a year, before each spring and autumn catalogue. Send a few photos and your prices.")),
      shipping: shipping("Delivery is free on orders over $90, and $8 below that.", "We refund the price as soon as it reaches us."),
    },
    about: { eyebrow: "Catalogue No. 14", title: "Chosen slowly, sent quickly", body: "Every piece in this catalogue is in stock and ships within two days, wrapped by hand.", photo: "/starters/catalogue/clay-vase.jpg", alt: "A clay vase on a pale table", ctaText: "Browse the catalogue", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "We reply within a day, Monday to Friday.", buttonLabel: "Send message" },
    // Figma's footer (2 December 2026): when the shop is open, then the links, then one line in the serif.
    shopWords: { footerLocation: "Toronto \u00b7 Open Saturdays, 11 to 5", footerAbout: "Things worth keeping, chosen one at a time." },
  },
  "aurel-editorial": {
    words: {
      about: page(p("Tobin is a shop on Queen Street East in Toronto. We make the bags in the back, and we buy the clothes and the pottery from people within an hour's drive."), h2("Why by colour"), p("People kept coming in and asking for 'something orange'. So we put the orange things together, and then the rest."), h2("How things are made"), p("The bags are cut and stitched by two of us. The knits and tees come from Montréal, and the mugs and vases from a pottery in Hamilton."), h2("Visit"), p("We're open Tuesday to Saturday, 11 to 6. The shelves change when something sells out.")),
      contact: page(p("We answer within one working day. For a repair, send a photo of the damage and we'll tell you what it costs before you post it."), h2("Come in"), p("Queen Street East, Toronto. Tuesday to Saturday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days in Canada and five to eight in the United States. It's free in Canada over $120 and $12 below that."), h2("Returns"), p("You have 30 days. Send it back unworn and we'll refund you the day it arrives."), h2("Repairs"), p("We mend our own bags. New stitching is free, and new hardware is $20.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/tobin/mini-bag-2.jpg", alt: "A hand lifting a small orange leather bag by its handle", ctaText: "Shop bags", ctaUrl: "/collections/bags" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "One email a month", newsletterText: "What's new, by colour. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-gallery": {
    words: {
      about: page(h2("Two potters, one kiln"), p("We throw plates, bowls and cups in a small studio and fire them in batches of about two hundred pieces. Each firing goes on sale on a Friday morning."), h2("Made to be used"), p("Everything is food safe, goes in the dishwasher and is meant for every day. Small marks from the kiln are part of each piece."), h2("When a firing sells out"), p("Join the letter and we'll tell you a week before the next one opens.")),
      contact: page(h2("Write to us"), p("Questions about a piece, an order or a custom set: we reply within two working days."), h2("Visit the studio"), p("Open on the first Saturday of each month, 10 to 4. Seconds are half price on those days."), h2("Restaurants and cafés"), p("We make sets for a few restaurants each year. Tell us how many pieces you need and when.")),
      shipping: shipping("Delivery is free on orders over $120, and $14 below that. Every piece is wrapped twice.", "If anything breaks in the post, send a photo and we'll make you another from the next firing."),
    },
    about: { eyebrow: "The studio", title: "Thrown, glazed and fired by hand", body: "We make in small batches, so no two plates are quite alike. That's the point.", photo: "/starters/gallery/breakfast.jpg", alt: "A breakfast table set with handmade plates and cups", ctaText: "See the latest firing", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "We reply within two working days.", buttonLabel: "Send message", map: { title: "Visit the studio", address: "Leslieville, Toronto" } },
    // Gallery's quiet shop page (2 December 2026): the first category chip in sentence case like the rest.
    shopWords: { catalogAllCategories: "All", cartUpsellHeading: "Goes well with it" },
  },
  "starter-warehouse": {
    words: {
      about: page(p("Northline makes plain sportswear in Hamilton, Ontario. We started because we wanted a hoodie without a name across the front, and couldn't find a good one."), h2("One factory"), p("Everything is sewn in one building on Barton Street by eighteen people. The cotton is knitted in Québec and the stretch cloth comes from Italy."), h2("What we don't do"), p("No logos on the outside, no sales, and no new colour every month. When a style works we keep making it."), h2("Try it on"), p("There's a small shop at the front of the factory, open Thursday to Saturday, 10 to 5.")),
      contact: page(p("Questions about a size or an order: we answer within one working day. For team orders of ten or more, tell us the sizes and the date you need them."), h2("The factory shop"), p("Barton Street East, Hamilton. Thursday to Saturday, 10 to 5.")),
      shipping: page(h2("Delivery"), p("Orders placed before 2 pm on a weekday leave the same day. It's free in Canada over $100 and $9 below that."), h2("Returns"), p("There's a prepaid label in the box. You have 60 days, as long as you haven't trained in it."), h2("Exchanges"), p("Email us the size you want and we'll send it before the first one comes back.")),
    },
    about: { eyebrow: "", title: "", body: "", photo: "/starters/northline/legs.jpg", alt: "Five people from the waist down in joggers, track pants and shorts", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "Hear when sizes are back", newsletterText: "Two or three emails a month. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-larder": {
    words: {
      about: page(h2("Delivery across the city"), p("Order by 8 pm and it arrives the next morning, still wrapped in paper. Prefer to collect it? Choose pick-up at checkout.")),
      contact: page(h2("Cafés and restaurants"), p("We bake for a few cafés nearby. Tell us what you need and how often, and we'll send a weekly list.")),
      box: page(h2("When it arrives"), p("Order by 8 pm and your box arrives the next morning between 7 and 10. Prefer to collect it? Choose pick-up at checkout and it's ready at the bakery from 7 am.")),
      shipping: page(h2("Delivery"), p("Order by 8 pm for delivery the next morning anywhere in the city. Delivery is $5, and free on orders over $40."), h2("Pick up"), p("Choose pick-up at checkout and collect from the bakery from 7 am the next day."), h2("Something not right?"), p("Write to us the same day with your order number and we'll replace it or refund it.")),
    },
    about: { eyebrow: "Baked at 4 am", title: "Everything by hand, every morning", body: "Sourdough, rye and a short list of pastries, baked before the city wakes up.", photo: "/starters/larder/baker.jpg", alt: "A baker shaping loaves on a floured table", ctaText: "See the larder", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "We reply the same day.", buttonLabel: "Send message", map: { title: "Visit the bakery", address: "Roncesvalles Avenue, Toronto" } },
    // Figma's footer card, thank-you page and sold-out box (starter playbook part 7, 1 December 2026).
    shopWords: {
      newsletterHeading: "Fresh from the oven, every Thursday",
      newsletterText: "One short email on Thursday morning: this week\u2019s bakes and what\u2019s back on the shelf.",
      newsletterPlaceholder: "Your email address",
      newsletterButton: "Join",
      footerExploreHeading: "Shop",
      coThanks: "Thank you",
      coOrderConfirmed: "Order confirmed",
      coContinue: "Keep shopping",
      navDropdownMoreHeading: "From the bakery",
      navDropdownFeatureCaption: "Fresh this week: {category}",
      navDropdownFeatureLink: "Shop {category}",
      alertHeading: "Back soon, fresh from the oven",
      alertButton: "Tell me",
      alertPlaceholder: "Your email address",
      alertSuccess: "Thanks. We\u2019ll write once, the morning it\u2019s back on the shelf.",
    },
    // The bakery's classes (Figma 76:825), shown when a Larder shop also takes bookings.
    services: [
      { name: "Sourdough morning", minutes: 180, price: 85, description: "Mix, shape and bake your own loaf, then take it home with a jar of our starter.", group: "Classes", photo: "/starters/larder/baker.jpg", places: 8 },
      { name: "Bread for beginners", minutes: 120, price: 60, description: "Three simple breads you can make on a weeknight, with coffee and something sweet.", group: "Classes", photo: "/starters/larder/sourdough-2.jpg", places: 10 },
      { name: "Cake tasting", minutes: 30, price: 0, description: "Try four cakes and plan a birthday or a wedding with one of our bakers.", group: "Tastings", photo: "/starters/larder/baking-chocolate.jpg" },
    ],
  },
  "starter-salon": {
    words: {
      about: page(h2("Four chairs and plenty of light"), p("We opened in 2019 in an old print shop with big windows. Tea is always on, nobody is rushed, and each stylist sees one client at a time."), h2("How a visit works"), p("Every appointment starts with a proper chat about what you want and how you wear your hair. Prices include a wash and finish."), h2("Products we use"), p("Gentle colour, salon-only care and refills, so less plastic leaves the studio.")),
      contact: page(h2("Write to us"), p("Questions about a service or a booking: we reply within a day."), h2("Opening times"), p("Tuesday to Friday, 9 am to 7 pm. Saturday, 9 am to 5 pm. Closed Sunday and Monday."), h2("Changing a booking"), p("You can change or cancel up to 24 hours before your visit from the link in your booking email.")),
      shipping: page(h2("Delivery"), p("Hair care orders go out within two working days by tracked post, and are free over $75. Or pick them up at your next visit."), h2("Returns"), p("Unopened products can be returned within 30 days. If something doesn't suit your hair, tell us at your next visit and we'll help you swap it.")),
    },
    about: { eyebrow: "The studio", title: "Good hair, no rush", body: "Cuts, colour and care in a bright studio. Every visit starts with a chat.", photo: "/starters/salon/about.jpg", alt: "Calm apothecary treatment room with linen drape and ceramic bowls", ctaText: "Book a time", ctaUrl: "/book" },
    contact: { title: "Send us a message", subtitle: "We reply within a day.", buttonLabel: "Send message", map: { title: "Find the studio", address: "Dundas Street West, Toronto" } },
    services: [
      { name: "Cut & finish", minutes: 60, price: 95, description: "Wash, cut and blow-dry with your stylist.", group: "Hair", photo: "/starters/salon/cut.jpg" },
      { name: "Restyle", minutes: 90, price: 130, description: "A bigger change, with time to talk it through first.", group: "Hair", photo: "/starters/salon/opening.jpg" },
      { name: "Curl cut", minutes: 75, price: 115, description: "Cut dry, curl by curl, then styled.", group: "Hair", photo: "/starters/salon/cut.jpg" },
      { name: "Blow-dry", minutes: 45, price: 55, description: "Wash and a smooth or bouncy finish.", group: "Hair", photo: "/starters/salon/opening.jpg" },
      { name: "Children's cut", minutes: 30, price: 45, description: "Ages 5 to 12, with a lot of patience.", group: "Hair", photo: "/starters/salon/cut.jpg" },
      { name: "Full colour", minutes: 120, price: 150, description: "All-over colour with a gloss, then a cut-in finish. Longer or thicker hair takes more time.", group: "Colour", photo: "/starters/salon/colour.jpg", priceShown: "from", longer: true },
      { name: "Gloss and tone", minutes: 45, price: 70, description: "Refreshes colour and shine between full colour visits.", group: "Colour", photo: "/starters/salon/colour.jpg" },
      { name: "Scalp ritual", minutes: 45, price: 75, description: "A slow scalp massage, a mask and a rinse, then a simple finish.", group: "Skin & scalp", photo: "/starters/salon/about.jpg" },
      { name: "Calming facial", minutes: 45, price: 85, description: "Cleanse, mask and a slow massage, with products chosen for your skin.", group: "Skin & scalp", photo: "/starters/salon/facial.jpg" },
      { name: "Gel manicure", minutes: 40, price: 45, description: "Shape, cuticle care and a gel colour that lasts two weeks.", group: "Nails", photo: "/starters/salon/manicure.jpg" },
      { name: "Hand ritual", minutes: 30, price: 35, description: "Soak, scrub and a warm hand massage, with or without polish.", group: "Nails", photo: "/starters/salon/manicure.jpg" },
    ],
    team: [
      { name: "Mara", bio: "Owner and colourist. Twenty years behind the chair and still loves a big change." },
      { name: "Theo", bio: "Precise cuts and short hair. Calm, quick and happy to talk you out of a fringe." },
      { name: "Ines", bio: "Facials and nails, Thursday to Saturday." },
    ],
  },
  "starter-workshop": {
    words: {
      about: page(h2("Classes for everyone"), p("Clayhouse is a small pottery studio with six wheels, two kilns and a long table for hand-building. Most people who come have never touched clay before."), h2("How classes work"), p("Eight people at most, with clay, tools, glazes and two firings included. Your finished pieces are ready to collect two weeks later."), h2("Who teaches"), p("Fifteen years at the wheel and ten teaching. Classes are slow, messy and full of laughing.")),
      contact: page(h2("Write to us"), p("Questions about a class, a gift or a private group: we reply within a day."), h2("Private groups"), p("Birthdays, teams and families: book the whole studio for up to ten people on a Sunday."), h2("Changing a booking"), p("Change or cancel up to 48 hours before your class from the link in your booking email.")),
      shipping: page(h2("Delivery"), p("Pottery is wrapped by hand and sent within three working days, free over $100. Or collect it from the studio during any class."), h2("Breakages"), p("If a piece arrives broken, send us a photo within a week and we'll make you a new one."), h2("Returns"), p("Pieces can be returned unused within 14 days. Class places can be moved up to 48 hours before.")),
    },
    about: { eyebrow: "The studio", title: "Six wheels and a long table", body: "Come for one evening or a whole term. We'll have the clay ready.", photo: "/starters/workshop/story.jpg", alt: "Freshly fired stoneware mugs and bowls on a kiln shelf", ctaText: "See the classes", ctaUrl: "/book" },
    contact: { title: "Send us a message", subtitle: "We reply within a day.", buttonLabel: "Send message", map: { title: "Find the studio", address: "Queen Street East, Toronto" } },
    services: [
      { name: "Saturday beginners' class", minutes: 120, price: 55, description: "Your first time on the wheel. You'll make two or three pieces to glaze next week.", group: "Classes", photo: "/starters/workshop/group.jpg", places: 8 },
      { name: "Hand-building evening", minutes: 180, price: 90, description: "Pinch, coil and slab a small set of bowls or a planter, no wheel needed.", group: "Classes", photo: "/starters/workshop/hand-building.jpg", places: 6 },
      { name: "Glazing session", minutes: 60, price: 25, description: "Glaze pieces from an earlier class, with help choosing colours.", group: "Classes", photo: "/starters/workshop/glazing.jpg", places: 6 },
      { name: "One-to-one wheel lesson", minutes: 60, price: 75, description: "An hour on the wheel with a teacher, at your own pace.", group: "One-to-one", photo: "/starters/workshop/wheel.jpg" },
    ],
    team: [
      { name: "Noor", bio: "Runs the studio and teaches most classes. Fifteen years at the wheel." },
      { name: "Sam", bio: "Teaches the hand-building evenings and looks after the kilns." },
    ],
  },
  "starter-expedition": {
    words: {
      about: page(h2("Made for bad weather"), p("Tarnfell makes packs, shells and layers for people who go out whatever the forecast says. We test everything on wet hills before it's sold."), h2("Fewer, better pieces"), p("We keep a range small enough to know well. A piece stays until we can make it better, and then the old one can still be repaired."), h2("Where it's made"), p("Our packs and shells are sewn by two family-run factories we've worked with since the start. Repairs are done in our own workshop.")),
      contact: page(h2("Talk to us"), p("Ask about sizes, repairs or an order. We answer within one working day."), h2("Try it on"), p("Our shop is open every day from 10 to 6, with every size on the rail and a rucksack fitter on weekends.")),
      shipping: page(h2("Delivery"), p("Two to four working days in Canada. Orders over $120 travel free, and smaller ones cost $9."), h2("Returns"), p("Send anything back within 60 days for free, even if you've worn it outside. Clean it first, and tell us what didn't work."), h2("Repairs"), p("Fill in the repair form, send the piece in, and we'll have it back to you in about ten days. Zips and seams are free for life.")),
    },
    about: { eyebrow: "The repair room", title: "We'd rather mend it", body: "Every zip, buckle and strap we use can be replaced.", photo: "/starters/tarnfell/repair.jpg", alt: "A technician mending an orange jacket at a sewing machine", ctaText: "Shop all gear", ctaUrl: "/collections/all" },
    contact: { title: "Send us a question", subtitle: "We answer within one working day.", buttonLabel: "Send", map: { title: "Visit the shop", address: "Banff, Alberta" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "First to know about new gear", newsletterText: "One email a month: new pieces, repair tips and early access.", newsletterButton: "Sign up", footerAbout: "Packs, shells and layers, repaired for as long as you own them." },
  },
  "starter-ritual": {
    words: {
      about: page(p("Carlaw is a make-up shop on Carlaw Avenue in Toronto. Three of us choose the shades, a lab in Markham makes them, and we pack every order in the back room."), h2("Short range, on purpose"), p("We sell fifteen things. When a shade stops selling we stop making it, and we say so on the product page a month before."), h2("What's in it"), p("Every product page lists the ingredients in full. Nothing is tested on animals, and nothing for the face has added fragrance."), h2("Visit"), p("The shop is open Wednesday to Sunday, 11 to 6. You can try everything, and we'll match your foundation by the window.")),
      contact: page(p("For a shade match, send a photo taken by a window with no make-up on. We answer within one working day."), h2("Visit"), p("Carlaw Avenue, Toronto. Wednesday to Sunday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Two to four working days in Canada and five to eight in the United States. It's free in Canada over $50 and $8 below that."), h2("Returns"), p("You have 30 days, and you can return something you've opened once. Email us and we'll send a label."), h2("Broken in the post"), p("Powders sometimes crack. Send a photo within a week and we'll post another the same day.")),
    },
    about: { eyebrow: "", title: "Shop by what it's for", body: "", photo: "/starters/carlaw/shades.jpg", alt: "Broken powders, blushes and eyeshadows scattered on peach paper", ctaText: "Shop everything", ctaUrl: "/collections/all" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", newsletterHeading: "New shades first", newsletterText: "About once a month. Unsubscribe whenever you like.", footerAbout: "" },
  },
  "starter-residence": {
    words: {
      about: page(h2("Rooms people live in"), p("Halden Row makes sofas, tables and lights for houses with children, dogs and long dinners. If it can't take daily life, we don't sell it."), h2("How it's made"), p("Frames are solid wood, joined and glued. Covers come off for cleaning, and we keep every fabric so you can order a new one years later."), h2("Two showrooms"), p("Everything on this website is on show in Toronto and Montréal. Come and sit on it.")),
      contact: page(h2("Talk to the showroom"), p("Ask for samples, send us your measurements, or tell us about the room. We answer within one working day."), h2("Visit"), p("Open every day from 10 to 6. You don't need an appointment.")),
      shipping: page(h2("Delivery"), p("Small pieces cost $15 and leave within a week. Furniture is carried into the room you want for $120, with the packaging taken away."), h2("Made for you"), p("Sofas, tables and benches take about six weeks. We call to agree a day before we set off."), h2("Returns"), p("Keep it for 60 nights. If it isn't right, we'll collect it and refund the price of the piece.")),
    },
    about: { eyebrow: "The showrooms", title: "Come and sit on it", body: "Two showrooms, open every day.", photo: "/starters/halden-row/showroom.jpg", alt: "A bright showroom with furniture in small groups", ctaText: "Find a showroom", ctaUrl: "/page/contact" },
    contact: { title: "Tell us about the room", subtitle: "Rough sizes and a photo help. We answer within one working day.", buttonLabel: "Send", map: { title: "The Toronto showroom", address: "Toronto, Ontario" } },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "Everything", footerAbout: "Furniture, lights and textiles for rooms that get used." },
  },
  "starter-wardrobe": {
    words: {
      about: page(h2("Who we are"), p("Dovercourt is five people in a second-floor studio above a hardware shop in Toronto. We started in 2017 with one blazer and still make it."), h2("Where the clothes are made"), p("Tailoring is sewn in Toronto. The seamless pieces are knitted in Granby, Quebec, and the cotton knits in Porto."), h2("Repairs"), p("Bring or post anything back to us with a hole or a lost button. We'll fix it for the cost of the postage.")),
      contact: page(h2("Questions about an order"), p("Have your order number ready, it's in your confirmation email. We answer on weekdays, usually the same day."), h2("Visit the studio"), p("You can try everything on. We're open Thursday to Saturday, 11 to 6.")),
      shipping: page(h2("Delivery"), p("Canada: two to four working days, free over $150, $12 below. United States: five to eight working days, $18."), h2("Returns"), p("30 days from the day it arrives, unworn, with the tag on. Print the label from your order email and drop it at any post office."), h2("Refunds"), p("We refund the card you paid with within three days of getting the parcel back.")),
    },
    about: { eyebrow: "", title: "Try it on", body: "The studio is open Thursday to Saturday, 11 to 6.", photo: "/starters/dovercourt/suits-front.jpg", alt: "A woman standing in a white suit with another sitting in front of her in a mint green suit", ctaText: "Contact and address", ctaUrl: "/page/contact" },
    contact: { title: "Send us a message", subtitle: "", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All", footerAbout: "Clothing made in Toronto, Granby and Porto.", newsletterHeading: "Hear about new clothes first", newsletterText: "About twice a month. Unsubscribe whenever you like." },
  },
  "starter-toolroom": {
    words: {
      about: page(h2("Tools for people who use them"), p("Kilnforth makes and sells tools for workshops, sites and benches. Everything runs on one battery, so you buy it once."), h2("A month on our bench"), p("Every tool spends a month in our own workshop before we sell it. If it annoys us, it goes back."), h2("Made to be mended"), p("Each part has a number and can be bought on its own, for at least ten years after we stop making the tool.")),
      contact: page(h2("Ask the workshop"), p("Need a part, a price for a team, or help choosing? Write to us and someone who uses the tools will answer, usually the same day.")),
      shipping: page(h2("Delivery"), p("Order by 3 pm on a weekday and it leaves that afternoon. Most of Canada takes two to three days. Orders over $100 travel free, and smaller ones cost $10."), h2("Returns"), p("Send a tool back within 60 days, even if you've used it. Put it in its box and tell us what was wrong."), h2("Five years covered"), p("If a tool fails in normal use within five years, we'll mend it or send another.")),
    },
    about: { eyebrow: "The workshop", title: "We use what we sell", body: "Every tool spends a month on our own bench first.", photo: "/starters/kilnforth/bench.jpg", alt: "A tidy workbench with tools on the wall", ctaText: "Ask us something", ctaUrl: "/page/contact" },
    contact: { title: "Ask the workshop", subtitle: "We usually answer the same day.", buttonLabel: "Send" },
    shopWords: { ...CALM_WORDS, catalogAllCategories: "All tools", footerAbout: "Tools that share a battery, and parts for all of them." },
  },
  "starter-commission": {
    words: {
      about: page(h2("A joinery workshop"), p("Two of us make chairs, tables and shelves in solid oak, ash and walnut, to the measurements of the room they're going into."), h2("How we build"), p("Traditional joints, pegged and glued, finished in hard wax oil. Nothing is screwed together that could be joined instead."), h2("Built to be handed on"), p("Every piece comes with a care card, and we'll refinish it for free in its first ten years.")),
      contact: page(h2("Start an enquiry"), p("Send a few photos of the room, rough sizes and a budget, and we'll reply within two working days."), h2("Visit the workshop"), p("By appointment on weekdays. Come and see the wood and finishes before you decide.")),
      shipping: page(h2("Delivery"), p("We deliver and set up every piece ourselves within 200 km of the workshop. Delivery is free within 50 km and at cost beyond that."), h2("How long it takes"), p("Pieces made to order take six to ten weeks. Pieces in stock are delivered within two weeks."), h2("Returns"), p("Pieces in stock can be returned within 14 days. Made-to-order pieces can't be returned, but we'll fix anything that isn't right.")),
    },
    about: { eyebrow: "The workshop", title: "Built for one room", body: "We draw every piece for the room it's going into, then make it by hand in about eight weeks.", photo: "/starters/commission/about.jpg", alt: "Walnut and oak workbench with hand planes and chisels under an amber task lamp", ctaText: "Start an enquiry", ctaUrl: "/page/contact" },
    contact: { title: "Tell us about your project", subtitle: "Photos, sizes and a budget help. We reply within two working days.", buttonLabel: "Send enquiry" },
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
        sections: { ...starterPageSections(look.id, calm), ...(content.sections || {}) },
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
    starterTeam: team.map((t, i) => ({ id: `starter-team-${i + 1}`, name: t.name, bio: t.bio, serviceIds: [], days: [[2, 3, 4, 5], [3, 4, 5, 6], [1, 2, 4]][i % 3] })),
  };
}
