// Every feature a shop can have, in one list (24 December 2026, Julian: "build on/off switches for all features in the
// control room"). The control room's Features page draws it, services/featureRollout.js decides who has each, and the
// shop reads what it is told (apps/shop/src/shared/featureSwitches.ts, kept in step by control-room/features.test.js).
//
//   how "desk"  the shop's own switch in platform/features: Bookings (bookingsBeta.js) and the six ways (waysBeta.js)
//       "ask"   the platform is asked each time the shop calls (services/featureRollout.js `offered`)
//       "list"  the shop is sent the ids that are off for it: platform/features.off and settings/website.featuresOff
//       "own"   a setting of the platform's own (services/settings.js), not a shop's
//   asked       a "list" feature a shop only has once it is told so (platform/features.on), so a new one can start with
//               nobody and stay hidden in every shop until the control room turns it on
//   starts      who has it until the control room says otherwise (off, test, canary or all)
//   keeps       the owner keeps the feature's page while it is off, for what customers already have
//   needs       another feature it can't work without
//   gone        what happens when it goes, when it isn't "it leaves the shop's menu and website"
//
// A new feature gets a line here, and its readers in services/featureRollout.test.js or apps/shop's featureSwitches
// test, or the checks fail. Turning one off never deletes anything.

const NOTHING_LOST = "Everything made with it is kept, and comes back when you turn it on.";
const f = (id, name, line, icon, kept, more = {}) => ({ id, name, line, icon, kept: kept || NOTHING_LOST, how: "list", starts: "all", ...more });
const desk = { how: "desk", starts: "test", keeps: true };
const way = { ...desk, before: "ways-to-sell" };
const ask = (flag, starts = "test") => ({ how: "ask", flag, starts });
const fresh = (starts, more = {}) => ({ asked: true, starts, gone: "Shops go back to how they start today.", ...more });
const own = (setting) => ({ how: "own", setting });

