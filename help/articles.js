// Help articles for the questions a press asks most in its first weeks (plan 3.4), with one for every step of the
// first-week list (plan 8.2, `CHECKLIST_ANSWERS`). Plain ES module with no build step, so the help page loads it as is
// and the tests read the same list. Its only import is `./sells.js`, this folder's copy of shared/sells/sells.js.
//
// What the shop sells (code plan 12.18): the answers are written for a books shop. For a shop that sells something else
// (`?sells=clothing` on the page's address), `articlesFor` passes them through the shop's words ("Add book" → "Add
// product", "editions" → "options"), the same words its admin shows. An article with `goods` uses those words instead,
// as written, where the swap alone would read wrongly. An article with `books: true` is only for shops that have
// books (the ISBN answer); a shop that sells books and other things still sees it.
//
// How an answer is written (Julian, 24 December 2026): `answer` says in a sentence or two what it does or what to know;
// `steps` say what to press, at most eight. A step's first sentence is its heading, so keep it under eight words or so.
// helpLabels.test.js checks that every button a step names is really in the admin.
//
// Words here are customer-facing: plain words, short sentences, no code or tool names, never a rival's name. Every
// "where to click" path names real admin pages (help.test.js checks them against the shop's menu). Say only what the
// shop does today; when something isn't built yet, say so and say what to do instead.

import { sellsBooks, wordsFor } from "./sells.js";

/**
 * @typedef {{ id: string, topic: string, question: string, answer: string[], steps?: string[], where?: string[], plans?: string[], books?: boolean, side?: "products" | "services", goods?: { question?: string, answer?: string[], steps?: string[] } }} Article
 * `where`: click paths in the shop's admin, written "Page › Part". `plans`: only for presses whose plan includes these
 * apps ("shop", "stockroom"); missing means everyone. `books`: only for shops that have books. `side`: only for shops
 * that sell things ("products") or take bookings ("services"); a shop that does both sees both. `goods`: the words for a
 * shop that doesn't sell books, used as written.
 */

export const TOPICS = Object.freeze(["Getting started", "Bringing your shop over", "Selling", "Orders", "Stockroom", "Your account"]);

