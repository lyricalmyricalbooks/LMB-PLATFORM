// What each admin page is for, in plain words, and the parts worth pointing at (Julian, 18 November 2026: "the
// question mark should actually help explain what is on the page, even give a tour of features on the page").
//
// Keys are the page the "?" sits on: a page id (`orders`), `settings/<page>` or `stockroom/<page>` (pageHelp.ts
// `pageHelpKey`). Words are written for a bookshop; every other shop reads them through the admin's word swap
// (`useShopWords`), so write "book" where a product shop should read "product". A part marked `booksOnly` shows only
// in a shop that sells books.
//
// `at` says where a part is on the page, first match wins: a word or two the page shows (a heading, a tab, a button,
// a column) or `$` and a CSS selector. A part not on screen is still listed, it just has no tour stop. Keep each
// `text` to one short sentence (pageHelp.test.ts checks lengths and that every page in the menu has an entry).

export interface HelpPart {
  title: string;
  text: string;
  /** The words for a shop that sells books, when they differ from `text`. */
  books?: string;
  at?: string[];
  /** Only in a shop that sells books (artists, ISBNs). */
  booksOnly?: boolean;
}

export interface PageHelpEntry {
  /** One or two sentences: what the page is for. */
  intro: string;
  books?: string;
  parts: HelpPart[];
}

const TABS = "$[role=tablist]";
const TABLE = "$table";

/** Bookkeeping's pills share one title; each still explains itself. */
const BOOKKEEPING_INTRO = "Bookkeeping is the record of money in and out. Each pill along the top is one job.";