export const FEATURE_GROUPS = Object.freeze([
  { name: "Ways to sell", tint: "apricot", features: [
    f("bookings", "Bookings", "Customers book a time.", "calendar", "Times already booked stay booked, and the owner still sees them.", desk),
    f("events", "Events and tickets", "Sell places at a reading or a workshop.", "flag", "Tickets already sold still work, and the owner can still check people in.", way),
    f("classes", "Classes", "A weekly timetable people join.", "people", "People already in a class keep their place.", way),
    f("digital", "Digital goods", "Downloads, audio and video.", "file", "Everyone who bought a file can still download it.", { ...way, keeps: false }),
    f("giving", "Donations", "Gifts and tips from a support page.", "heart", "Monthly gifts already running keep going until the giver stops them.", way),
    f("memberships", "Memberships", "People pay every month to belong.", "card", "People already paying keep their boxes and posts until they leave. The owner still sees them.", way),
    f("rentals", "Rentals", "Rent things by the hour or the day.", "key", "Rentals already paid for can still be picked up and brought back.", way),
    f("repeats", "Repeat deliveries", "The same order, every week or month.", "refresh", "Repeats customers already have keep going until they stop them.", { keeps: true }),
    f("trade", "Trade accounts", "Other shops buy at trade prices.", "shops", "Trade shops are kept. They pay the normal price until it is back on."),
    f("countries", "Prices by country", "Set prices in dollars, euros or pounds.", "globe", "The prices they set are kept. Shoppers pay the home price at the day’s rate."),
    f("giftcards", "Gift cards", "Bought online, spent like money.", "gift", "Cards already bought can still be spent, always.", { keeps: true }),
    f("paylinks", "Payment links", "An order the owner makes and sends.", "link", "Links already sent can still be paid."),
    f("invoicelinks", "Pay links on invoices", "A Stripe pay link on each invoice.", "card", "Links already sent can still be paid, and mark their invoice paid."),
    f("till", "Fair till", "Sell at a market, even with no signal.", "phone", "Sales already rung up still reach the books."),
  ] },
  { name: "Products and website", tint: "sky", features: [
    f("collections", "Collections", "Extra groups of products.", "grid"),
    f("filters", "Shopper filters", "Narrow the shop by size, colour or price.", "list"),
    f("launches", "Launches and early access", "A waitlist, then best customers first.", "clock", "People on a waitlist stay on it, and nobody is emailed while it is off."),
    f("reviews", "Reviews", "Stars, words and photos from buyers.", "chat"),
    f("blog", "Blog", "Posts, with comments if they want.", "pencil"),
    f("accounts", "Customer accounts", "Sign in to see orders and addresses.", "lock", "Orders and addresses are kept. People can still follow an order from its email."),
    f("questions", "Checkout questions", "Ask for a delivery day or a name to engrave.", "text"),
    f("pickthree", "Pick any three", "A set price for a mix of products.", "box"),
    f("trywebsites", "Live websites in the list", "Scroll, open and compare them without leaving.", "grid", "Owners choose from pictures again. Their website and draft stay as they are.", { gone: "Shops see pictures of the websites, and each opens on its own page." }),
    f("newmenus", "New lists and calendars", "One clear look for lists, menus and dates.", "list", "The menus from before, and the browser’s own lists and calendars, show again. Nothing anyone saved changes.", { starts: "off", asked: true }),
    f("newshipping", "New shipping pages", "Prices by place, and one page to make a profile.", "truck", "Owners go back to the earlier pages. Every price and place they saved stays.", { starts: "off", asked: true }),
    f("wallview", "See it on your wall", "A print at its real size, on a shopper’s wall.", "image", "The button leaves every product page. The sizes owners filled in are kept.", { starts: "off", asked: true }),
    f("shopcard", "Shop card", "A card on their phone, scanned at the till.", "card", "The card leaves customers’ accounts and the till. Every card made is kept.", { starts: "off", asked: true }),
    f("starterproducts", "Starting with no products", "Samples in the designer, bigger cards when few.", "box", "Samples were never in a shop. Products added from the designer stay."),
    f("openingday", "Opening day look", "Wrapped things until a shop has products.", "box", "Products, words and pictures the shop made stay as they are."),
    f("wishlist", "Wishlist", "Shoppers keep things for later.", "heart"),
    f("backinstock", "Back in stock emails", "Tell people when it returns.", "bell", "The names already waiting are kept."),
    f("nearyou", "In stock near you", "Google shows people nearby what is on the shelf.", "pin", "", { needs: "google" }),
    f("domains", "Own web addresses", "A web address of their own.", "globe", "Addresses already connected keep working. Nobody new can connect one.", ask("custom-domains", "all")),
    f("languages", "More languages", "Read the shop in Spanish, French or German.", "text", "The words they wrote are kept. A shop already in English and French stays that way."),
  ] },
  { name: "Marketing", tint: "lilac", features: [
    f("discounts", "Discounts", "Codes and automatic offers.", "tag", "Codes stop working at checkout. Orders already paid stay as they are."),
    f("newsletter", "Newsletter", "Write to everyone who asked for news.", "mail", "The reader list is kept, and people can still leave it."),
    f("writeall", "Write to everyone coming", "One message to a class, an event or a member.", "mail", "Messages already sent stay on the record."),
    f("friend", "Tell a friend", "Share a link, earn a gift card.", "people", "Gift cards already earned can still be spent."),
    f("points", "Points and birthday treats", "Money off for customers who come back.", "spark", "The points people have are kept. Rewards already sent can still be spent."),
    f("bringback", "Bring people back", "Emails about a bag left behind.", "cart"),
    f("welcome", "Welcome offer", "Something off the first order.", "gift", "Codes already sent still work until they run out.", { needs: "newsletter" }),
    f("linkpage", "Link page", "One page for the link in their bio.", "link", "What is on the page is kept. Anyone who opens it lands on the shop."),
    f("campaign", "Campaign links", "A QR code for each poster or parcel.", "link", "Codes already printed still open the shop."),
    f("social", "Social posts", "Post a product now or later.", "image", "Posts waiting to go out are held."),
    f("ads", "Ads", "Advertise products on the places they connect.", "target", "Ads already running keep going until the shop ends them.", { keeps: true }),
    f("channels", "Sales channels", "Google, Instagram, eBay, Amazon and more.", "chart", "Products already listed there stay listed, and orders from there still arrive. The page to add more goes."),
    f("searchcheck", "SEO page", "What Google sees, and what is missing.", "search"),
    f("onesearch", "SEO on one page", "Google's figures and what to fix, together.", "search", "The figures keep being counted. SEO goes back to its two smaller views.", { needs: "searchcheck" }),
    f("searchsales", "What Google brings in", "Sales by page, and who is new.", "search", "Nothing is lost: it is worked out again from their orders when it comes back.", { needs: "onesearch" }),
    f("searchtable", "Faster SEO fixing", "One table of titles, and a monthly email.", "search", "Words already saved stay on their pages.", { needs: "onesearch" }),
    f("searchfind", "Can Google find you?", "Pages left out, and links that lead nowhere.", "search", "Google isn't asked about their pages any more. Old links already sent somewhere keep working.", { needs: "onesearch" }),
  ] },
  { name: "Stock and money", tint: "mint", features: [
    f("stockists", "Stockists", "Shops holding their stock, and what they owe.", "shop", "What each stockist holds and owes is kept."),
    f("invoices", "Invoices and quotes", "Send, chase and mark paid.", "file", "Invoices already sent can still be paid."),
    f("suppliers", "Orders to suppliers", "Buy more before it runs out.", "truck"),
    f("tax", "Tax and bookkeeping", "Costs, receipts, tax and reports.", "chart", "Every figure is kept, and sales keep being counted."),
    f("reports", "Reports and notes", "Their own sales reports, and notes on days.", "list", "Reports and notes already made are kept."),
    f("insights", "Fuller analytics", "Sales, customers and why sales moved.", "chart", "The figures keep being counted. The simpler page shows instead."),
    f("shares", "Shares and royalties", "What each maker earned.", "people", "What makers are owed is kept.", { needs: "tax" }),
    f("receiptmail", "Receipts by email", "Forward a receipt, and it is filed.", "mail", "Receipts already filed stay. A shop with its address already open keeps it.", { ...ask("receipt-mail"), needs: "tax" }),
    f("receiptfinder", "Receipt finder", "A year of emailed receipts, read and sorted.", "search", "Owners go back to forwarding receipts one at a time. Costs already added, and receipts still waiting, stay.", { starts: "off", asked: true, needs: "receiptmail", gone: "Expenses shows the smaller Receipts by email window again." }),
    f("bank", "Bank feed", "Bank lines arrive by themselves.", "card", "A shop already paying for it keeps it. Nobody new can add it.", { ...ask("bank-feed"), needs: "tax" }),
    f("sheet", "Sales spreadsheet", "A copy in their own Google Drive.", "grid"),
  ] },
  { name: "Helpers and connections", tint: "apricot", features: [
    f("helper", "Shop helper", "Their own AI helper, billed at cost.", "spark", "Nothing is asked and nothing is spent. Old chats are kept.", ask("shop-helper")),
    f("rules", "Rules", "When this happens, do that.", "tool"),
    f("texts", "Text reminders", "A text before a booking.", "chat", "Email reminders still go.", { ...ask("sms-reminders"), needs: "bookings" }),
    f("apps", "App store", "Connect other companies’ apps.", "link", "Apps already connected keep working. Nobody new can connect one."),
    f("applog", "What each app got", "The orders an app got, and send again.", "list", "Apps keep sending as before. Their pages show only a count again.", { needs: "apps" }),
    f("google", "Google extras", "Analytics, listings and search figures.", "globe"),
  ] },
  // Starting a shop (27 December 2026, Julian's approved design). The first one turns the rest on and off with it.
  { name: "Starting a shop", tint: "mint", features: [
    f("newstart", "New way to start a shop", "Three questions, then a Home that leads the way.", "flag", "Everything an owner has added stays. Only the way there changes.", fresh("off")),
    f("startsite", "A website from the start", "One that fits goes on by itself.", "globe", "The website a shop has on stays on.", fresh("all", { needs: "newstart", gone: "New shops choose a website on Home." })),
    f("drawings", "A drawing for now", "Holds a product’s place until it has a photo.", "image", "Products already showing a drawing keep it.", fresh("all", { needs: "newstart", gone: "A first product needs a photo again." })),
    f("firstweek", "First week on Home", "One small job at a time once a shop opens.", "calendar", "What an owner has ticked is kept.", fresh("all", { needs: "newstart", gone: "Home shows the everyday page from the first day." })),
    f("cardsmail", "Cards work email", "An email the moment a shop can take cards.", "mail", "Emails already sent stay on the record.", fresh("all", { needs: "newstart", gone: "No email is sent. The shop’s Home still says it." })),
  ] },
  { name: "Colophon itself", tint: "sky", features: [
    f("signup", "Open sign-up", "Anyone can start a shop without an invite.", "plus", "People you invited can still start one.", own("signupOpen")),
    f("services", "Services shops", "Salons, studios and lessons can sign up.", "calendar", "Services shops already made stay as they are.", own("servicesShops")),
    f("payg", "Pay as you sell", "A share of each sale in place of the fee.", "chart", "A shop already on it keeps its terms.", own("payAsYouSell.on")),
    f("refer", "Refer a shop", "Both shops get a free month.", "gift", "Free months already earned are kept.", own("referrals.on")),
    f("trialbill", "Bill estimate in the trial email", "What a month would cost, before the trial ends.", "mail", "The email still goes, without the estimate.", own("trialEstimate")),
    f("helppages", "Help pages you write", "Your answers, in every shop’s Help.", "text", "Every page you wrote is kept. Shops see only the help that comes with Colophon.", own("helpPages")),
  ] },
].map((g) => Object.freeze({ ...g, features: Object.freeze(g.features.map((x) => Object.freeze({ ...x, group: g.name, tint: g.tint }))) })));

export const FEATURES = Object.freeze(FEATURE_GROUPS.flatMap((g) => g.features));
const byId = new Map(FEATURES.map((x) => [x.id, x]));
/** One feature, or null. */
export const featureOf = (id) => byId.get(id) ?? null;
/** The features a shop can have (everything but the platform's own settings). */
export const SHOP_FEATURES = Object.freeze(FEATURES.filter((x) => x.how !== "own"));
/** The features a shop is told about by id. */
export const LISTED_FEATURES = Object.freeze(FEATURES.filter((x) => x.how === "list"));
/** The name a feature's choice is saved under: the older flags keep theirs. */
export const flagIdOf = (feature) => feature.flag ?? feature.id;