/** @type {readonly Article[]} */
export const ARTICLES = Object.freeze([
  {
    id: "selling-legally",
    topic: "Selling",
    question: "What do I need to sell within the law?",
    answer: ["You're the seller, so the rules of the places you sell to apply to you. This covers what most shops need."],
    steps: [
      "Fill in your name, address and email. The law asks for them on orders and emails.",
      "Write your four policies. Each has a Start from our wording button.",
      "Know the returns rules. You can refuse change-of-mind returns, but never faulty items. Shoppers in Europe and the United Kingdom can cancel within 14 days of delivery.",
      "Register for sales tax when you must. In Canada that's once you pass $30,000 over four quarters. Each US state and other countries have their own line.",
      "Selling in Quebec? Your shop's pages, checkout and policies must also be in French.",
      "Send newsletters only to people who asked. Your sign-up form confirms by email, and every newsletter has a way to stop.",
      "Leave the cookie banner on. Europe, the United Kingdom and Quebec ask for it.",
      "Answer privacy requests within 30 days. They wait under Settings › Your data.",
    ],
    where: ["Settings › Your shop", "Settings › Your data"],
  },
  {
    id: "add-a-book", side: "products",
    topic: "Getting started",
    question: "How do I add my first book?",
    answer: ["A name, a photo and a price are enough to start. Nobody sees it until you publish."],
    steps: [
      "Open Books and press Add book.",
      "Say what it is. Pick a type, or press Start blank.",
      "Name it. Then add a photo or two.",
      "Set the price. It's under Pricing & stock.",
      "Press Publish. The shop tells you if anything is missing.",
    ],
    where: ["Books › Add book"],
  },
  {
    id: "take-bookings", side: "services",
    topic: "Getting started",
    question: "How do I take bookings?",
    answer: ["Add what people can book, say when you're open, then turn bookings on."],
    steps: [
      "Add a service. Open Bookings, press Set up, then Services. Give it a name, a length and a price.",
      "Set your hours. Press Set up, then Hours & rules. People only see times when you're open.",
      "Turn bookings on. The switch is above the calendar.",
      "Check your website. It now shows Book a time, and each booking emails you and the client.",
    ],
    where: ["Bookings"],
  },
  {
    id: "change-shop-type",
    topic: "Your account",
    question: "How do I change what kind of shop I am?",
    answer: ["You can sell products, services or both, and switch any time. Nothing is deleted: products, orders, services, bookings and clients all stay."],
    steps: [
      "Open Settings › Your shop. Press Change type under What you offer.",
      "Pick the new type. The next step shows what stays, what's added and what's hidden.",
      "Choose what happens to your website. Changes go into your draft, so you look before you publish.",
      "Leaving services? Upcoming bookings stay, unless you tick the box to cancel and refund them.",
      "Changed your mind? Switch back is there for 30 days.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "booking-calendar", side: "services",
    topic: "Selling",
    question: "How do I use the bookings calendar?",
    answer: ["The calendar shows your week as hours."],
    steps: [
      "Add a booking yourself. Click an empty time.",
      "Move a booking. Drag it, or pull its bottom edge to make it longer.",
      "Keep time free. Press More, then Block time, for a lunch, a break or a day away.",
      "Book over a taken time. You get a warning first, and clients can't do it.",
      "Answer a client's message. Open it in Messages and press Make a booking. Their details are filled in.",
    ],
    where: ["Bookings", "Messages"],
  },
  {
    id: "booking-hours", side: "services",
    topic: "Selling",
    question: "How do I set my hours, breaks and holidays?",
    answer: ["In Bookings, press Set up, then Hours & rules. Clients only see the times that are left."],
    steps: [
      "Set your weekly hours. Each person on your team can have their own.",
      "Add Holiday hours. They replace your week on those dates, and you can mark a day closed.",
      "Set Most online bookings a day. Clients can't book past it, but you still can.",
      "Need set-up or travel time? Edit the service and set Time before.",
    ],
    where: ["Bookings › Hours & rules"],
  },
  {
    id: "booking-services", side: "services",
    topic: "Selling",
    question: "How do I set up services with several lengths, rooms or a wait?",
    answer: ["In Bookings, press Set up, then Services, and open one. Clients can also book up to three services in one visit."],
    steps: [
      "Several lengths. Press Offer several lengths and give each its own price.",
      "A wait in the middle, like colour setting. Under Processing time, say when you're free, and another client can be seen then.",
      "Rooms and machines. Under Team & rooms, say how many bookings each one takes at once.",
      "Groups and pictures. Give services a group, like Cuts or Colour, and each gets its own heading.",
      "Products used up. Add the cost per visit, and it comes off before commission.",
    ],
    where: ["Bookings › Services", "Bookings › Team & rooms"],
  },
  {
    id: "booking-approve", side: "services",
    topic: "Selling",
    question: "Can I check each booking before it's confirmed?",
    answer: ["Yes, for a service that's free or paid at the shop. Clients then send a request instead of a booking."],
    steps: [
      "Open the service. Turn on Ask me before confirming.",
      "Answer from the Requests box. It's at the top of the calendar.",
      "Answer within two days. After that the request is declined for you. The client gets an email either way.",
    ],
    where: ["Bookings › Services"],
  },
  {
    id: "booking-share", side: "services",
    topic: "Selling",
    question: "How do I share my booking page?",
    answer: ["Open the calendar's More menu and press Share your booking page. Figures then shows where your bookings came from."],
    steps: [
      "Copy a link for Instagram, Facebook or Google. Each says where to paste it.",
      "Put it on another website. Copy the Book now button and paste it where that site takes code.",
      "Print a poster. It has your QR code, for the window or the till.",
      "Show your team. Add a photo and a short bio under Team & rooms, and choose if clients pick who they see.",
    ],
    where: ["Bookings"],
  },
  {
    id: "booking-forms", side: "services",
    topic: "Selling",
    question: "How do I collect forms and keep files for a client?",
    answer: ["Clients sign forms on their booking page. Files you add are only for your team."],
    steps: [
      "Add a form. Open Hours & rules, then Forms before a visit. It can be a health form, a waiver or an agreement.",
      "Ask again each year. Use Sign again.",
      "Keep a file. Open the client under Clients and press Add files.",
    ],
    where: ["Bookings › Hours & rules", "Bookings › Clients"],
  },
  {
    id: "booking-visits", side: "services",
    topic: "Selling",
    question: "Can I go to my clients, or see them by video?",
    answer: ["Yes, both. You choose it for each service."],
    steps: [
      "Go to them. Open the service and turn on Visit them at their place. Clients give their address when they book.",
      "Say how far you go. List the postal codes, and set Time before to your travel time.",
      "See them by video. Clients elsewhere see the times on their own clock, and emails show both.",
    ],
    where: ["Bookings › Services"],
  },
  {
    id: "booking-messages", side: "services",
    topic: "Selling",
    question: "How do clients confirm, and how do I change what my messages say?",
    answer: ["It's all in Bookings. Press Set up, then Hours & rules."],
    steps: [
      "Ask who is coming. Turn on Ask clients to confirm, and the reminder gets a Yes, I'll be there button.",
      "Let them answer by text. Turn on Let clients answer by text. They reply Y to confirm, C to cancel or M to move.",
      "Change the words. Find Emails and texts to clients. Use {client} or {when} to fill in details.",
      "Closed? Turn on Away reply, and people hear when you open again.",
    ],
    where: ["Bookings › Hours & rules"],
  },
  {
    id: "booking-team", side: "services",
    topic: "Selling",
    question: "How do my staff use the bookings calendar?",
    answer: ["Give each person a sign-in that shows only what they need."],
    steps: [
      "Add them under Settings › Team. Front desk sees the day. A Service provider sees their own visits.",
      "Plan who works. Open Shifts & time off, and copy last week to save typing.",
      "Approve time off. They ask from their own sign-in, and clients can't book them on those days.",
      "Let them clock in. Their hours and breaks show under Team pay.",
      "Pay more in a good month. Open a person in Team & rooms and add a step under Their pay.",
    ],
    where: ["Settings › Team", "Bookings › Team & rooms"],
  },
  {
    id: "booking-figures", side: "services",
    topic: "Selling",
    question: "How do I see how my bookings are doing?",
    answer: ["In Bookings, press More, then Figures."],
    steps: [
      "Coming up. The next 30, 60 or 90 days: what's booked, what's paid and what's left to take.",
      "How your team did. Each person's visits, takings, hours and clients who booked again.",
      "No-shows. Who missed a booking, what it cost and which days it happens.",
      "Take it with you. In the calendar's List, choose Past and press Spreadsheet.",
    ],
    where: ["Bookings › Figures"],
  },
  {
    id: "booking-loyalty", side: "services",
    topic: "Selling",
    question: "How do I keep clients coming back?",
    answer: ["These run by themselves once you turn them on under Hours & rules. Anyone who unsubscribed gets none. Points for each visit have their own page, Customers › Points."],
    steps: [
      "Keep in touch. A welcome after a first visit, a birthday note and a \"we miss you\" email.",
      "Promo texts. One text, in the daytime, to clients who ticked \"Text me offers\".",
    ],
    where: ["Bookings › Hours & rules"],
  },
  {
    id: "booking-other-apps", side: "services",
    topic: "Selling",
    question: "How do I connect another calendar or booking tool?",
    answer: ["You can bring your services in, and keep other calendars in step."],
    steps: [
      "Bring your services. Save them as a spreadsheet, then open Services and press From a spreadsheet. They come in hidden.",
      "Add another calendar. Under Hours & rules, Other calendars takes its link. Busy times there can't be booked.",
      "Tell another app. Send bookings to other apps passes on each new, moved or cancelled booking.",
    ],
    where: ["Bookings › Services", "Bookings › Hours & rules"],
  },
  {
    id: "booking-reminders", side: "services",
    topic: "Selling",
    question: "How do booking reminders work, and what do texts cost?",
    answer: ["Everyone who books gets a reminder by email. A text costs about two cents, at cost on your monthly bill. A long one counts as two."],
    steps: [
      "Choose when. Open Hours & rules and say how long before. Add a second reminder if you like.",
      "Add texts. Turn on Send reminders by text too.",
      "Clients choose. Only people who tick Text me reminders and give a mobile number get texts. Replying STOP ends them.",
    ],
    where: ["Bookings › Hours & rules"],
  },
  {
    id: "booking-no-shows", side: "services",
    topic: "Selling",
    question: "How do I stop people missing their bookings?",
    answer: ["Reminders help most, so keep them on. For the rest, open the service."],
    steps: [
      "Ask for money first. Take a deposit or the whole price when they book.",
      "Keep a card on file. Set a missed-visit fee, even for a free service.",
      "Charge the fee. If someone doesn't come or cancels too late, open the booking and charge it in one step.",
    ],
    where: ["Bookings › Services"],
  },
  {
    id: "packs-of-visits", side: "services",
    topic: "Selling",
    question: "Can I sell a pack of visits?",
    answer: ["Yes. The client pays once, gets a code by email, and uses it one visit at a time."],
    steps: [
      "Open the service. Turn on Sell a pack of visits.",
      "Fill it in. Set how many visits, the price and how long people have.",
      "Keep an eye on it. You see how many visits are left, and can close a pack with a refund for the rest.",
    ],
    where: ["Bookings › Services"],
  },
  {
    id: "editions", side: "products",
    topic: "Getting started",
    question: "How do I sell one book in more than one edition?",
    answer: ["Each edition, such as a paperback and a hardcover, has its own price and its own stock."],
    steps: [
      "Open the book. Go to Editions.",
      "Press Add edition. Do it once for each one.",
      "Set each price and stock. Shoppers pick the edition they want on the book's page.",
    ],
    where: ["Books › a book › Editions"],
    goods: {
      question: "How do I sell one product in more than one version?",
      answer: ["Each version, such as a plain and a signed print, has its own price and its own stock."],
      steps: [
        "Open the product. Go to Editions.",
        "Press Add edition. Do it once for each version.",
        "Set each price and stock. Shoppers pick the one they want on the product's page.",
      ],
    },
  },
  {
    id: "sizes-and-colours", side: "products",
    topic: "Getting started",
    question: "How do I sell something that comes in sizes or colours?",
    answer: ["The shop makes one line for every size and colour, each with its own price and stock. A size that runs out shows as sold out."],
    steps: [
      "Open the product. Go to Editions and find Options: size, colour and more.",
      "Name an option, such as Size.",
      "List its choices with commas, such as S, M, L.",
      "Add a second option, such as Colour, if you need one.",
      "Check the price and stock on each line.",
    ],
    where: ["Books › a product › Editions"],
  },
  {
    id: "product-kinds", side: "products",
    topic: "Getting started",
    question: "What is a product kind, and do I have to pick one?",
    answer: [
      "No, the shop suggests one for you. A kind says exactly what something is, such as a mug or a tote bag, so Google shows it in the right place.",
      "It also brings ready-made details to fill in, such as fabric, and shoppers can filter by them.",
    ],
    steps: ["Open the product.", "Press Change beside Product kind. Pick another one.", "Go back any time. Press Use the suggestion."],
    where: ["Books › a product"],
  },
  {
    id: "edit-in-a-table", side: "products",
    topic: "Selling",
    question: "Can I change the prices or stock of many products at once?",
    answer: ["Yes. You see every change before it's saved."],
    steps: [
      "Open Books. Switch from List to Edit in a table.",
      "Type new prices or stock. Every size and colour has its own row.",
      "Save them all at once. Undo puts the old values back.",
      "For a whole group, tick the products. The bar that appears can publish, put on sale, change prices or tag them.",
    ],
    where: ["Books"],
  },
  {
    id: "collections", side: "products",
    topic: "Selling",
    question: "How do I make a collection, like New in or Gift ideas?",
    answer: ["A collection has its own page on your website. A product can be in as many as you like."],
    steps: [
      "Open Collections. Press New collection.",
      "Name it. Add a short description and a picture if you like.",
      "Choose how it fills. I pick them lets you add products by hand. Automatically fills it for you, such as everything under $30.",
    ],
    where: ["Collections", "Books › a product"],
  },
  {
    id: "product-tags", side: "products",
    topic: "Selling",
    question: "What are tags for? Do shoppers see them?",
    answer: ["Tags are private words that help you find and group products, such as summer or staff pick. Shoppers never see them."],
    steps: [
      "Add tags. Open a product and type them in.",
      "Find by tag. Pick one on the Books page to show only those products.",
      "Discount by tag. Choose Books with a tag under Applies to.",
    ],
    where: ["Books", "Discounts"],
  },
  {
    id: "goes-well-with", side: "products",
    topic: "Selling",
    question: "How do I choose what shows under a product as Goes well with?",
    answer: ["The same picks help the bag suggest one more thing."],
    steps: [
      "Open the product. Find Goes well with.",
      "Let the shop pick. Choose for me uses the same collection, then the same category.",
      "Or pick yourself. I'll pick them takes up to four.",
    ],
    where: ["Books › a product"],
  },
  {
    id: "launch-day", side: "products",
    topic: "Selling",
    question: "Can a product go on sale by itself at a set time?",
    answer: ["Yes. Its page counts down, and people can leave their email to hear when it's out."],
    steps: [
      "Open the product. Mark it Coming soon.",
      "Set a Launch time. At that moment it can be bought, and everyone who signed up gets an email.",
      "Show the countdown elsewhere. Add a Countdown section in your website's designer.",
    ],
    where: ["Books › a product", "Online store"],
  },
  {
    id: "order-limit", side: "products",
    topic: "Orders",
    question: "Can I stop one person buying all of something?",
    answer: ["Yes. The product's page shows the limit, and checkout refuses an order over it. Payment links you make yourself aren't limited."],
    steps: [
      "Open the product. Find Stock.",
      "Set Limit per order. It counts every size together.",
      "Limit one size. Each size can have its own limit too.",
    ],
    where: ["Books › a product"],
  },
  {
    id: "product-report", side: "products",
    topic: "Selling",
    question: "How do I see how one product is selling?",
    answer: ["You see the last 90 days: views, times added to a bag, how many sold and the money. Your own test orders never count."],
    steps: [
      "Open the product. Find How it's doing.",
      "Find what isn't moving. On the Books page, pick Not sold in 90 days.",
    ],
    where: ["Books › a product", "Books"],
  },
  {
    id: "running-low", side: "products",
    topic: "Stockroom",
    question: "How do I know when a product or one size is running low?",
    answer: ["The shop watches every product, size and colour. When one runs low you see it on the Books page and in Alerts, and the morning email tells you."],
    steps: ["Open the product. Find Stock.", "Set Running low at. That gives this product its own number."],
    where: ["Books › a product", "Books"],
  },
  {
    id: "what-you-sell",
    topic: "Getting started",
    question: "I sell something different now. Can I change what my shop sells?",
    answer: ["Yes. Your pages and emails change their words at once. Products you already made stay as they are."],
    steps: ["Open Settings › Your shop. Find What you sell.", "Pick what fits. Choose Books and other things if you sell both."],
    where: ["Settings › Your shop"],
  },
  {
    id: "stock-places", side: "products",
    topic: "Stockroom",
    question: "Some of my copies are at a market stall. Can the stockroom track that?",
    answer: ["Yes. Your total never changes when you move copies. When something sells, the place called Main goes down first."],
    steps: [
      "Open the product in the stockroom. Press Move copies.",
      "Say where from, where to and how many. Type a new place the first time, such as Market stall.",
      "Done with a place? Close it, and its copies go back to Main.",
    ],
    plans: ["stockroom"],
  },
  {
    id: "count-stock", side: "products",
    topic: "Stockroom",
    question: "How do I count my stock?",
    answer: ["Count at your own pace. Nothing changes until you finish."],
    steps: [
      "Open Inventory, then Count. Press Count stock.",
      "Press a book and type how many you have. Or press Scan to count and use your camera.",
      "Look at Differences. It shows what doesn't match the records.",
      "Press Finish count to put your stock right. Or press Save for later and carry on another day.",
    ],
    where: ["Inventory"],
  },
  {
    id: "size-guide", side: "products",
    topic: "Getting started",
    question: "How do I add a size guide?",
    answer: ["Shoppers see it next to the sizes on the product's page."],
    steps: [
      "Open the product. Find Size guide in its details.",
      "Type the measurements, or choose a picture of your chart.",
      "Selling clothing or shoes? Press Start from a typical size guide, then change the numbers.",
    ],
    where: ["Books › a product"],
  },
  {
    id: "first-week",
    topic: "Getting started",
    question: "What should I do first?",
    answer: ["Start anywhere. Your shop stays private while you work."],
    steps: [
      "Open Home. It lists what's left: your website, your first book, getting paid, delivery and your web address.",
      "Pick one. Each opens a short page and gets a tick when it's done.",
      "Press Open my shop. It's on Home, ready when you are.",
    ],
    where: ["Overview"],
  },
  {
    id: "your-press",
    topic: "Getting started",
    question: "Where do I put my shop's name, email and address?",
    answer: ["They go on your receipts, labels and contact page."],
    steps: ["Open Settings › Your shop.", "Change what you need, then save. Anything missing is asked for when you open your shop."],
    where: ["Settings › Your shop"],
  },
  {
    id: "google-sign-in",
    topic: "Getting started",
    question: "Do I have to connect Google?",
    answer: ["No. It links your shop to Google's search and shopping tools, and you can do it later. While Google is still approving it, the page says coming soon."],
    steps: ["Open Settings › Google. Press Connect Google.", "Say yes to Google. You come straight back, and the page lists what it linked."],
    where: ["Settings › Google"],
  },
  {
    id: "import-spreadsheet", side: "products",
    topic: "Getting started",
    question: "How do I bring in my books from a spreadsheet?",
    answer: ["You see every book before anything is saved, and each one arrives as a draft."],
    steps: ["Save your list as a CSV file. Most spreadsheet programs have it under Save as or Download.", "Open Books. Press More, then Import a spreadsheet.", "Choose the file. Check the list, then save."],
    where: ["Books"],
  },
  {
    id: "photos", side: "products",
    topic: "Getting started",
    question: "How do I add photos to my books?",
    answer: ["The first photo is the one shoppers see in the shop and in search."],
    steps: ["Open the book.", "Add or drop images. You can pick several at once.", "Drag them into order, then save."],
    where: ["Books"],
  },
  {
    id: "isbn", side: "products",
    topic: "Getting started",
    question: "Where do I put a book's ISBN?",
    answer: ["Bookshops and distributors order by ISBN, and the book's page shows its barcode."],
    steps: ["Open the book.", "Type it in the ISBN box. Dashes and spaces are fine."],
    where: ["Books"],
    books: true,
  },
  {
    id: "publish", side: "products",
    topic: "Getting started",
    question: "How do I put a book on sale?",
    answer: ["Until you publish, only you can see it."],
    steps: ["Open the book.", "Press Publish. The shop tells you if anything is missing, such as a price or a photo.", "Not today? Pick a date, and it goes on sale by itself."],
    where: ["Books"],
  },
  {
    id: "bring-books", side: "products",
    topic: "Bringing your shop over",
    question: "How do I bring my books over from my old shop?",
    answer: [
      "Photos, prices, sale prices, stock and editions all come over. Bringing the same file twice adds nothing twice.",
      "Photos load from your old shop at first, so keep it open until we tell you they're copied.",
    ],
    steps: ["Export your products from your old shop. Don't change the file.", "Open Books here. Press More, then Import a spreadsheet.", "Check the list. Every new book arrives as a draft."],
    where: ["Books › Import a spreadsheet"],
  },
  {
    id: "bring-customers",
    topic: "Bringing your shop over",
    question: "How do I bring my customers over?",
    answer: ["Each person gets a private note with their name, town and what they spent. Notes you already wrote are kept."],
    steps: [
      "Export your customer list from your old shop.",
      "Open Customers here. Press Bring customers over.",
      "Newsletter too? Tick the box to say you have their permission.",
      "Find them under Not ordered here yet, until they order.",
    ],
    where: ["Customers › Bring customers over"],
  },
  {
    id: "old-links",
    topic: "Bringing your shop over",
    question: "Will links to my old shop still work?",
    answer: ["Yes, once your web address leads here. Books you bring over from that shop's file keep their old links."],
    steps: [
      "Open Online store, then URL redirects.",
      "Press Check your old links. It finds pages with no home here and suggests one for each.",
      "Press Bring your own pages over. Pages like About and FAQ arrive as drafts.",
      "Add their photos again, read them through and publish.",
    ],
    where: ["Online store"],
  },
  {
    id: "moving-checklist",
    topic: "Bringing your shop over",
    question: "What can I bring over from my old shop, and in what order?",
    answer: ["Everything here is optional and safe to repeat. Most old shops export each list as a file from their settings or reports. Home shows what's come over and what's left."],
    steps: [
      "Books. Open Books, press More, then Import a spreadsheet.",
      "Customers. Open Customers and press Bring customers over.",
      "Gift cards. Open Gift cards and press Bring gift cards over, so balances still work.",
      "Discount codes. Open Discounts and press Bring codes over. Offers that need setting up by hand are listed.",
      "Past orders. Open Orders and press Bring past orders over. They count in your reports and change no stock.",
      "Pages and old links. Open Online store, then URL redirects.",
    ],
    where: ["Books › Import a spreadsheet", "Customers › Bring customers over", "Gift cards › Bring gift cards over", "Discounts › Bring codes over", "Orders › Bring past orders over"],
  },
  {
    id: "switch-day",
    topic: "Bringing your shop over",
    question: "What do I do on the day I move from my old shop?",
    answer: ["Move once your new shop is open and you've placed a practice order. In this order, shoppers are never without a shop."],
    steps: [
      "Take your last orders in your old shop, then close its checkout.",
      "Check your old links. It's in Online store, under URL redirects.",
      "Connect your web address in Settings › Your shop. We tick off each line as it arrives.",
      "Tell your mailing list where to find you.",
    ],
    where: ["Settings › Your shop", "Online store"],
  },
  {
    id: "own-address",
    topic: "Bringing your shop over",
    question: "Can my shop use my own web address?",
    answer: ["Yes. Your free address keeps working too. Moving from an old shop? Close its checkout first, because your address will lead here instead."],
    steps: [
      "Open Settings › Your shop. Choose Web address.",
      "Have one? Choose I have my own and type it. We find the company that looks after it.",
      "Need one? Choose I want a new one. You see which names are free and what each costs a year, and buy it in your own name.",
      "Add the lines we show you. Each has a Copy button and gets a tick when it arrives.",
      "Wait for the padlock. It takes a few hours, a day at most, and we email you.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "shipping", side: "products",
    topic: "Selling",
    question: "How do I set my shipping prices?",
    answer: ["Shoppers see the price of delivery before they pay. Home tells you if a place or a book has no price yet."],
    steps: [
      "Open Settings › Shipping. Press Prices and places.",
      "Pick where you ship. Each box is a group of places that pay the same. Press Add zone for another.",
      "Type your price. Shoppers in that group pay it at checkout.",
      "Check it. Under Try it, pick a country and see what a shopper there pays.",
      "Save.",
    ],
    where: ["Settings › Shipping"],
    plans: ["shop"],
  },
  {
    id: "get-paid",
    topic: "Selling",
    question: "How do I get paid?",
    answer: ["Money from each sale goes to your own payments account, then to your bank. Colophon never holds your money and never sees a card number."],
    steps: [
      "Open Settings › Payments. Press Set up ways to pay.",
      "Connect your payments account. It asks about you and your bank.",
      "Try it. Press Try a practice order before you tell people.",
    ],
    where: ["Settings › Payments"],
    plans: ["shop"],
  },
  {
    id: "taxes",
    topic: "Selling",
    question: "How do I set up sales tax?",
    answer: ["Answer a few questions and we fill in every rate, with the lower ones for printed books and groceries. Checkout works out the tax from where each shopper is."],
    steps: [
      "Open Settings › Sales tax. Press Set up sales tax.",
      "Say where you're registered. Not yet is fine, and you can change it later.",
      "Know when to register. In Canada that's once sales pass $30,000 over four quarters. In the United States, start with your own state.",
      "Set a rate yourself if you need to. It always stays as you typed it.",
    ],
    where: ["Settings › Sales tax"],
    plans: ["shop"],
  },
  {
    id: "file-sales-tax",
    topic: "Selling",
    question: "How do I file my sales tax?",
    answer: ["The Tax centre adds up each return for you, with your website, till and fair sales in it. Log the sales tax on what you buy too. In Canada it comes off what you owe."],
    steps: [
      "Open Tax & Bookkeeping › Tax centre. The next return is in green.",
      "Press See the return. Copy figures gives you what to type in.",
      "File it on the tax office's own site.",
      "Press I filed it. Add the confirmation number.",
      "Press I paid it when the money goes, in parts if you like.",
    ],
    where: ["Tax & Bookkeeping › Tax centre"],
    plans: ["shop"],
  },
  {
    id: "close-a-month",
    topic: "Selling",
    question: "How do I close a month in my books?",
    answer: ["A closed month can't be changed by mistake. A website order that arrives late still comes in, and the month says so."],
    steps: [
      "Open Tax & Bookkeeping. Pick a month under Your year, month by month.",
      "Finish what it lists, such as receipts or a payout that doesn't match.",
      "Press Close and confirm.",
      "Need to fix something? Press Open it again, make the change, then close it.",
    ],
    where: ["Tax & Bookkeeping › Overview"],
    plans: ["shop"],
  },
  {
    id: "check-against-bank",
    topic: "Selling",
    question: "How do I check my books against my bank?",
    answer: ["Lines already in your books are found for you. Adding the same file twice is fine."],
    steps: [
      "Download your transactions from your bank's website, as a spreadsheet.",
      "Open Money in and out. Press Add a bank file and choose it.",
      "Answer What is this? for each line, such as a cost, a bill or something personal.",
      "Look for Agrees with the bank. If it doesn't, press find it.",
    ],
    where: ["Tax & Bookkeeping › Money in and out"],
    plans: ["shop"],
  },
  {
    id: "costs-for-income-tax",
    topic: "Selling",
    question: "How do I claim my car, my home or a big purchase?",
    answer: ["We work out the part that belongs to the shop, for your income tax return. Tax rules change, so check the amounts before you send it."],
    steps: [
      "Open Expenses and receipts, then Drives and home.",
      "Log your drives as you make them.",
      "Press Add your home. Type the size of the room and what your home costs in a year.",
      "For a computer or a kiln, log the cost, open its menu and choose It's a big purchase. Then pick how it's claimed.",
    ],
    where: ["Tax & Bookkeeping › Expenses and receipts"],
    plans: ["shop"],
  },
  {
    id: "income-tax-return",
    topic: "Selling",
    question: "What do I need for my income tax return?",
    answer: ["Your year is laid out in the order of the tax form. We add up your figures, but don't work out the tax or send the return."],
    steps: [
      "Open Tax & Bookkeeping › Tax centre, then Income tax.",
      "Say who runs the shop under What you run. Your dates then show, and we email you before each one.",
      "Clear the orange list. Count your stock, and pick a line for any cost that has none.",
      "Avoid counting twice. If you typed what products cost to make and also logged the materials, choose Leave it out.",
      "Press Copy all, or type the figures in.",
    ],
    where: ["Tax & Bookkeeping › Tax centre", "Settings › Emails"],
    plans: ["shop"],
  },
  {
    id: "pay-makers",
    topic: "Selling",
    question: "How do I pay the people whose work I sell?",
    answer: ["The page keeps count of what each person earned and what you owe. They never see anything about your buyers."],
    steps: [
      "Open Tax & Bookkeeping › Shares and royalties. Can't see it? Turn on Other people's work in Settings › Your shop.",
      "Press Add a maker. Pick what they made and their part of each sale.",
      "Send the money your usual way, then press Pay and write down the day.",
      "Press Send statements. Each person gets what sold and what is owed.",
      "At the end of the year, press See the slips. It says who needs one and what goes in it.",
    ],
    where: ["Tax & Bookkeeping › Shares and royalties", "Settings › Your shop"],
    plans: ["shop"],
  },
  {
    id: "reports-and-tax-pack",
    topic: "Selling",
    question: "Where are my reports, and what is the tax pack?",
    answer: ["The tax pack is your whole year in one file: every report, sale, cost, return and receipt."],
    steps: [
      "Open Tax & Bookkeeping › Reports.",
      "Pick one, such as Profit and loss. Press Print or Spreadsheet to take it with you.",
      "Press Get the tax pack. It first tells you what's missing.",
      "Share it. Someone with the Accountant role in Settings › Team can read and download, never change.",
    ],
    where: ["Tax & Bookkeeping › Reports", "Settings › Team"],
    plans: ["shop"],
  },
  {
    id: "sales-tax-states",
    topic: "Selling",
    question: "When do I charge sales tax in another US state?",
    answer: ["Once your sales to that state pass its line. For most that's $100,000 in a year, and some also count 200 orders. The Tax centre and the Monday email warn you."],
    steps: [
      "Get the state's sales tax permit.",
      "Add the state in Settings › Sales tax. Checkout then charges the right rate for each address.",
      "Selling to a shop that resells? Add its certificate number on the stockist's page, and its invoices carry no tax.",
    ],
    where: ["Settings › Sales tax", "Tax & Bookkeeping › Tax centre", "Stockists"],
    plans: ["shop"],
  },
  {
    id: "gst-hst-payments",
    topic: "Selling",
    question: "How do I pay my GST/HST, and in instalments?",
    answer: ["Pay the Canada Revenue Agency the way you always do. When the payment shows in your bank lines, it's matched to its return."],
    steps: [
      "Owed $3,000 or more last year, and file once a year? The Tax centre shows four instalments and when each is due.",
      "Press I paid an instalment after each one.",
      "On the Quick Method? Tick Big purchase I'll keep for years on equipment, and its GST/HST comes off what you owe.",
    ],
    where: ["Tax & Bookkeeping › Tax centre", "Tax & Bookkeeping › Money in and out"],
    plans: ["shop"],
  },
  {
    id: "sell-on-social",
    topic: "Selling",
    question: "Can I sell on Instagram, Facebook, Pinterest or TikTok?",
    answer: ["Yes. Your products go to each one's shop, so people can buy from your posts."],
    steps: ["Open Channels. Connect the accounts you use.", "Open Social posts. Post a product now, or pick a time."],
    where: ["Channels", "Social posts"],
    plans: ["shop"],
  },
  {
    id: "sell-on-ebay",
    topic: "Selling",
    question: "Can I sell on eBay too?",
    answer: ["Yes, once eBay shows in Channels. eBay takes the payment and makes any refund. The order shows in Orders with your others, and stock goes down in both places."],
    steps: ["Open Channels. Choose eBay, then connect your seller account.", "Press List products. Tick what to list.", "Check the category and details. We fill in what we know.", "Pack the order from Orders. eBay gets the tracking number."],
    where: ["Channels"],
    plans: ["shop"],
  },
  {
    id: "sell-on-amazon",
    topic: "Selling",
    question: "Can I sell on Amazon too?",
    answer: ["Yes, once Amazon shows in Channels. You need an Amazon seller account on its Professional plan. Amazon takes the payment and makes any refund. The order shows in Orders with your others."],
    steps: ["Open Channels. Choose Amazon, then connect your seller account.", "Press List products. Tick what to list.", "Say which one it is on Amazon. A barcode finds it for you.", "Not on Amazon yet? Add it there first, then come back.", "Pack the order from Orders. Add a tracking number, because Amazon asks for one."],
    where: ["Channels"],
    plans: ["shop"],
  },
  {
    id: "make-an-ad",
    topic: "Selling",
    question: "How do I advertise my products?",
    answer: ["Make the ad here, once you have connected a place that shows ads. That place bills your own card. You set the most it can spend a day and the day it ends."],
    steps: ["Switch Ads on in Settings › Your shop, under Extra features.", "Open Ads. Press New ad.", "Choose where it shows. Then pick your products.", "Set the amount a day and how long. The most it can cost is shown before you start.", "Come back to see what it sold. Pause or end it any time."],
    where: ["Ads"],
    plans: ["shop"],
  },
  {
    id: "policies",
    topic: "Selling",
    question: "Which store policies does my shop need?",
    answer: ["Four: shipping, returns, privacy and terms. The law and the card companies ask for them, so your shop won't open without all four."],
    steps: ["Open Settings › Your shop. Find Store policies.", "Press Start from our wording. Do it for each one.", "Change what doesn't fit, then save."],
    where: ["Settings › Your shop"],
    plans: ["shop"],
  },
  {
    id: "look",
    topic: "Selling",
    question: "How do I change how my shop looks?",
    answer: ["Shoppers see nothing until you publish, and you can go back to your old website for 30 days."],
    steps: [
      "Open Online store. Your website is at the top.",
      "Change its colours with the dots.",
      "Try another one. Click it under Choose a website and walk around its sample shop.",
      "Press Use this website. It goes in your draft, with your own products.",
      "Press Open designer to change words, photos and sections. Then Publish.",
    ],
    where: ["Online store"],
    plans: ["shop"],
  },
  {
    id: "words",
    topic: "Selling",
    question: "How do I change the words on my shop?",
    answer: ["Every button, message and heading shoppers see can be your own words. They go live when you publish."],
    steps: ["Open Online store. Press Open designer.", "Choose Text & labels in the ⋯ menu.", "Write your words, then Publish."],
    where: ["Online store"],
    plans: ["shop"],
  },
  {
    id: "discounts",
    topic: "Selling",
    question: "How do I make a discount code?",
    answer: ["A code works as soon as you create it, and you can pause it any time."],
    steps: [
      "Open Discounts. Press New discount.",
      "Name the code. It's what shoppers type at checkout.",
      "Choose what they get, such as money off or free shipping.",
      "Add rules if you like. Set dates, a minimum spend or one use per customer.",
      "Press Create discount.",
    ],
    where: ["Discounts › New discount"],
    plans: ["shop"],
  },
  {
    id: "pre-orders", side: "products",
    topic: "Selling",
    question: "Can I take pre-orders for a book that isn't out yet?",
    answer: ["Yes. Shoppers buy it straight away, and the order waits in Orders until it's out."],
    steps: ["Open the book. Set its publication date.", "Turn on Take pre-orders until the publication date.", "Send the orders once it's out."],
    where: ["Books › a book"],
    plans: ["shop"],
  },
  {
    id: "email-sender",
    topic: "Selling",
    question: "Which address do my order emails come from?",
    answer: ["They go out from us under your shop's name, and replies come to you. Once you connect your own web address, they can come from it. There's no password to find."],
    where: ["Settings › Emails"],
    plans: ["shop"],
  },
  {
    id: "test-order",
    topic: "Selling",
    question: "How do I try an order before real shoppers do?",
    answer: ["No real money moves, and practice orders never count in your sales. You can do it while your shop is still private."],
    steps: [
      "Open Settings › Payments. Press Try a practice order.",
      "Buy a book in your own shop. Use the practice card shown there, within the hour.",
      "Look at the confirmation email.",
      "Refund the order. Each step ticks itself.",
    ],
    where: ["Settings › Payments"],
    plans: ["shop"],
  },
  {
    id: "refund-order",
    topic: "Orders",
    question: "How do I refund or cancel an order?",
    answer: ["The money goes back to the customer's card and they get an email. It can take a few days to show."],
    steps: [
      "Open the order in Orders.",
      "Press the three dots at the top, then Refund order.",
      "Type how much and pick a reason. Tick the box if the copies go back into stock.",
      "Press Review refund, check it and confirm.",
    ],
    where: ["Orders"],
    plans: ["shop"],
  },
  {
    id: "open-shop",
    topic: "Getting started",
    question: "How do I open my shop to shoppers?",
    answer: ["Until you do, shoppers see an under-construction page."],
    steps: [
      "Open Home. Press Open my shop.",
      "Let it check. It fills in what it can, such as your policies, and takes you to anything missing.",
      "Close it again any time. That's Store status in Settings › Your shop.",
    ],
    where: ["Overview", "Settings › Your shop"],
    plans: ["shop"],
  },
  {
    id: "share",
    topic: "Selling",
    question: "How do I tell people my shop is open?",
    answer: ["Share your shop's web address in your newsletter, on social media and at your next event. Every book has its own page, so you can link straight to a new one."],
    where: ["Newsletter", "Social posts"],
    plans: ["shop"],
  },
  {
    id: "new-order", side: "products",
    topic: "Orders",
    question: "What happens when someone places an order?",
    answer: ["You and the customer each get an email, the order appears in Orders, and the stock goes down by itself."],
    where: ["Orders"],
    plans: ["shop"],
  },
  {
    id: "send-order", side: "products",
    topic: "Orders",
    question: "How do I send an order and let the customer know?",
    answer: ["The customer gets an email when you mark it shipped, with the tracking number if you have one."],
    steps: [
      "Open Orders. Pick one that says Ready to pack.",
      "Tick each thing as it goes in the box.",
      "Press Mark as packed.",
      "Buy a label, or type a tracking number.",
      "Press Mark as shipped.",
    ],
    where: ["Orders"],
    plans: ["shop"],
  },
  {
    id: "fairs", side: "products",
    topic: "Stockroom",
    question: "How do I sell at a fair or a market?",
    answer: ["Fair sales come off the same stock as your website, so you never sell a copy twice."],
    steps: ["Open your admin on your phone.", "Press Start fair mode. It shows only the till, your QR codes and a stock check.", "Add each sale as you make it.", "Leave fair mode when you're done."],
    plans: ["stockroom"],
  },
  {
    id: "till-customer", side: "products",
    topic: "Stockroom",
    question: "Can customers use store credit or a gift card in person?",
    answer: ["Yes. Add the customer to the sale and the till shows what they can use. This needs a signal; the rest of the till works without one."],
    steps: [
      "On the Till, press Add the customer and type their name, email or phone.",
      "Press Charge, then switch on the credit, gift card or reward they want to use.",
      "For a gift card on its own, press Scan or type a gift card.",
      "Choose how they pay the rest.",
      "To serve someone else first, press Hold and give the sale a name.",
      "To see who sold what, open More and add names under Who's selling.",
    ],
    plans: ["stockroom"],
  },
  {
    id: "stock-everywhere", side: "products",
    topic: "Stockroom",
    question: "How do I keep my stock right on the website and in the stockroom?",
    answer: ["You don't need to do anything. There's one count: website sales come off it, and the website shows it."],
    steps: ["To check one book, open it. Look at Stock and sales.", "Not matched yet? Press Match them."],
    where: ["Books › a book › Stock and sales"],
    plans: ["shop", "stockroom"],
  },
  {
    id: "team",
    topic: "Your account",
    question: "Can someone help me run the shop?",
    answer: ["Yes. They sign in with their own Google email address."],
    steps: [
      "Open Settings › Team. Add their email.",
      "Pick what they can do. Staff can do everything except the team, payment and email settings.",
      "Other roles see less. Authors see only their own books. An Accountant reads and downloads.",
      "Taking bookings? Front desk runs the day. A Service provider sees only their own visits.",
    ],
    where: ["Settings › Team"],
  },
  {
    id: "copy-of-everything",
    topic: "Your account",
    question: "How do I get a copy of my books, orders and customers?",
    answer: ["Your shop is backed up every night, and you can keep your own copy any time."],
    steps: ["For everything in one zip, open Settings › Your data.", "For your orders or customers alone, open that page. Press More, then Export CSV."],
    where: ["Settings › Your data", "Orders", "Customers"],
  },
  {
    id: "close-shop",
    topic: "Your account",
    question: "How do I cancel my plan and close my shop?",
    answer: [
      "It's all on the Close shop page. If you've paid for this month, your shop stays open until that time ends. A free trial closes right away.",
      "For 90 days after, you can sign in, download everything or open again. We email you 30 and 7 days before it's deleted for good.",
    ],
    steps: [
      "Open Settings › Close shop.",
      "Press Download your shop. You get one zip with your products, customers, orders, pages, settings and photos.",
      "Press Close shop, then Yes, close my shop.",
      "Check the dates under What happens next.",
    ],
    where: ["Settings › Close shop"],
  },
  {
    id: "what-help",
    topic: "Your account",
    question: "What help can I get from Colophon?",
    answer: [
      "Ask a person and they answer in writing. We fix anything that doesn't work, help when bringing your shop over goes wrong, and answer questions about your bill.",
      "We don't do setup calls, data entry or design work. Every setup step has a written answer here instead.",
    ],
  },
  {
    id: "customer-accounts",
    topic: "Selling",
    question: "How do customer accounts work?",
    answer: ["Customers sign in with a code sent to their email, or with Google. Their orders are already there. Nobody has to sign in to buy."],
    steps: [
      "Open Settings › Customer accounts. Choose what customers can do.",
      "Answer their requests. They can ask to cancel or return an order, and nothing changes until you say yes.",
      "No Account link on your website? The page tells you and takes you to the designer to show it.",
      "See who has one. Open Customers, press Filter and choose Has an account.",
    ],
    where: ["Settings › Customer accounts", "Customers"],
  },
  {
    id: "checkout-questions",
    topic: "Selling",
    question: "Can I ask for a delivery date or a name to engrave?",
    answer: ["Yes. You can ask for a date, a few words, a choice, or yes or no, on every order or only for some products."],
    steps: [
      "Open Settings › Checkout questions.",
      "Pick the kind of answer you need.",
      "Type your question. For a date, choose the weekdays you deliver and the days of notice you need.",
      "Press Add question.",
      "Find the answers at the top of each order, on its packing slip and in the emails you both get.",
    ],
    where: ["Settings › Checkout questions"],
  },
  {
    id: "shop-rules",
    topic: "Selling",
    question: "Can my shop do small jobs by itself?",
    answer: ["Yes. Six ready-made rules can mark big orders, remind you to add a card, group your regulars, hide what sold out, warn you about late orders or hold ones going abroad. Each stays off until you turn it on, and none writes to your customers."],
    steps: [
      "Open Settings › Rules.",
      "Read the line under a rule. It says who it would have caught this month.",
      "Press Change to set your own amount, days or words.",
      "Turn on the switch beside the rule.",
    ],
    where: ["Settings › Rules"],
  },
  {
    id: "trade-accounts",
    topic: "Selling",
    question: "Can I sell to other shops at lower prices?",
    answer: ["Yes. Trade accounts give other shops their own prices, a smallest order if you want one, and time to pay. Everyone else keeps seeing your normal prices."],
    steps: [
      "Turn on Trade accounts in Settings, under What you offer.",
      "Open Customers › Trade accounts. Press Set your trade prices.",
      "Type a percent off for any amount, then more off for larger amounts.",
      "Press Add a shop and type its email address. We email them where to order.",
      "Answer shops that ask from your website. They wait on the same page.",
    ],
    where: ["Customers › Trade accounts"],
  },
  {
    id: "points",
    topic: "Selling",
    question: "How do I thank customers who come back?",
    answer: ["Turn on Points. Customers earn them when they buy, online or at the till, and get a money-off code by email when they have enough."],
    steps: [
      "Turn on Points in Settings, under What you offer.",
      "Open Customers › Points. Press Change to say what they spend and what they get off.",
      "Press Pick a week to make points count double or triple on quiet days.",
      "Turn on A birthday treat to send money off once a year. Customers add the day in their account.",
    ],
    where: ["Customers › Points"],
  },
  {
    id: "country-prices",
    topic: "Selling",
    question: "How do I set prices for other countries?",
    answer: ["Turn on Prices by country. Shoppers there see your price in their money and pay exactly that. Anywhere you don't set sees your home prices at the day's rate."],
    steps: [
      "Turn on Prices by country in Settings, under What you offer.",
      "Open Books › Prices by country and pick a place.",
      "Ask more or less than at home, and pick how prices are rounded.",
      "Type a price on any product that needs its own. Empty it to go back.",
      "Press Save prices.",
    ],
    where: ["Books › Prices by country"],
  },
  {
    id: "languages",
    topic: "Selling",
    question: "Can people read my shop in another language?",
    answer: ["Yes: Spanish, French or German. Buttons, checkout and order emails are done for you. You write your own words, like product names."],
    steps: [
      "Turn on More languages in Settings, under What you offer.",
      "Open Online store › Languages and press Start writing.",
      "Write each part beside the original, then Save, next product.",
      "Switch the language on. A menu to choose it shows on your website.",
      "Anything you haven't written shows in your shop's own language.",
    ],
    where: ["Online store › Languages"],
  },
  {
    id: "own-reports",
    topic: "Selling",
    question: "Can I build my own sales report?",
    answer: ["Yes. Pick what to count, how to split it, the dates and which customers, and save the ones you like. You can also note what happened on a day and see what it did to sales."],
    steps: [
      "Turn on Reports and notes in Settings, under What you offer.",
      "Open Analytics › Your reports and change any white word in the sentence.",
      "Press Save this report to keep it, or Download for a spreadsheet.",
      "Open Analytics › Notes and press Add a note for a newsletter, an offer or a day you were closed.",
      "Each note shows what you took from that day, beside the days before it.",
    ],
    where: ["Analytics"],
  },
  {
    id: "change-paid-order",
    topic: "Orders",
    question: "Can I change an order after it's paid?",
    answer: ["Yes, until it's sent. You see what the customer owes or gets back before you save."],
    steps: [
      "Open the order.",
      "Open its More menu and choose Change order.",
      "Change how many, swap one product for another, or take something off the price.",
      "Check the total, then save. If they owe more, they get an email with a link to pay.",
    ],
    where: ["Orders"],
  },
  {
    id: "customer-asked-bank",
    topic: "Orders",
    question: "What if a customer asks their bank for the money back?",
    answer: ["The bank asks for your side, and it has a last day to answer. The order shows that day and the proof you already have. You can answer only once."],
    steps: [
      "Open the order. The bank's question is near the top.",
      "Check the proof. Add a photo or file if it helps.",
      "Write your side in a few words: what you sent, and when.",
      "Press Send to the bank. If answering costs a fee, you see it first.",
      "Wait for our email. Banks often take two to three months to decide.",
    ],
    where: ["Orders"],
  },
  {
    id: "refer-a-shop",
    topic: "Your account",
    question: "How do I refer another shop?",
    answer: ["When a new shop starts from your link and pays its first bill, you each get a month's fee free. What your shop uses is still billed."],
    steps: ["Open Settings › Refer a shop. Copy your link.", "Send it to them.", "Watch how far each shop has got. Your free month comes off the next bill by itself."],
    where: ["Settings › Refer a shop"],
  },
  {
    id: "trial-ends",
    topic: "Your account",
    question: "What happens when my free trial ends?",
    answer: ["With a card added, your plan carries on. Without one, your shop pauses and everything is kept for 60 days."],
    steps: ["Open Settings › Plan & billing. Add a card.", "Paused already? Adding a card opens your shop again, billed from that day."],
    where: ["Settings › Plan & billing"],
  },
]);

/**
 * The answer for each step of the shop's setup guide, Set up your shop (apps/shop/src/app/admin/firstWeek.ts, `StepId`). A new step
 * there fails help.test.js until it has an answer here.
 */
export const CHECKLIST_ANSWERS = Object.freeze({
  logo: "look",
  look: "look",
  "add-books": "add-a-book",
  "bring-books": "bring-books",
  "import-spreadsheet": "import-spreadsheet",
  shipping: "shipping",
  taxes: "taxes",
  payments: "get-paid",
  policies: "policies",
  address: "own-address",
  practice: "test-order",
  open: "open-shop",
  google: "google-sign-in",
  channels: "sell-on-social",
  switch: "switch-day",
  "add-services": "take-bookings",
  hours: "take-bookings",
  "booking-page": "take-bookings",
  tell: "share",
  "first-order": "send-order",
  more: "add-a-book",
});

/** True for a shop with no books at all: not a books shop, and not one that sells books and other things. */
const noBooks = (sells) => !sellsBooks(sells) && sells !== "mixed";

/** One article in a shop's words: its `goods` words as written, the rest through `w`. */
function worded(a, w) {
  const goods = a.goods || {};
  return {
    ...a,
    question: goods.question ?? w(a.question),
    answer: goods.answer ?? a.answer.map(w),
    ...(a.steps ? { steps: goods.steps ?? a.steps.map(w) } : {}),
    ...(a.where ? { where: a.where.map(w) } : {}),
  };
}

/**
 * The articles for a plan ("both", "shop" or "stockroom"); everyone gets the ones with no plan. `sells` is the shop's
 * answer to "What do you sell?": a books shop (or no answer) gets the articles exactly as written. `kind` is the
 * shop's type ("products", "services" or "both"); a product shop sees no booking answers and a services shop no
 * stock or shipping ones. Missing means every answer.
 */
export function articlesFor(plan, sells = null, kind = null) {
  const apps = plan === "both" ? ["shop", "stockroom"] : [plan];
  const list = ARTICLES.filter((a) => (!a.plans || a.plans.some((p) => apps.includes(p))) && !(a.books && noBooks(sells))
    && !(a.side && kind && kind !== "both" && a.side !== kind));
  if (sellsBooks(sells)) return list;
  const w = wordsFor(sells);
  return list.map((a) => worded(a, w));
}

const fold = value => value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’']/g, " ");

function terms(text) {
  return [...new Set(fold(String(text || "")).split(/[^a-z0-9]+/).filter(w => w.length > 1))];
}

/** Exact searches require every term. Recovery suggestions require a meaningful question match. */
export function searchArticles(text, list = ARTICLES, { related = false } = {}) {
  const words = terms(text);
  if (!words.length) return related ? [] : [...list];
  const significant = related ? words.filter(w => w.length >= 4 && !["what", "does", "with", "from", "this", "your", "have", "where", "comment", "pour", "dans", "avec", "quoi", "vous"].includes(w)).slice(0, 20) : words;
  const matches = [];
  for (const item of list) {
    const title = fold(item.question);
    const body = fold([...item.answer, ...(item.steps || []), ...(item.where || [])].join(" "));
    let score = 0;
    let inTitle = false;
    for (const word of significant) {
      if (title.includes(word)) {
        score += 3;
        inTitle = true;
      } else if (body.includes(word)) score++;
      else if (!related) { score = 0; break; }
    }
    if (score && (!related || inTitle)) matches.push({ item, score });
  }
  return matches.sort((a, b) => b.score - a.score).map(match => match.item);
}