export const PAGE_HELP: Record<string, PageHelpEntry> = {
  // ── Website ──
  overview: {
    intro: "Your day at a glance: what needs you first, then how the shop is doing.",
    parts: [
      { title: "What needs you", text: "The big tile is the most urgent thing. Do it and the next one takes its place.", at: ["$.rp-page-body .rp-hl-big", "To pack and send", "All caught up"] },
      { title: "Last 7 days", text: "What came in this week. Analytics has the rest.", at: ["Last 7 days"] },
      { title: "Also needs you", text: "Smaller things that wait, like payments to chase.", at: ["Also needs you"] },
      { title: "Running out", text: "What to order again soon.", at: ["Running out"] },
      { title: "Make something new", text: "Start a product, an order or a discount from here.", at: ["$[aria-label='Make something new']"] },
    ],
  },
  helper: {
    intro: "Ask for a change or add a photo. Nothing happens to your shop until you say yes.",
    parts: [
      { title: "Ask", text: "Say what you want in your own words, like a sale or a new price.", at: ["$.hp-composer"] },
      { title: "Photos and files", text: "Drop in a receipt, a bill, a packing slip, photos or a spreadsheet. It goes to the right place.", at: ["$.hp-composer"] },
      { title: "Things I can do", text: "Pick one to start. You check it before anything changes.", at: ["Things I can do"] },
      { title: "Activity", text: "See what was asked, who said yes, and undo it.", at: ["Activity"] },
    ],
  },
  alerts: {
    intro: "Anything in your shop that needs you, most urgent first. When nothing does, it says All clear.",
    parts: [
      { title: "The list", text: "What's wrong, the orders, emails or products behind it, and a button that takes you to the fix.", at: ["All clear", "$.rp-alerts-page"] },
      { title: "Hide an alert", text: "It hides on every device, a day for urgent ones and a week for others. Show now brings it back sooner." },
      { title: "What gets checked", text: "Payments, orders, stock, emails, backups and your website, and how each one is doing.", at: ["What gets checked"] },
      { title: "The count in the top bar", text: "The number beside the bell is how many alerts are waiting, on every page.", at: ["$.rp-alerts-pill"] },
    ],
  },
  analytics: {
    intro: "How your shop is doing, what moved it, and what to do next, for the dates you pick.",
    parts: [
      { title: "Pages", text: "Sales, Traffic, Books, Customers and Checkout each look at one side of your shop.", at: ["$.rp-page-tabs", "Overview"] },
      { title: "Dates", text: "Pick today, a month, a year or your own dates, and what to compare them with. Every figure follows.", at: ["$.rp-an-bar"] },
      { title: "The chart", text: "Press a figure to draw it. Below it: what moved your sales, and what is worth doing next.", at: ["$.an-main", "$.rp-board"] },
      { title: "More", text: "Fetch the latest figures, or download who came back and profit by product.", at: ["More"] },
      { title: "Your reports and Notes", text: "Build a report from a sentence, or note a busy day. Turn them on in Settings, Extra features.", at: ["Your reports"] },
    ],
  },
  orders: {
    intro: "Every order from your website. Open one to check the payment, pack it, print a label and mark it shipped.",
    parts: [
      { title: "The order list", text: "Newest first. The bar shows how far each order has got. Tick several to pack them together.", at: ["$.od-list", TABLE] },
      { title: "Create order", text: "Take an order by phone or email and send the customer a payment link.", at: ["Create order"] },
      { title: "Export CSV", text: "Under More. Download your orders as a spreadsheet.", at: ["Export CSV", "More"] },
    ],
  },
  sales: {
    intro: "Every sale in one list: website orders beside fairs, stockists and sales you typed in, counted once.",
    parts: [
      { title: "Where and When", text: "Pick where it sold and the dates. Where shows how many sales each place had.", at: ['$button[aria-label="Where"]', '$button[aria-label="When"]'] },
      { title: "Figures", text: "Your takings, where they came from and what sold best.", at: ["$.rp-board"] },
      { title: "The list", text: "Click a sale: a website order opens its order, any other opens its record to change.", at: [TABLE] },
      { title: "Download", text: "Save the list as a spreadsheet, in More.", at: ["More"] },
    ],
  },
  reorder: {
    intro: "Books about to run out, most urgent first, with how many to order or reprint.",
    books: "Titles about to run out, most urgent first, with how many copies to reprint.",
    parts: [
      { title: "Suggestions", text: "Worked out from how fast each one sells and how many you have.", at: ["$.rp-board"] },
      { title: "Weeks left", text: "How long your stock lasts at today's pace.", at: ["Weeks left"] },
      { title: "To order", text: "A suggested amount to order. Change it to suit you.", at: ["To order"] },
      { title: "Download", text: "Send the list to your printer or supplier as a spreadsheet. It's in More.", at: ["Download", "More"] },
    ],
  },
  repeats: {
    intro: "People who get something again and again. Each delivery is charged by itself and lands in Orders like any other.",
    parts: [
      { title: "Next 7 days", text: "What to pack each day. On the day, the orders are made at seven in the morning.", at: ["Next 7 days"] },
      { title: "Card didn't go through", text: "We write to them and try again a few times. After that it waits for a new card.", at: ["Card didn't go through"] },
      { title: "Each person", text: "The dots show how many went out and when the next one goes. More lets you skip, pause or stop it.", at: ["$.rd-rows"] },
      { title: "Turning it on", text: "Open a product and switch on repeat deliveries. Shoppers then choose how often.", at: ["Choose a product"] },
    ],
  },
  customers: {
    intro: "Everyone who buys from you: what they spent, when they last ordered, and who to win back.",
    parts: [
      { title: "At the top", text: "Who buys the most, how many come back, and who has gone quiet.", at: ["Your best customers", "First order or back again"] },
      { title: "Groups", text: "New, came back, best and drifting away. Tap one to see just them.", at: ["Drifting away", TABS] },
      { title: "Search and sort", text: "Find someone by name or email, or sort by what they spent.", at: ["$input[type=search]", "Search customers"] },
      { title: "Bring customers over", text: "Moving from another shop system? Bring your list with you. It's in More.", at: ["Bring customers over", "More"] },
    ],
  },
  languages: {
    intro: "Let people read your shop in another language. You write your own words; the shop knows the rest.",
    parts: [
      { title: "A language", text: "How much you've written so far. Press it to see what's left.", at: ["$.lw-tile"] },
      { title: "On and off", text: "On puts it on your website, with a menu to choose. Off keeps your words.", at: ["$.lw-tile .rp-fk-switch"] },
      { title: "Still to write", text: "Your products, pages and headings. Press one to write it beside the original.", at: ["$.lw-list"] },
      { title: "Done for you", text: "Buttons, checkout and order emails already speak each language.", at: ["$.lw-ready"] },
    ],
  },
  countries: {
    intro: "What people pay when they shop in US dollars, euros or pounds. You always get your own money.",
    parts: [
      { title: "Home", text: "The prices you type on each product. Every other price starts from these.", at: ["$.cp-home"] },
      { title: "A country", text: "Ask a little more or less, round the price, or type your own for one product.", at: ["$.cp-country", "$.cp-first"] },
      { title: "On and off", text: "Off keeps your prices for later. Shoppers go back to the day's exchange rate.", at: ["$.cp-country .rp-fk-switch"] },
      { title: "Everywhere else", text: "Your home prices, changed into their money at the day's rate.", at: ["$.cp-rest"] },
    ],
  },
  shopCard: {
    intro: "A card customers open on their phone. Scan it at the till and the sale is theirs.",
    parts: [
      { title: "Who has it", text: "How many customers have the card. Switch it off here and everyone's is kept for later.", at: ["$.sc-main"] },
      { title: "Scanned at the counter", text: "Sales this month where you scanned a card first.", at: ["Scanned at the counter"] },
      { title: "How it looks", text: "The colour, the picture and what it shows. Changes reach every card straight away.", at: ["$.sc-look"] },
    ],
  },
  points: {
    intro: "Customers earn points when they buy. Enough points turn into money off, sent to them by email.",
    parts: [
      { title: "The way to a reward", text: "What they spend, and what they get for it. Change sets both.", at: ["$.pp-path"] },
      { title: "A birthday treat", text: "Money off once a year, for customers who add their day to their account.", at: ["$.pp-bday"] },
      { title: "Bonus weeks", text: "Pick a quiet week when points count double or triple.", at: ["Double points", "Triple points"] },
      { title: "Closest to a reward", text: "Who is nearly there. Tap someone to see their card, or to add points by hand.", at: ["$.pp-list"] },
    ],
  },
  trade: {
    intro: "Shops that resell what you make. They sign in on your website, see your trade prices and order many things at once.",
    parts: [
      { title: "Your trade prices", text: "How much comes off your normal price, and what more they save when they buy a lot of one thing.", at: ["Your trade prices"] },
      { title: "Smallest order", text: "What the first order must come to, and every one after.", at: ["Smallest order"] },
      { title: "Asked to join", text: "Shops can ask from your website. Say yes and we email them where to order.", at: ["Asked to join", "$.ta-rows"] },
      { title: "Each shop", text: "More lets you change how they pay, pause them or take them off.", at: ["$.ta-rows"] },
    ],
  },
  inventory: {
    intro: "How many of each book you have, what's running low, and quick fixes to a count.",
    books: "How many copies of each title you have, what's running low, and quick fixes to a count.",
    parts: [
      { title: "On hand", text: "The count right now. Use − and + to fix it, and say why.", at: ["On hand"] },
      { title: "Should last", text: "How long stock lasts at the pace it sells.", at: ["Should last"] },
      { title: "Receive stock", text: "A delivery arrived? More › Receive stock adds it so the counts go up.", at: ["More"] },
      { title: "Count stock", text: "Walk the shelves and type what's there; we show what changed.", at: ["Count stock"] },
    ],
  },
  catalog: {
    intro: "Every book in your shop. Add one, change its price or photos, and publish it when it's ready.",
    parts: [
      { title: "Add book", text: "Start a new book. It stays a draft only you see until you publish.", at: ["$.rp-page-actions .rp-btn-primary"] },
      { title: "The filters", text: "See only what is running low, sold out or needs tidying up.", at: ["$.bk-bar .rp-ftabs"] },
      { title: "Your books", text: "Click one to edit it. Point at a photo and tick it to change several together.", at: ["$.bk-cards", TABLE] },
      { title: "Photos, list or table", text: "The table lets you type over many prices and stock counts at once.", at: ["$.bk-view-switch"] },
      { title: "Import", text: "Add many books at once from a spreadsheet or another shop system. It's in More.", at: ["More"] },
    ],
  },
  discounts: {
    intro: "Codes and offers that take money off, now or between dates you pick.",
    parts: [
      { title: "Your discounts", text: "Colour means it's working now. Open one for the orders it brought in and its link.", at: ["$.dt-list", "$.rp-page-body ul", "$.rp-page-body table", "Active"] },
      { title: "New discount", text: "Make a code, an automatic offer, or free shipping.", at: ["New discount"] },
      { title: "The ⋯ menu", text: "Pause, copy, share or delete a discount.", at: ["⋯"] },
      { title: "Bring codes over", text: "Moving from another shop? Bring your codes with you. It's in More.", at: ["Bring codes over", "More"] },
    ],
  },
  giftCards: {
    intro: "Gift cards people bought, and ones you gave away, with what's left on each.",
    parts: [
      { title: "Your cards", text: "Who has it, the last four characters and what is left. Click one for its history.", at: ["$.gc-list", "$.rp-page-body ul", "$.rp-page-body table"] },
      { title: "Give a gift card", text: "Give someone a card, as a thank-you or a refund.", at: ["Give a gift card"] },
      { title: "Bring gift cards over", text: "Moving from another shop? Bring your cards and balances. It's in More.", at: ["Bring gift cards over", "More"] },
    ],
  },
  collections: {
    intro: "Extra groups of products, like Staff picks or Gifts under $40. Each one gets its own page on your website.",
    parts: [
      { title: "New collection", text: "Name it, then add products and drag them into the order shoppers see.", at: ["New collection"] },
      { title: "Your collections", text: "Click one to change its picture, words or products. Sort puts the best sellers first.", at: ["$.cvt-list"] },
      { title: "From the product list", text: "Tick products on the list, then More › Add to collection.", at: ["New collection"] },
    ],
  },
  filters: {
    intro: "What shoppers can narrow your shop by, like size, colour or price. It fills itself from your products.",
    parts: [
      { title: "Your filters", text: "Turn one off, give it another name, or move it up. Shoppers see them in this order.", at: ["$.fl-rows"] },
      { title: "Colour groups", text: "Shoppers pick from a few colours, and each shade sits in one. Move any that landed in the wrong one.", at: ["$.fl-shades"] },
    ],
  },
  launches: {
    intro: "Something new gathers a list of people before it goes on sale. Everyone on the list hears the moment it's out.",
    parts: [
      { title: "Plan a launch", text: "Pick a product and a day. Until then your website shows it as Coming soon, with a list to join.", at: ["Plan a launch"] },
      { title: "Your launches", text: "What's coming, how many people are waiting, and what has already gone on sale. Click one to see who joined.", at: ["$.lm-rows"] },
      { title: "The emails", text: "Open a launch to read what people get when they join and when it opens, and to change the words.", at: ["$.lm-rows"] },
    ],
  },
  reviews: {
    intro: "What customers say about your books. Nothing shows on your website until you approve it.",
    parts: [
      { title: "Waiting", text: "New reviews land here. Approve them, or hide the ones you don't want shown.", at: ["Waiting"] },
      { title: "Views", text: "Switch between waiting, published, hidden or all.", at: ["$.rp-listcard .rp-ftabs"] },
      { title: "Search and stars", text: "Find a review by words or by its star rating.", at: ["Search reviews", "Stars"] },
    ],
  },
  messages: {
    intro: "Notes people send from the contact form on your website. Reply here and your answer goes by email.",
    parts: [
      { title: "Inbox", text: "New messages, with unread ones counted.", at: ["Inbox"] },
      { title: "Views", text: "Unread, replied or archived.", at: ["$.rp-ftabs"] },
      { title: "Search", text: "Find a message by name, email or words.", at: ["Search messages"] },
      { title: "Mark all read", text: "Clear the unread count in one click. It's in More.", at: ["Mark all read", "More"] },
    ],
  },
  bookings: {
    intro: "Times customers book with you: your week, the services you offer, your hours and your team.",
    parts: [
      { title: "New booking", text: "Add a booking someone made by phone or in person.", at: ["New booking"] },
      { title: "Set up", text: "Your services and prices, your team and rooms, your hours and your reminders.", at: ["Set up"] },
      { title: "Your calendar", text: "Click an empty time to book it. Drag a booking to move it.", at: ["$.bkg-week-title"] },
      { title: "Week, month or list", text: "The list is easiest to search. Each person on your team has their own colour.", at: ["$[role=tablist]", "Week"] },
      { title: "Block time and figures", text: "Keep clients out of a break, or see how busy you are. Both are in More.", at: ["More"] },
    ],
  },
  takePayment: {
    intro: "Take payment at the desk: on a card reader, or with a code the client scans.",
    parts: [
      { title: "Someone at the desk", text: "Pick the service, type the amount, and take the payment.", at: ["Someone at the desk"] },
      { title: "Still to pay today", text: "Today's bookings that still owe something.", at: ["Still to pay today"] },
      { title: "Card readers", text: "Pair a card reader once; then send payments straight to it.", at: ["Card readers"] },
    ],
  },
  events: {
    intro: "Readings, launches and workshops: their tickets, who's coming, and checking people in at the door.",
    parts: [
      { title: "Coming and past", text: "Your events, the next one first.", at: ["Coming", TABS] },
      { title: "An event", text: "Tickets sold, places left, and the guest list. At the door scans tickets.", at: ["$.evt-card", "$.rp-page-body h3"] },
      { title: "New event", text: "Add a date, tickets and a picture, then put it on sale.", at: ["New event"] },
    ],
  },
  classes: {
    intro: "Your weekly timetable, who is in each class, and the classes you run.",
    parts: [
      { title: "This week", text: "Every class this week. Click one to see who's coming and check them in.", at: ["$.cls-week", "$.rp-page-body h2"] },
      { title: "Your classes", text: "Each class you run, its places and its times.", at: ["Your classes"] },
      { title: "New class", text: "Add a weekly class or a course with set dates.", at: ["New class"] },
    ],
  },
  giving: {
    intro: "Gifts and tips from your Support page: who gave, how much, and the amounts you suggest.",
    parts: [
      { title: "Fundraiser", text: "A goal people can see filling up, if you're running one.", at: ["Fundraiser"] },
      { title: "Gifts", text: "Every gift. Send the receipt again, or give a refund.", at: ["Gifts"] },
      { title: "Amounts & choices", text: "The amounts you suggest, tips at checkout and your thank-you words.", at: ["Amounts & choices"] },
      { title: "View Support page", text: "See the page givers see. It's in More.", at: ["More"] },
      { title: "Keeping your page safe", text: "A lowest gift and an hourly limit stop stolen-card tests. More › Blocked tries shows how many.", at: ["More"] },
    ],
  },
  memberships: {
    intro: "Your membership plans, who is a member, and when each pays next.",
    parts: [
      { title: "Plans", text: "What members get and what it costs each month or year.", at: ["Plans"] },
      { title: "Posts for members", text: "News only members can read.", at: ["Posts for members"] },
      { title: "People", text: "Every member, their plan and their next payment.", at: ["People"] },
      { title: "New plan", text: "Add a level of membership.", at: ["New plan"] },
      { title: "How members pay", text: "Monthly or yearly on your card account. The card provider keeps an extra 0.7% of each payment.", at: ["Plans"] },
    ],
  },
  rentals: {
    intro: "Things you rent out by the hour or the day, and who is picking up or bringing back.",
    parts: [
      { title: "Items", text: "What you rent, how many you have and the price.", at: ["Items"] },
      { title: "Coming up and out now", text: "Who's picking up soon and what's out today.", at: ["Coming up and out now"] },
      { title: "Back recently", text: "Rentals returned in the last two weeks.", at: ["Back in the last two weeks"] },
      { title: "New item", text: "Add something people can rent.", at: ["New item"] },
    ],
  },
  channels: {
    intro: "Places your books can sell besides your website, like Google, Instagram, Pinterest and Reddit.",
    parts: [
      { title: "Sold from other places", text: "What people bought in the last four weeks after coming from each place.", at: ["$.ch-sold"] },
      { title: "Books to fix", text: "A book with no price, no photo or a small photo gets refused. This says which ones.", at: ["$.ch-needs"] },
      { title: "Add a place", text: "Open one for the steps and the link it reads your books from.", at: ["$.ch-more"] },
    ],
  },
  newsletter: {
    intro: "Write to people who asked for your news. Send it now or at a time you pick, then see what it sold.",
    parts: [
      { title: "Write a new one", text: "Your words, up to three products and a button. Then choose when it goes.", at: ["Write a new one"] },
      { title: "Already sent", text: "Open one to see who opened it, what they clicked and what they bought.", at: ["Already sent"] },
      { title: "Welcome offer", text: "Give everyone who joins your list something off their first order, with a code of their own.", at: ["Welcome offer"] },
    ],
  },
  bringBack: {
    intro: "Emails that go out by themselves: about a cart left at checkout, and after an order. Only the first cart reminder is on until you turn on more.",
    parts: [
      { title: "Left in the cart", text: "Up to three reminders after someone leaves the checkout. They stop once they buy or empty the cart.", at: ["Left in the cart"] },
      { title: "A code in the last one", text: "The last reminder can give 10% off or something else. Each person gets their own code, and it works once.", at: ["Last reminder"] },
      { title: "A hello after the first order", text: "Goes a few days after someone buys from you for the first time, with what they bought.", at: ["A hello after the first order", "After an order"] },
      { title: "We've missed you", text: "Goes once, after a while without an order, with your three newest products.", at: ["We've missed you", "After an order"] },
      { title: "Change the words", text: "Opens the email so you can write it your way. Send me a test shows it in your own inbox.", at: ["Change the words"] },
    ],
  },
  "channels/ebay": {
    intro: "List your products on eBay and pack the orders here. eBay takes the payment and its own fee.",
    parts: [
      { title: "List products", text: "Tick what to list. eBay suggests the category and asks for a few details.", at: ["List products"] },
      { title: "Your eBay prices", text: "Ask a little more there to cover eBay's fee. Your website prices don't change.", at: ["Change"] },
      { title: "Listed", text: "Stock and prices follow your shop by themselves. More takes something off eBay.", at: ["Listed"] },
    ],
  },
  "channels/amazon": {
    intro: "Sell on Amazon's product pages and pack the orders here. Amazon takes the payment and its own fee.",
    parts: [
      { title: "List products", text: "Tick what to list, then say which product it is on Amazon. A barcode finds it for you.", at: ["List products"] },
      { title: "Your Amazon prices", text: "Ask a little more there to cover Amazon's fee. Your website prices don't change.", at: ["Change"] },
      { title: "Listed", text: "Stock and prices follow your shop by themselves. More takes something off Amazon.", at: ["Listed"] },
    ],
  },
  ads: {
    intro: "Ads for your products at Google, Instagram and other places, made here. Each company charges your own card. No money passes through Colophon.",
    parts: [
      { title: "Make an ad", text: "Pick a place, products, a daily amount and a last day. You see the most it can cost first.", at: ["Make an ad"] },
      { title: "Sold from ads", text: "What ads sold in the last four weeks, beside what you spent. It counts shoppers who allow visit cookies.", at: ["Sold from ads"] },
      { title: "Pause and Start", text: "Stops an ad or carries on. A sold-out ad pauses by itself and starts again when stock is back.", at: ["Pause", "Start"] },
      { title: "Change it or end it", text: "The menu at the end of a row changes the daily amount or last day, or ends the ad.", at: [TABLE] },
    ],
  },
  linkPage: {
    intro: "One page for the link in your Instagram or TikTok bio. Prices, stock and free times on it stay right by themselves.",
    parts: [
      { title: "Your link", text: "Turn the page on, then copy its address into your bio.", at: ["Your link", "Not on yet"] },
      { title: "On your page", text: "Everything on it, top to bottom. Open one to change it, move it with the arrows, or switch it off.", at: ["On your page"] },
      { title: "Add something", text: "Products, things to book, links, your hours and more.", at: ["Add something"] },
      { title: "Top and layout", text: "Your photo, a line about the shop, and how everything is laid out.", at: ["Top and layout"] },
    ],
  },
  campaignLinks: {
    intro: "A short link and QR code for each place people see your shop, so you know which ones sell.",
    parts: [
      { title: "Make a link", text: "Name it, say where people will see it and pick the page it opens. Then copy or print it.", at: ["Make a link"] },
      { title: "Selling the most", text: "The link that brought in the most orders in the last four weeks.", at: ["Selling the most", "Opened the most", "Ready to share"] },
      { title: "Visits from links", text: "How many times your links were opened or scanned, week by week.", at: ["Visits from links"] },
      { title: "Orders", text: "Paid orders from people who came through the link, when they allow visit cookies.", at: [TABLE] },
    ],
  },
  tellFriend: {
    intro: "Customers share a link. Their friend saves on a first order, and the sharer earns a gift card.",
    parts: [
      { title: "Let customers share a link", text: "Shows the link in their account and on the thank-you page.", at: ["Let customers share a link"] },
      { title: "Rewards", text: "What the friend saves, and the gift card the sharer is emailed once the friend has paid.", at: ["The friend gets"] },
    ],
  },
  socialPosts: {
    intro: "Post your books to your connected accounts, now or at a time you pick.",
    parts: [
      { title: "Your posts", text: "Posted, scheduled and failed posts, newest first.", at: [TABLE] },
      { title: "New post", text: "Pick a book, write a line and choose where it goes.", at: ["New post"] },
    ],
  },
  searchCheck: {
    intro: "How people find your shop on Google, which page to fix next, and whether it helped.",
    parts: [
      { title: "Worth fixing next", text: "The page that could win you the most visitors. Write its words right there.", at: ["Worth fixing next"] },
      { title: "Climb higher on Google", text: "Searches you nearly win, and what would help that page move up. Steps tick themselves.", at: ["Climb higher on Google"] },
      { title: "Did your fixes help?", text: "How often each page was opened in the four weeks before you changed its words, and after.", at: ["Did your fixes help?"] },
      { title: "Your pages", text: "Each page with something missing. Click one to open it.", at: ["Your pages", "Page by page"] },
      { title: "AI tools", text: "Choose whether ChatGPT and other AI tools may read your shop.", at: ["Let AI tools read my shop"] },
    ],
  },
  design: {
    intro: "Your website: choose it, pick its colours, change to another one, and edit its pages.",
    parts: [
      { title: "Your website", text: "The one shoppers see now. Open designer, at the top, changes its words, photos and pages.", at: ['$[data-testid="your-website"]'] },
      { title: "Your draft", text: "What you've changed but not published. Only you see it. Publish makes it live.", at: ['$[data-testid="your-draft"]'] },
      { title: "Choose a website", text: "Click one to walk around its sample shop. You can switch back to your old one for 30 days.", at: ["Choose a website"] },
      { title: "Pages", text: "Your website's pages. Click one to edit it in the designer.", at: ["Pages"] },
      { title: "URL redirects", text: "Send old addresses to new pages, so old links never break.", at: ["URL redirects"] },
    ],
  },

  // ── Settings ──
  "settings/general": {
    intro: "Your shop's name, contact details, address, web address and policies, and whether the shop is open.",
    parts: [
      { title: "Tabs", text: "Your details, web address, what you offer, policies, and whether the shop is open. One Save covers them all.", at: [TABS] },
      { title: "Your shop", text: "The name, email and address on your site, receipts and labels.", at: ["$#gs-identity", "Details"] },
      { title: "Web address", text: "Your shop's address online, or your own domain.", at: ["$#gs-domain", "Web address"] },
      { title: "Store policies", text: "Returns, privacy and terms. Start from our wording if you like.", at: ["$#gs-policies", "Policies"] },
      { title: "Store status", text: "Open the shop, or close it for a while.", at: ["$#gs-status", "Open or paused"] },
    ],
  },
  "settings/shipping": {
    intro: "Where you ship to and what it costs. Set this before you open, so checkout can work out postage.",
    parts: [
      { title: "Tabs", text: "Overview, your shipping profiles, labels, pickup and returns.", at: [TABS] },
      { title: "Who can check out", text: "Whether every book has a shipping price, and what to fix if not.", at: ["Books with a price", "Products with a price"] },
      { title: "Profiles", text: "Groups of books that ship the same way, with zones and prices.", at: ["Profiles"] },
      { title: "Carrier & labels", text: "Connect Canada Post to print labels and show live rates.", at: ["Carrier & labels"] },
    ],
  },
  "settings/payments": {
    intro: "How customers pay you, and in which currency.",
    parts: [
      { title: "Ready to take payments?", text: "A checklist of what's left before cards work.", at: ["Ready to take payments?"] },
      { title: "Ways to pay", text: "Cards, PayPal and other ways customers can pay.", at: ["Ways to pay"] },
      { title: "Test sale walkthrough", text: "Make a pretend purchase to check everything works.", at: ["Test sale walkthrough"] },
    ],
  },
  "settings/taxes": {
    intro: "Answer a few questions and your checkout charges the right sales tax everywhere.",
    parts: [
      { title: "Sales tax", text: "Your answers: registered or not, how often you file, and where. Change them any time.", at: ["Sales tax"] },
      { title: "Tax rates", text: "The rates checkout charges, by place, worked out from your answers.", at: ["Tax rates"] },
      { title: "Add your own rate", text: "For a place or product the answers don't cover.", at: ["Add your own rate"] },
      { title: "Duties on parcels abroad", text: "Who pays import duties when you ship overseas.", at: ["Duties on parcels abroad"] },
    ],
  },
  "settings/notifications": {
    intro: "The emails your shop sends to customers and to you, and who they come from.",
    parts: [
      { title: "To customers", text: "Every email, under the moment it goes out. Open one to change its words, or switch it off.", at: ["To customers"] },
      { title: "To you", text: "The emails and phone alerts that tell you what's happening.", at: ["To you"] },
      { title: "Sender and look", text: "The address your emails come from, and their colours.", at: ["Sender and look"] },
      { title: "Deliveries", text: "Recent emails and whether they arrived.", at: ["Deliveries"] },
    ],
  },
  "settings/google": {
    intro: "Every Google service with one sign-in: visitor figures, search results, Shopping listings and your sales spreadsheet.",
    parts: [
      { title: "Google", text: "Connect once and see which services are working.", at: ["Google"] },
      { title: "Your own visits", text: "Keep your own visits out of your figures.", at: ["Your own visits"] },
      { title: "Ad tracking", text: "Paste the code from the company you advertise with. Its reports then show which ads led to a sale.", at: ["Ad tracking"] },
    ],
  },
  "settings/apps": {
    intro: "Apps that work with your shop, what each one can see, and what they changed.",
    parts: [
      { title: "App store", text: "Find an app, see what it gets, and connect it.", at: ["App store"] },
      { title: "Connected", text: "Your apps and how each is doing. Any that need you come first.", at: ["Connected"] },
      { title: "Activity", text: "What apps changed, and anything we stopped.", at: ["Activity"] },
      { title: "AI writing assistant", text: "Drafts descriptions and photo text for you to check.", at: ["AI writing assistant"] },
    ],
  },
  "settings/data": {
    intro: "Your customers' privacy requests, your backups and downloads, and problems shoppers hit.",
    parts: [
      { title: "Privacy requests", text: "Copy or erase a customer's data when they ask.", at: ["Privacy requests"] },
      { title: "Backups & downloads", text: "Where to find your nightly backups and full download.", at: ["Backups & downloads"] },
      { title: "Shop errors", text: "Anything that broke on a shopper's screen.", at: ["Recent shopper errors"] },
    ],
  },
  "settings/move": {
    intro: "Everything that can come over from your old shop, each part checked by you before it's saved.",
    parts: [
      { title: "See what comes across", text: "Type your old web address to see what's there. Nothing is saved.", at: ["See what comes across"] },
      { title: "Bring it over", text: "Open a part, check every line, say yes. You can take it back.", at: ["Bring it over"] },
    ],
  },
  "settings/team": {
    intro: "People who help run your shop, and what each one can do.",
    parts: [
      { title: "People", text: "Everyone with access and their role. Change a role from its list.", at: ["People"] },
      { title: "Invite someone", text: "Add a person by their Google email. They sign in with it.", at: ["Invite person"] },
    ],
  },
  "settings/security": {
    intro: "Two-step sign-in: a code from your phone after Google, so a stolen password isn't enough.",
    parts: [
      { title: "Two-step sign-in", text: "Turn it on with an authenticator app on your phone.", at: ["Two-step sign-in"] },
      { title: "Backup codes", text: "Codes to get in if you lose your phone. Keep them somewhere safe.", at: ["Backup codes"] },
    ],
  },
  "settings/close": {
    intro: "Leave whenever you like: take everything with you first, then close. You have 90 days to change your mind.",
    parts: [
      { title: "Take everything with you", text: "Download everything before you go.", at: ["Take everything with you"] },
      { title: "Close your shop", text: "Close it to shoppers. You can still sign in, download everything or open it again.", at: ["Close your shop"] },
      { title: "What happens next", text: "The dates: closed to shoppers, reminder emails, then deleted after 90 days.", at: ["What happens next"] },
      { title: "Just a quiet season?", text: "Pause for one to three months at a lower price instead. Your address and products stay.", at: ["Just a quiet season?"] },
    ],
  },
  "settings/accounts": {
    intro: "Customers can sign in to follow their orders and sort things out themselves. Nobody has to sign in to buy.",
    parts: [
      { title: "Accounts", text: "Opens or closes accounts on your website. They sign in with a code we email them, or with Google.", at: ["Accounts"] },
      { title: "On an order, customers can", text: "What they may do without writing to you. Asking to cancel or return changes nothing until you say yes.", at: ["On an order, customers can"] },
      { title: "In their account, show", text: "The extra parts of the page. Turn one off and it's gone for everyone.", at: ["In their account, show"] },
    ],
  },
  "settings/questions": {
    intro: "Ask for what you need while someone pays: the day it should arrive, a name to engrave, how to wrap it.",
    parts: [
      { title: "You ask", text: "Your questions, in the order they're asked. Press one to change it, or More to move or delete it.", at: ["You ask"] },
      { title: "Ask something new", text: "Pick the kind of answer you need. Every question can be asked for all orders or only for some products.", at: ["Ask something new"] },
      { title: "At your checkout", text: "How it reads to a shopper. Answers show on the order, its packing slip and the emails.", at: ["At your checkout"] },
    ],
  },
  "settings/rules": {
    intro: "Small jobs your shop can do by itself. Every rule is off until you turn it on, and none of them write to a customer.",
    parts: [
      { title: "Each rule", text: "The switch turns it on. The line below says how often it has run this month, or would have.", at: ["When an order is over"] },
      { title: "Change", text: "Opens the rule so you can change the underlined parts and see who it would have caught this month.", at: ["When an order is over"] },
    ],
  },
  "settings/refer": {
    intro: "Invite another shop with your own link. Once they pay their first bill, you both get a free month.",
    parts: [
      { title: "Your link", text: "Copy it, email it or message it. It's yours for good, so send it to as many people as you like.", at: ["Know someone who'd like their own shop?"] },
      { title: "Your next bill", text: "What it comes to, with any free month already taken off. What your shop uses is still billed.", at: ["Your next bill"] },
      { title: "Shops you invited", text: "How far each one has got: signed up, on their free trial, then paying.", at: ["Shops you invited"] },
    ],
  },
  "settings/plan": {
    intro: "What you pay, why it changed and every bill you've had.",
    parts: [
      { title: "Your next bill", text: "What's coming and when, line by line, and what a busier month would cost.", at: ["Your next bill"] },
      { title: "What you're paying for", text: "Your plan and the extras. Switch an extra on or off any day.", at: ["What you're paying for"] },
      { title: "What it costs to run", text: "What your shop has used this month, and the amount we email you about.", at: ["What it costs to run"] },
      { title: "Your bills", text: "Open, print, download or send them. On your bills holds your name, address and tax number.", at: ["Your bills"] },
      { title: "Need a quiet month?", text: "Pause for a small fee, or close your shop.", at: ["Need a quiet month?"] },
    ],
  },

  // ── Stockroom ──
  "stockroom/todo": {
    intro: "Everything waiting for you in the stockroom, grouped by job, most urgent first.",
    parts: [
      { title: "Orders & payments", text: "Orders to send and payments to sort.", at: ["Orders & payments to sort"] },
      { title: "Stock & reordering", text: "Books running low.", at: ["Stock & reordering"] },
      { title: "Money to chase", text: "Late invoices and stockists who owe you.", at: ["Money to chase"] },
      { title: "Missing details", text: "Book details to fill in when you have a minute.", at: ["Missing book details"] },
    ],
  },
  "stockroom/dashboard": {
    intro: "Each book's copies on hand, sales everywhere, and where its copies are.",
    books: "Each title's copies on hand, sales everywhere, and where its copies are.",
    parts: [
      { title: "On your shelf", text: "Copies on hand, at stockists and sold so far.", at: ["On your shelf"] },
      { title: "Restock first", text: "What is sold out or running low, the fastest seller first.", at: ["Restock first"] },
      { title: "Website orders", text: "Whether website sales have reached the stockroom.", at: ["Website orders"] },
      { title: "Every book", text: "Click a row for its full history.", at: [TABLE] },
      { title: "Add book", text: "Add a book to the stockroom.", at: ["$.rp-page-actions .rp-btn-primary"] },
    ],
  },
  "stockroom/history": {
    intro: "Every sale the stockroom recorded. Look one up, change it or void it.",
    parts: [
      { title: "Channels", text: "Pick where it sold to see just those sales.", at: ["$.rp-ftabs"] },
      { title: "Figures", text: "Your takings, where it sold and what sold best.", at: ["$.rp-board"] },
      { title: "The list", text: "Click a sale to change or void it.", at: [TABLE] },
      { title: "Record a sale", text: "Add a sale made somewhere else.", at: ["Record a sale"] },
    ],
  },
  "stockroom/manual": {
    intro: "Add a sale made somewhere else, so stock and totals stay right.",
    parts: [
      { title: "Where it sold", text: "The channel and date, and an order number if there is one.", at: ["Where it sold"] },
      { title: "What was sold", text: "The book, how many and the price each.", at: ["What was sold"] },
      { title: "Note", text: "Anything to remember about this sale.", at: ["Note"] },
    ],
  },
  "stockroom/pos": {
    intro: "Sell at a fair, a market or your counter. It keeps selling when the signal drops.",
    parts: [
      { title: "Books", text: "Tap a book to add it to the cart.", at: ["$.rp-till-grid"] },
      { title: "Cart", text: "What's being bought. Hold puts a sale aside while you serve someone else, and Charge takes the payment.", at: ["Cart"] },
      { title: "Add the customer", text: "See the store credit, gift cards and rewards they can use on this sale.", at: ["$.rp-till-addwho"] },
      { title: "Till-only items", text: "Things you sell only at the till, like bags or badges. They're in More.", at: ["Till-only items", "More"] },
      { title: "End of day", text: "Count the cash and see the day's takings and who sold what.", at: ["End of day"] },
    ],
  },
  "stockroom/shipping": {
    intro: "Paid orders that have waited three days or more to be posted, and parcels that cost more to send than the customer paid.",
    parts: [
      { title: "First to post", text: "The order that has waited longest, with its label one press away.", at: ["$.rp-board"] },
      { title: "Lost on postage", text: "How much more you paid than your customers did. If it keeps growing, raise that rate in Settings › Shipping.", at: ["Lost on postage"] },
      { title: "Buy label", text: "Print a label for any parcel on the list.", at: ["$.rp-listcard"] },
    ],
  },
  "stockroom/consignment": {
    intro: "Shops holding your copies: what they have, what they sold and what they owe you.",
    books: "Bookshops holding your copies: what they have, what they sold and what they owe you.",
    parts: [
      { title: "Totals", text: "What they owe you, what is on their shelves, and settled this year.", at: ["$.rp-board"] },
      { title: "Stockists", text: "Each shop, what they owe and when you last settled.", at: ["$.rp-listcard"] },
      { title: "Settle or bill", text: "One button per shop: settle up, or send them an invoice.", at: ["Settle", "Bill them", "$.rp-listcard"] },
      { title: "Each stockist", text: "Tap a shop to see its invoices and every copy sent out, sold or returned.", at: ["Stockists"] },
    ],
  },
  "stockroom/invoices": {
    intro: "Invoices for stockists and buyers: make them, send them, chase them and mark them paid.",
    parts: [
      { title: "Totals", text: "Who is late, what isn't due yet and what came in this month.", at: ["$.rp-board"] },
      { title: "Filters", text: "Late, sent, drafts or paid.", at: ["$.rp-ftabs"] },
      { title: "Create invoice", text: "Fill it in and see what they’ll get beside it. A card pay link is made with it.", at: ["Create invoice"] },
      { title: "Reminders", text: "Gentle emails for invoices that are late. They're in More.", at: ["Reminders", "More"] },
      { title: "Letterhead", text: "Write a letter with your logo and address on it. It's in More.", at: ["Letterhead", "More"] },
    ],
  },
  "stockroom/quotes": {
    intro: "Send a price first. When they say yes, turn the quote into an invoice in one click.",
    parts: [
      { title: "Filters", text: "Drafts, waiting for an answer, accepted or expired.", at: ["All"] },
      { title: "Your quotes", text: "Click one to send it, or mark it accepted.", at: [TABLE] },
      { title: "Create quote", text: "Make a new quote.", at: ["Create quote"] },
    ],
  },
  "stockroom/recurring": {
    intro: "Invoices made and emailed for you on a schedule, like a monthly standing order.",
    parts: [
      { title: "Your repeating invoices", text: "Who it's for, how often, and when the next one goes.", at: [TABLE] },
      { title: "Set one up", text: "Pick the customer, the lines and how often.", at: ["Set up a repeating invoice"] },
    ],
  },
  "stockroom/qrcodes": {
    intro: "Codes to print for card payments, your shop, or any link you choose.",
    parts: [
      { title: "Codes", text: "Your codes. Print one, or download it for a poster.", at: ["Codes"] },
      { title: "New code", text: "Make a code for a book, a payment or a link.", at: ["New code"] },
      { title: "Tally sheet and hang tags", text: "Print-ready sheets for a fair table. They're in More.", at: ["Tally sheet", "More"] },
    ],
  },
  "stockroom/payouts": {
    intro: "Money on its way to your bank from card sales, and your payment links.",
    parts: [
      { title: "Payouts", text: "What's been paid out and what's on its way.", at: ["Payouts"] },
      { title: "Pay by QR and links", text: "Payment links and codes that are still open.", at: ["Pay by QR and links"] },
    ],
  },
  "stockroom/taxcenter": {
    intro: "What you owe, to whom, and when. We write to you a week before each date and the day before.",
    parts: [
      { title: "Your tax dates", text: "The next things to send or pay. Click one to see it, and tick it off when it's done.", at: ["Your tax dates"] },
      { title: "Sales tax", text: "The next return and what to check first. See the return has the figures to type in.", at: ["Sales tax"] },
      { title: "Income tax", text: "Your year laid out like the tax form, line by line.", at: ["Income tax"] },
      { title: "Before you use it", text: "Count your stock and pick a line for each cost, so the profit on your return is right.", at: ["Before you use it", "Income tax"] },
      { title: "What you run", text: "Just you, a partnership or a company. It picks the form and the dates.", at: ["What you run", "Income tax"] },
    ],
  },
  "stockroom/books": {
    intro: BOOKKEEPING_INTRO + " Overview is your year at a glance.",
    parts: [
      { title: "Profit so far", text: "From what you sold to what is yours, step by step. See how it adds up has every line.", at: ["Profit so far", "Loss so far"] },
      { title: "Do these next", text: "What needs you first: returns, bills, shares and bank lines.", at: ["Do these next"] },
      { title: "Your year, month by month", text: "Pick a month to see what it still needs. Close it when it is right, so nothing in it changes by mistake.", at: ["Your year, month by month"] },
      { title: "Where the profit comes from", text: "What you keep from each way of selling.", at: ["Where the profit comes from"] },
      { title: "Put aside for income tax", text: "Pick a share of your profit to keep back for the tax bill.", at: ["Put aside for income tax"] },
    ],
  },
  "stockroom/reconcile": {
    intro: BOOKKEEPING_INTRO + " Money in and out is your accounts and every line in them.",
    parts: [
      { title: "In your accounts", text: "What each account holds. Pick one to see only its lines.", at: ["In your accounts today", "In less out"] },
      { title: "What is this?", text: "One bank line at a time. Say what it was and it joins your books.", at: ["What is this?"] },
      { title: "Check it against your bank", text: "Add the file your bank lets you download, and see if anything is missing.", at: ["Check it against your bank", "Add a bank file"] },
      { title: "Everything", text: "Every sale, cost and payout, newest first.", at: ["Everything"] },
      { title: "Log a cost", text: "Add a cost with its receipt.", at: ["Log a cost"] },
    ],
  },
  "stockroom/expenses": {
    intro: BOOKKEEPING_INTRO + " Expenses is what you spend to run the shop.",
    parts: [
      { title: "Where the money goes", text: "What each kind of cost came to. Set a yearly limit and the bar turns darker when it goes over.", at: ["Where the money goes"] },
      { title: "Receipts", text: "Drop a photo or a PDF. The receipt finder reads a year of emailed ones and matches them to your costs.", at: ["Drop a receipt here"] },
      { title: "Drives and home", text: "The part of your car and home that belongs to the shop, for your income tax.", at: ["Drives and home"] },
      { title: "Big purchases", text: "Things you keep for years, and how much of each to claim this year.", at: ["Big purchases"] },
      { title: "More", text: "Costs that may be missing, costs to come, trips, sorting rules and logging several at once.", at: ["More"] },
    ],
  },
  "stockroom/receipts": {
    intro: BOOKKEEPING_INTRO + " Receipts keeps a photo of every receipt beside its cost.",
    parts: [
      { title: "Receipts by email", text: "Forward receipts to your own address and they arrive here.", at: ["Receipts by email"] },
      { title: "Filed and missing", text: "Costs with a receipt, and the ones still missing one.", at: ["Receipts filed", "Need a receipt"] },
      { title: "Log a cost", text: "Drop a photo and we fill in what we can read.", at: ["Log a cost", "Log cost"] },
    ],
  },
  "stockroom/artists": {
    intro: BOOKKEEPING_INTRO + " Shares is what you owe the people whose work you sell.",
    parts: [
      { title: "Owed to makers", text: "The total you owe right now, and who it goes to. Pay everyone at once here.", at: ["Owed to makers"] },
      { title: "Year-end slips", text: "Who needs a tax slip, which box the amount goes in, and what is missing.", at: ["Year-end slips"] },
      { title: "Everyone", text: "What each person earned and was paid. Click a name for their payments, products and details.", at: ["Everyone"] },
      { title: "Send statements", text: "Email each person what sold, their share and what is owed.", at: ["Send statements"] },
    ],
  },
  "stockroom/bills": {
    intro: BOOKKEEPING_INTRO + " Bills to pay is what suppliers have asked you to pay.",
    parts: [
      { title: "Filters", text: "To pay, due soon, late or paid.", at: ["To pay"] },
      { title: "Your bills", text: "Mark one paid and it goes into your expenses.", at: [TABLE] },
      { title: "Add a bill", text: "Type it in or drop the supplier's file.", at: ["Add a bill"] },
    ],
  },
  "stockroom/bkreports": {
    intro: BOOKKEEPING_INTRO + " Reports lays your records out to read, print or download.",
    parts: [
      { title: "Pick a report", text: "Profit, what you own and owe, tax and your records. It opens beside the list.", at: ["The year", "For tax"] },
      { title: "Spreadsheet or Print", text: "Take the report on the page with you. Pick another year at the top.", at: ["Spreadsheet", "Print"] },
      { title: "Tax pack", text: "Every report, record and receipt for the year in one file.", at: ["Get the tax pack"] },
    ],
  },
  "stockroom/intel": {
    intro: "Your best seller, your best channel, and other things worth knowing.",
    parts: [
      { title: "Worth knowing", text: "Short notes about what's selling and where.", at: ["Worth knowing"] },
      { title: "Ask about your sales", text: "Type a question in your own words.", at: ["Ask about your sales"] },
    ],
  },
  "stockroom/customers": {
    intro: "People who bought at fairs, from invoices or in person: not website customers.",
    parts: [
      { title: "Buyers", text: "Each buyer, how often they bought and what they spent.", at: [TABLE] },
      { title: "Last seen", text: "When they last bought from you.", at: ["Last seen"] },
    ],
  },
  "stockroom/sheets": {
    intro: "Your stock, sales and costs copied to a Google Sheet in your own Drive, kept up to date.",
    parts: [
      { title: "Your spreadsheet", text: "Connect Google once and the sheet fills itself.", at: ["$.rp-page-main .rp-board", "$.rp-page-main section"] },
    ],
  },
  "stockroom/backups": {
    intro: "Your data is backed up every night. Download everything, or keep a copy on this computer.",
    parts: [
      { title: "Backups", text: "When the last nightly backup ran, and how long they're kept.", at: ["Backed up", "Last night"] },
      { title: "Download all your data", text: "Everything in one zip, or choose the parts.", at: ["Download all your data"] },
      { title: "Back up to a folder", text: "A second copy on this computer, made once a day.", at: ["Back up to a folder", "On this computer"] },
      { title: "Spreadsheets", text: "Your catalog, customers, orders and books as spreadsheets.", at: ["Spreadsheets"] },
    ],
  },
};

/** Pages that are another name for one above. */
export const PAGE_HELP_ALIASES: Record<string, string> = {
  "settings/billing": "settings/plan",
  "settings/communications": "settings/notifications",
  shipping: "settings/shipping",
  payments: "settings/payments",
};
