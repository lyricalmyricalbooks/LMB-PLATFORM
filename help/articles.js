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
// Words here are customer-facing: plain words, short sentences, no code or tool names, never a rival's name. Every
// "where to click" path names real admin pages (help.test.js checks them against the shop's menu). Say only what the
// shop does today; when something isn't built yet, say so and say what to do instead.

import { sellsBooks, wordsFor } from "./sells.js";

/**
 * @typedef {{ id: string, topic: string, question: string, answer: string[], steps?: string[], where?: string[], plans?: string[], books?: boolean, side?: "products" | "services", goods?: { question?: string, answer?: string[] } }} Article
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
    answer: [
      "Your press is the seller, so the shopping, privacy and tax rules of the places you sell to apply to you. This is a short list of what most presses need.",
      "Fill in your own name, address and email under Settings › Your shop. Every order email and shipping label shows them, and the law asks for them.",
      "Write your shipping, returns, privacy and terms pages. Each has a Start from our wording button, and your shop won't open until all four have words.",
      "Your returns page can say no to change-of-mind returns, but shoppers always keep their rights for faulty items. Shoppers in Europe and the United Kingdom can cancel within 14 days of delivery.",
      "In Canada, register for GST/HST once your sales pass $30,000 over four quarters. Quebec and British Columbia have their own sales tax lines. In the United States, register for sales tax in your own state before you sell there; each other state has its own line of sales before you must register.",
      "Selling to another country, such as Canada, the United States, Europe, the United Kingdom or Australia, can bring its own sales tax or VAT once your sales there pass a line. Check that country's line before you sell a lot there.",
      "Selling to shoppers in Quebec means your shop's pages, checkout and policies must also be in French. Your shop can translate its pages for you; check the wording before you rely on it.",
      "Send newsletters only to people who asked for them. Your sign-up form already asks them to confirm by email, and every newsletter has a way to stop.",
      "Your shop asks shoppers before it counts their visits. Leave the cookie banner on if you sell to Europe, the United Kingdom or Quebec.",
      "When a shopper asks for a copy of their details or to be deleted, answer within 30 days under Settings › Your data › Privacy requests.",
    ],
    where: ["Settings › Your shop", "Settings › Your data"],
  },
  {
    id: "add-a-book", side: "products",
    topic: "Getting started",
    question: "How do I add my first book?",
    answer: [
      "Open Books and press Add book. A title, a price and a photo are enough to start. You can fill in the rest later.",
      "A new book starts as a draft, so shoppers can't see it yet. When it's ready, choose Publish. The shop checks the book first and tells you if anything is missing.",
    ],
    where: ["Books › Add book"],
  },
  {
    id: "take-bookings", side: "services",
    topic: "Getting started",
    question: "How do I take bookings?",
    answer: [
      "Open your calendar and add what people can book under Services: a name, how long it takes and a price. Then set your opening hours under Hours and rules, so people are only offered times when you're open.",
      "When you're ready, turn Bookings on with the switch at the top of the calendar. Your website then shows Book a time, and every booking lands in your calendar with an email to you and to the person who booked.",
    ],
  },
  {
    id: "change-shop-type",
    topic: "Your account",
    question: "How do I change what kind of shop I am?",
    answer: [
      "Your shop is a Product shop, Services (people book a time with you), or Products and services. To change it, open Settings › Your shop and press Change type under What you offer.",
      "Pick the new type and answer the one question it needs, such as what people book. The next step shows what stays, what's added to your menu and what's hidden. Nothing is deleted: products, orders, services, bookings and clients all stay.",
      "Then choose how your website changes. Keep your design and its matching version goes into your website's draft, so you can look it over before you publish. Your own design always stays as it is.",
      "Leaving services? Upcoming bookings stay unless you tick the box to cancel them, which refunds each person in full and emails them.",
      "Changed your mind? Switch back is right there under What you offer for 30 days, and puts your type and website back.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "booking-calendar", side: "services",
    topic: "Selling",
    question: "How do I use the bookings calendar?",
    answer: [
      "Your calendar shows the week as hours. Click an empty time to book someone in, or drag a booking to move it. Pull its bottom edge to make it longer.",
      "Press Block time to keep clients out of a lunch, a break or a day away, once or every week. You can still book over blocked time yourself.",
      "A taken time can be booked over after a warning, when you know you can see both clients.",
      "For a service with a wait in the middle, like colour setting, turn on Processing time. Clients can then book a short service with you during that wait.",
      "If you need set-up or travel time before a service, set Time before when you edit it. That much time is kept free before each booking, so nobody is booked right up to it.",
      "For different hours on a few dates, like December or a long weekend, add Holiday hours under Hours & rules. They replace your weekly hours on those days, and you can mark a day closed. Each person on your team can have their own too.",
      "To keep a day from getting too full, set Most online bookings a day under Hours & rules. Once a day has that many, clients can't book it online, but you can still add more yourself.",
      "A room or machine that takes more than one booking at once, like three massage tables or two kilns, can say so under Team & rooms › Rooms and equipment. Pick how many it takes at once, and it fills only when all are in use.",
      "Clients can book several services in one visit, like a cut and a colour, with up to three services one after another. The calendar shows each service as its own card, and moving one moves the whole visit. A service can also come in several lengths, each with its own price. Open the service and press Offer several lengths. To sort your services, give each one a group, like Cuts or Colour, and a picture. Your booking page shows each group under its own heading.",
      "Under Team & rooms, give each person a photo and a short bio, and they show on your booking page. On your booking page lets clients pick who they see, book anyone available with no picking, or hide names from clients altogether.",
      "If you have another website, press Share above the calendar and copy the Book now button. Paste it where that website takes code. Clients then book on top of your page without leaving it, and on a phone it opens in a new tab.",
      "To check each booking before it's confirmed, open a free or pay-at-the-shop service and turn on Ask me before confirming. Clients then send a request, and you have two days to accept or decline it from the Requests box at the top of the calendar. A request you don't answer in time is declined for you, and the client gets an email either way.",
      "Share also has a link for each of Instagram, Facebook and Google, with where to paste it. Print a poster puts your QR code on a page for the window or the till. Figures then shows where your bookings came from.",
      "Clients who sign in to their account on your website see a Your bookings box. It lists what they have coming up and their past visits, with Open to move or cancel one and Book again.",
      "To move from another booking tool, export its services as a spreadsheet. Under Services, press Bring your services from a spreadsheet and choose the file. They come in hidden, so you can check each one first.",
      "Under Hours & rules, Forms before a visit holds a health form, a waiver or an agreement. Clients sign each one on their booking page. Set Sign again to ask once a year.",
      "Open a client under Clients to keep files with them, like a signed contract or a doctor's note. Press Add files and choose PDFs, documents or pictures. Only your team can open them.",
      "If you go to your clients, open the service and turn on Visit them at their place. Clients then give their address when they book. List the postal codes you travel to, and set Time before to your travel time.",
      "For a video call service, clients in another time zone see the times on their own clock, with a link to switch to yours. Their emails show both times.",
      "To know who is coming, open Hours & rules and turn on Ask clients to confirm. The reminder email then has a Yes, I'll be there button. Your calendar marks each booking Confirmed or Not confirmed.",
      "With text reminders on, turn on Let clients answer by text. Clients reply Y to confirm, C to cancel or M to move, and your calendar follows within a few minutes.",
      "To change what booking emails and texts say, open Hours & rules and find Emails and texts to clients. Write in English and French, and use {client} or {when} to fill in details.",
      "When a client asks for a time in Messages, open their message and press Make a booking. Their name, email, phone and the service they named are filled in for you.",
      "To answer messages while you're closed, open Hours & rules and turn on Away reply. People who write through your contact form then hear back at once, with the time you open again.",
      "To take your past visits away as a spreadsheet, open the calendar's List, choose Past and press Spreadsheet. Pick the days, and keep only the no-shows if you like.",
      "Someone who only answers the door or does the visits can have the Front desk or Service provider role under Settings › Team. They sign in and see just the day's bookings.",
      "People on the Front desk or Service provider role clock in and out, with breaks, when they sign in. Their hours show under Team pay, times their hourly rate if they have one.",
      "Plan who works when under Bookings › Shifts & time off, and copy last week to save typing. Your team sees their shifts when they sign in.",
      "Your team asks for time off from their own sign-in. Approve it under Shifts & time off, and clients can't book them on those days.",
      "To pay a higher share in a good month, open a person in Team & rooms and add a step under Their pay. The higher share counts only on takings above that amount.",
      "If a service uses product, like colour or wax, add what it costs per visit in the service. Team pay takes it off before working out commission.",
      "On a phone, a service provider's own day shows their next client first. They can check them in, take payment and keep a note on the visit.",
      "Bookings › Figures › Coming up shows the next 30, 60 or 90 days: bookings, what they're worth, what's paid and what's left to take. Save it as a spreadsheet.",
      "Bookings › Figures › How your team did shows each person's visits, takings, hours and how many of their clients booked again, for this month or longer.",
      "Bookings › Figures › No-shows shows who missed a booking, what it cost and which days it happens. Clients who miss twice or more are marked.",
      "Bookings › Hours & rules › Keep in touch sends a welcome after a first visit, a birthday note and a \"we miss you\" email. Clients who unsubscribed get none.",
      "Bookings › Hours & rules › Loyalty points gives clients points for visits and orders. At the level you set, they get a money-off code by email.",
      "Bookings › Hours & rules › Promo texts sends one text to clients who ticked \"Text me offers\". It goes out in the daytime, at most once a day.",
      "Bookings › Hours & rules › Other calendars takes a link to an Outlook, Apple or other calendar. Clients can't book the times it shows busy.",
      "Bookings › Hours & rules › Send bookings to other apps sends each new, moved or cancelled booking to a web address another app gives you.",
    ],
  },
  {
    id: "booking-reminders", side: "services",
    topic: "Selling",
    question: "How do booking reminders work, and what do texts cost?",
    answer: [
      "Everyone who books gets a reminder by email before their visit. Choose how long before under Hours and rules in your calendar, and add a second reminder closer to the time if you like.",
      "To send reminders by text as well, turn on Send reminders by text too in the same place. People then see a Text me reminders box when they book, and only those who tick it and give a mobile number get texts.",
      "Each text costs about two cents and is added to your monthly bill at cost, with nothing on top. A long text counts as two. Anyone can reply STOP to stop getting texts.",
    ],
  },
  {
    id: "booking-no-shows", side: "services",
    topic: "Selling",
    question: "How do I stop people missing their bookings?",
    answer: [
      "Reminders help most, so keep them on. For each service you can also ask for a deposit when people book, or the whole price.",
      "You can keep a card on file and set a missed-visit fee. If someone doesn't come, or cancels too late, open their booking and charge the fee in one step.",
      "A free service can keep a card on file too, so even free visits are held to their time.",
    ],
  },
  {
    id: "packs-of-visits", side: "services",
    topic: "Selling",
    question: "Can I sell a pack of visits?",
    answer: [
      "Yes. Open a service in your calendar, turn on Sell a pack of visits, and set how many visits, the pack's price and how long people have to use it.",
      "The client gets a code by email and uses it when they book, one visit at a time. You see every open pack and how many visits are left, and you can close a pack with a refund for what wasn't used.",
    ],
  },
  {
    id: "editions", side: "products",
    topic: "Getting started",
    question: "How do I sell one book in more than one edition?",
    answer: [
      "Some books come as a paperback and a hardcover, or as a plain and a signed copy. Each of these is an edition, with its own price and its own stock.",
      "Open the book, go to Editions and press Add edition for each one. Shoppers then choose the edition they want on the book's page.",
    ],
    where: ["Books › a book › Editions"],
    goods: {
      question: "How do I sell one product in more than one version?",
      answer: [
        "Some products come in versions, such as a plain and a signed print, or a small and a large size. Each version has its own price and its own stock.",
        "Open the product, go to Editions and press Add edition for each version. Shoppers then choose the one they want on the product's page.",
      ],
    },
  },
  {
    id: "sizes-and-colours", side: "products",
    topic: "Getting started",
    question: "How do I sell something that comes in sizes or colours?",
    answer: [
      "Open the product, go to Editions and find Options: size, colour and more. Name an option, such as Size, and list its choices separated by commas, such as S, M, L, XL. Add a second option, such as Colour, if you need one.",
      "The shop makes one line for every combination, and each line has its own price and its own stock. Shoppers pick their size and colour on the product's page, and a size that has run out shows as sold out.",
    ],
    where: ["Books › a product › Editions"],
  },
  {
    id: "product-kinds", side: "products",
    topic: "Getting started",
    question: "What is a product kind, and do I have to pick one?",
    answer: [
      "A product kind says exactly what something is, such as a mug, a tote bag or a hardcover book. It comes from a long shared list that Google also reads, so your products land in the right place in search and shopping results.",
      "You never have to pick one. The shop suggests a kind from the product type and name, and keeps following them until you choose your own. Open the product and use Change beside Product kind to pick another, or Use the suggestion to go back.",
      "The kind also brings ready-made details to fill in, such as fabric or room, and shoppers can filter your shop page by them.",
    ],
    where: ["Books › a product"],
  },
  {
    id: "edit-in-a-table", side: "products",
    topic: "Selling",
    question: "Can I change the prices or stock of many products at once?",
    answer: [
      "Yes. On the Books page, switch from List to Edit in a table. Every product has a row, and every size or colour has its own row under it. Type new prices, sale prices or stock counts, then save them all at once.",
      "A box you changed is marked until you save, and Undo puts the old values back. For one product, tap its price or stock in the list to change just that.",
      "To change a whole group, tick the products and use the bar that appears. It can publish them, put them on sale, change their price, tag them or add them to a collection. You see every change before it happens.",
    ],
    where: ["Books"],
  },
  {
    id: "collections", side: "products",
    topic: "Selling",
    question: "How do I make a collection, like New in or Gift ideas?",
    answer: [
      "Open Collections and choose New collection. Give it a name and a short description, and add a picture if you like. A collection has its own page on your website, and a product can sit in as many collections as you want.",
      "Choose I pick them to add products by hand and set their order. Choose Automatically to let the collection fill itself, for example everything on sale or everything under $30, and it keeps up as your products change.",
      "Your categories stay as they are. A collection is an extra way to group products, for a season, a gift guide or a theme.",
    ],
    where: ["Collections", "Books › a product"],
  },
  {
    id: "product-tags", side: "products",
    topic: "Selling",
    question: "What are tags for? Do shoppers see them?",
    answer: [
      "Tags are private words you put on products to find and group them, such as summer, fair or staff pick. Shoppers never see them, though search still uses them.",
      "Pick a tag on the Books page to show only those products. A discount can also cover every product with a tag: choose Books with a tag under Applies to.",
    ],
    where: ["Books", "Discounts"],
  },
  {
    id: "goes-well-with", side: "products",
    topic: "Selling",
    question: "How do I choose what shows under a product as Goes well with?",
    answer: [
      "Open the product and find Goes well with. Choose for me fills it with products from the same collection, then the same category. Choose I'll pick them to choose up to four yourself.",
      "The same picks help the bag suggest one more thing a shopper might like.",
    ],
    where: ["Books › a product"],
  },
  {
    id: "launch-day", side: "products",
    topic: "Selling",
    question: "Can a product go on sale by itself at a set time?",
    answer: [
      "Yes. Mark the product Coming soon, then set a Launch time. Its page counts down to the moment, and shoppers can leave their email to hear when it is out.",
      "At the launch time the product can be bought straight away, and everyone who signed up gets an email that it is out now. You can also count down to it from a Countdown section in Design.",
    ],
    where: ["Books › a product", "Design"],
  },
  {
    id: "order-limit", side: "products",
    topic: "Orders",
    question: "Can I stop one person buying all of something?",
    answer: [
      "Yes. Open the product and set Limit per order under Stock. The limit counts every size together, and each size can have its own limit too.",
      "The product's page shows the limit, the bag stops at it, and checkout refuses an order over it. Payment links you make yourself are not limited.",
    ],
    where: ["Books › a product"],
  },
  {
    id: "product-report", side: "products",
    topic: "Selling",
    question: "How do I see how one product is selling?",
    answer: [
      "Open the product and find How it's doing. It shows the last 90 days: how often its page was opened, how many times it was added to a bag, how many sold and the money it brought in. Products with sizes or colours show which ones sell.",
      "Only real paid orders count, never your own test orders. On the Books page, the Not sold in 90 days view lists live products that have not sold, longest wait first.",
    ],
    where: ["Books › a product", "Books"],
  },
  {
    id: "running-low", side: "products",
    topic: "Stockroom",
    question: "How do I know when a product or one size is running low?",
    answer: [
      "The shop checks every product and every size or colour on its own. When one gets to your running-low number, it shows on the Books page and in Alerts, and the morning email tells you.",
      "The shop has one running-low number for everything. To give a product its own, open it and set Running low at under Stock.",
    ],
    where: ["Books › a product", "Books"],
  },
  {
    id: "what-you-sell",
    topic: "Getting started",
    question: "I sell something different now. Can I change what my shop sells?",
    answer: [
      "Yes. Open Settings › Your shop and find What you sell. Choose books, zines, comics, art and prints, clothing, shoes, jewelry, music, something else, or Books and other things if you sell both.",
      "The shop's pages and emails change their words at once. Your stockroom changes the next time you open it, and Settings tells you when it has. Products you already made stay as they are.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "stock-places", side: "products",
    topic: "Stockroom",
    question: "Some of my copies are at a market stall. Can the stockroom track that?",
    answer: [
      "Yes. Open a product in the stockroom and choose the Move between places button on its dashboard. Pick where the copies are now, where they are going and how many. Type a new place name the first time, such as Studio or Market stall.",
      "Everything you have not put in a place is called Main. The total on hand never changes when you move copies, and your sales and taxes are not affected. When something sells, Main goes down first. Close a place any time and its copies go back to Main.",
    ],
    plans: ["stockroom"],
  },
  {
    id: "size-guide", side: "products",
    topic: "Getting started",
    question: "How do I add a size guide?",
    answer: [
      "Open the product and look in its details for Size guide. Type the measurements in the box, or choose a picture of your size chart. Shoppers see it next to the sizes on the product's page.",
      "For clothing and shoes, press Start from a typical size guide to fill the box with a common chart. Change the numbers to match how your own pieces fit.",
    ],
    where: ["Books › a product"],
  },
  {
    id: "first-week",
    topic: "Getting started",
    question: "What should I do first?",
    answer: [
      "Home shows a few cards: your website, your first book, getting paid, delivery and your web address. Start anywhere. Each card opens one short page and gets a tick once it's done.",
      "Your shop stays private while you work. When it has what it needs, press Open my shop at the bottom of Home.",
    ],
    where: ["Overview"],
  },
  {
    id: "your-press",
    topic: "Getting started",
    question: "Where do I put my shop's name, email and address?",
    answer: [
      "They go on your receipts, labels and contact page. If something is missing when you press Open my shop, the window asks for it there.",
      "Change any of them at any time in Settings › Your shop.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "google-sign-in",
    topic: "Getting started",
    question: "Do I have to connect Google?",
    answer: [
      "Connecting Google is optional for now. It links your shop to the Google tools it uses, such as search and shopping, and the page tells you what it linked.",
      "Open Settings › Google and press Connect Google. Google asks you to say yes, and you come straight back to your shop.",
      "While Google is still approving the sign-in for shops on Colophon, the page says it is coming soon.",
    ],
    where: ["Settings › Google"],
  },
  {
    id: "import-spreadsheet", side: "products",
    topic: "Getting started",
    question: "How do I bring in my books from a spreadsheet?",
    answer: [
      "Save your list of books as a CSV file. Most spreadsheet programs can do this from Save as or Download.",
      "Open Books, press Import spreadsheet and choose the file. You see every book before anything is saved, and each one arrives as a draft.",
    ],
    where: ["Books"],
  },
  {
    id: "photos", side: "products",
    topic: "Getting started",
    question: "How do I add photos to my books?",
    answer: [
      "Open the book in Books and add one or more photos, then save the book.",
      "Books with a photo sell far better, and the shop looks finished.",
    ],
    where: ["Books"],
  },
  {
    id: "isbn", side: "products",
    topic: "Getting started",
    question: "Where do I put a book's ISBN?",
    answer: [
      "Open the book in Books and type it in the ISBN box. Dashes and spaces are fine.",
      "Bookshops and distributors order by ISBN, and the shop shows the barcode on the book's page.",
    ],
    where: ["Books"],
    books: true,
  },
  {
    id: "publish", side: "products",
    topic: "Getting started",
    question: "How do I put a book on sale?",
    answer: [
      "Open the book and choose Publish. The shop checks the book first and tells you if anything is missing, such as a price or a photo.",
      "You can also pick a date, and the book goes on sale by itself that day.",
    ],
    where: ["Books"],
  },
  {
    id: "bring-books", side: "products",
    topic: "Bringing your shop over",
    question: "How do I bring my books over from my old shop?",
    answer: [
      "Bring your shop with you. In your old shop, export your products as a file. Don't change the file.",
      "Here, open Books, press Import spreadsheet and choose that file. You see every book before anything is saved. Photos, prices, sale prices, stock and editions come over, and every new book arrives as a draft.",
      "Bringing the same file over twice adds nothing new, so you can try again safely.",
      "For now the photos still load from your old shop. Keep your old shop open until we tell you they have been copied over.",
    ],
    where: ["Books › Import spreadsheet"],
  },
  {
    id: "bring-customers",
    topic: "Bringing your shop over",
    question: "How do I bring my customers over?",
    answer: [
      "Export your customer list from your old shop. Here, open Customers and press Bring customers over.",
      "Each customer gets a private note with their name, town and what they spent at your old shop. Notes you already wrote are kept.",
      "Customers who agreed to your emails at your old shop can join your newsletter too. That only happens after you tick the box to say you have their permission.",
      "Brought-over customers appear in your Customers list straight away. Until they order here, they are under Not ordered here yet.",
    ],
    where: ["Customers › Bring customers over"],
  },
  {
    id: "old-links",
    topic: "Bringing your shop over",
    question: "Will links to my old shop still work?",
    answer: [
      "Yes, for your books. When you bring books over from your old shop's export, each book's old address is saved as a redirect to the same book here.",
      "The redirects start working once your web address leads to this shop. Redirects you made yourself are never replaced. You can see or remove them in Online store › URL redirects.",
      "For your other pages, such as About or a collection, use Check your old links under URL redirects before you move your web address. It reads your old shop's list of pages, tries each one here and suggests a new home for any that would show page not found. Add them one by one or all at once.",
      "Bring your own pages over brings pages such as About, FAQ or Contact here as drafts, with their words, headings, lists and links, and a redirect from each old address. Photos on those pages stay behind, so go to Online store, open each page under Pages, add them again, read each page through and publish it.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "moving-checklist",
    topic: "Bringing your shop over",
    question: "What can I bring over from my old shop, and in what order?",
    answer: [
      "Everything below is optional, and each step is safe to repeat: bringing the same file twice adds nothing twice. Most old shops let you export each list as a CSV file from their settings or reports.",
    ],
    steps: [
      "Books: open Books, press Import spreadsheet and choose your old shop's product file. Old book addresses are sent on to the new pages.",
      "Customers: open Customers and press Bring customers over.",
      "Gift cards: open Gift cards and press Bring gift cards over, so balances still work.",
      "Discount codes: open Discounts and press Bring codes over, so codes your customers already have still work. Codes for only some items, and buy-some-get-some offers, are listed for you to set up by hand.",
      "Past orders: open Orders and press Bring past orders over. They count in your sales reports and each customer's history, and change no stock. Orders in another currency are converted at the Bank of Canada's average rate, which you can change, later too, on each order's page. Got a file per year? Press Bring another file after each one. Every window takes Excel, CSV and LibreOffice files as your old shop gives them. Wrong file? Remove that whole import in one step.",
      "Your own pages and old links: open Online store and use Check your old links under URL redirects, then Bring your own pages over for pages such as About or FAQ.",
      "On the day you move, follow What do I do on the day I move from my old shop?",
      "Your Overview shows Your move so far: what has come over and what is left. Choose We had none for anything your old shop didn't have.",
    ],
    where: ["Books › Import spreadsheet", "Customers › Bring customers over", "Gift cards › Bring gift cards over", "Discounts › Bring codes over", "Orders › Bring past orders over", "Settings › Your shop"],
  },
  {
    id: "switch-day",
    topic: "Bringing your shop over",
    question: "What do I do on the day I move from my old shop?",
    answer: [
      "Move once your new shop is open and you have placed a practice order. Doing it in this order means shoppers are never left without a shop.",
    ],
    steps: [
      "Take your last orders in your old shop, then close its checkout.",
      "Open Online store and use Check your old links under URL redirects, so none of your old addresses show page not found.",
      "Connect your web address in Settings › Your shop › Web address › I have my own. We show you each line to add and tick it off as it arrives.",
      "Tell your mailing list where to find you.",
      "Tick Move over from your old shop under Grow your shop on Home.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "own-address",
    topic: "Bringing your shop over",
    question: "Can my shop use my own web address?",
    answer: [
      "Yes. Open Settings › Your shop › Web address and choose I have my own. Type it, like yourshop.com, and we find the company that looks after it, even if you bought it somewhere else.",
      "No address yet? Choose I want a new one and type your shop's name. You see which names are free and about what each costs every year. You buy it at Cloudflare, GoDaddy or anywhere else, in your own name, and we notice when it's done.",
      "We show you the exact lines to add, with a Copy button on each, and tick them off as they arrive. If something is in the way, such as a line left by your old website, we show you which one. You can also send the lines to someone who helps you.",
      "Then we add the padlock, usually in a few hours and a day at most. You can close the page. We email you when it's open, and it becomes your shop's main address by itself, with www too.",
      "Every shop also has a free address made from its name, and it always works. To use another name there, press Change name. The one before keeps working, so anyone who has it still reaches you.",
      "While you're still setting up, you can save your address in Settings › Your shop. Once your shop is made, we connect it.",
      "Before you add the lines, take your last orders in your old shop and close its checkout. After that, your address shows this shop instead.",
    ],
    where: ["Settings › Your shop"],
  },
  {
    id: "shipping", side: "products",
    topic: "Selling",
    question: "How do I set my shipping prices?",
    answer: [
      "Open Settings › Shipping. Add the places you send to, such as Canada, the United States and everywhere else, and a price for each.",
      "Shoppers see the price of delivery before they pay. The Overview tells you if a place or a book has no shipping price yet.",
    ],
    where: ["Settings › Shipping"],
    plans: ["shop"],
  },
  {
    id: "get-paid",
    topic: "Selling",
    question: "How do I get paid?",
    answer: [
      "Open Settings › Payments and connect your payments account. Money from each sale goes into that account, and from there to your bank. Colophon never holds your money and never sees a card number: customers pay your payments provider, not us.",
      "Before you tell people about your shop, buy one book yourself to check that a payment goes all the way through.",
    ],
    where: ["Settings › Payments"],
    plans: ["shop"],
  },
  {
    id: "taxes",
    topic: "Selling",
    question: "How do I set up sales tax?",
    answer: [
      "Open Settings › Sales tax and press Set up sales tax. Answer a few questions and we fill in every rate for you. That includes the lower rates for printed books and groceries. Checkout works out the tax from where each shopper is.",
      "Not registered yet? Answer Not yet, and change your answers when you are. In Canada you register once your sales pass $30,000 over four quarters. In the United States you register with your own state, and with another state once your sales there pass its line. A rate you set yourself always stays as it is.",
    ],
    where: ["Settings › Sales tax"],
    plans: ["shop"],
  },
  {
    id: "file-sales-tax",
    topic: "Selling",
    question: "How do I file my sales tax?",
    answer: [
      "Open Tax centre under Tax & Bookkeeping. The return that comes next is in green, with what to check first. Press See the return for the figures to type in, with the line numbers if you want them, and press Copy figures. What makes up these figures lists every sale and cost behind them.",
      "After you file, press I filed it and add the confirmation number. Press I paid it when the money goes, in parts if you like. A sale found after you filed is carried into your next return for you.",
      "Log the sales tax on what you buy for the shop in Expenses and receipts. In Canada it comes off what you owe. Not registered yet? The Tax centre watches your sales and tells you when you near the line.",
    ],
    where: ["Tax & Bookkeeping › Tax centre"],
    plans: ["shop"],
  },
  {
    id: "close-a-month",
    topic: "Selling",
    question: "How do I close a month in my books?",
    answer: [
      "Open Tax & Bookkeeping and pick a month under Your year, month by month. It lists what the month still needs, such as receipts or a payout that doesn't match. When you're happy, press Close and confirm.",
      "A closed month stays as it is: costs, sales and payments in it can't be added, changed or removed by mistake. Website orders that arrive late still come in, and the month then says it changed since you closed it.",
      "Need to fix something? Press Open it again, make the change, then close it. The month keeps a note of who closed or opened it and when.",
    ],
    where: ["Tax & Bookkeeping › Overview"],
    plans: ["shop"],
  },
  {
    id: "check-against-bank",
    topic: "Selling",
    question: "How do I check my books against my bank?",
    answer: [
      "Download the list of transactions from your bank's website, as a spreadsheet file. Then open Money in and out, press Add a bank file and choose it. You see the lines before anything is added.",
      "Each line then asks What is this? Lines already in your books are found for you, so you only say yes. For the rest, say whether it was a cost, a bill, money between your accounts, something personal or something else.",
      "Your account says Agrees with the bank when the two match. When they don't, press find it and we show the lines that could explain the difference. Adding the same file twice is fine: lines already here are left out.",
    ],
    where: ["Tax & Bookkeeping › Money in and out"],
    plans: ["shop"],
  },
  {
    id: "costs-for-income-tax",
    topic: "Selling",
    question: "How do I claim my car, my home or a big purchase?",
    answer: [
      "Open Expenses and receipts, then Drives and home. Log your business drives, or press Add your home and type the size of the room and what your home costs in a year. We work out the part that belongs to the shop.",
      "For something you keep for years, such as a computer or a kiln, log the cost, open its menu and choose It's a big purchase. Pick how it's claimed: all at once, a part each year, or the same each year. Already claimed some of it? Type the amount you claimed.",
      "These figures are for your income tax return. A big purchase still counts in your profit here on the day you paid, and part of your home never changes it. Tax rules change, so check the amounts before you send your return.",
    ],
    where: ["Tax & Bookkeeping › Expenses and receipts"],
    plans: ["shop"],
  },
  {
    id: "income-tax-return",
    topic: "Selling",
    question: "What do I need for my income tax return?",
    answer: [
      "Open Tax centre under Tax & Bookkeeping, then Income tax. Your year is laid out in the order of the tax form, with its line numbers, so you can type it in or press Copy all. The app adds up your figures. It doesn't work out the tax itself or send the return.",
      "Before you use it, look at the orange list. Count your stock at the end of the year, and pick a line for any kind of cost that has none. If you typed what your products cost to make and also logged the materials, choose Leave it out for the materials, or they count twice.",
      "Under What you run, say if it's just you, a partnership or a company. Your dates then show at the top of the page, and we email you a week before each one and the day before. Tick a date off when it's done. To stop the emails, turn off Tax dates in Settings › Emails.",
    ],
    where: ["Tax & Bookkeeping › Tax centre", "Settings › Emails"],
    plans: ["shop"],
  },
  {
    id: "pay-makers",
    topic: "Selling",
    question: "How do I pay the people whose work I sell?",
    answer: [
      "Open Shares and royalties under Tax & Bookkeeping. If you can't see it, turn on Other people's work in Settings › Your shop, under What you offer. Press Add a maker, pick what they made and say what part of each sale is theirs.",
      "The page then keeps count of what each person earned and what you owe. Send the money the way you usually do, press Pay, and write down the day. The payment goes into your records as a cost by itself. Press Send statements to email everyone what sold and what is owed. Nothing about your buyers is in it.",
      "At the end of the year, press See the slips. It says who needs a tax slip, which box the amount goes in and whose address is missing. You fill in the slip on the tax office's own site. Tax numbers are never kept in the app.",
    ],
    where: ["Tax & Bookkeeping › Shares and royalties", "Settings › Your shop"],
    plans: ["shop"],
  },
  {
    id: "reports-and-tax-pack",
    topic: "Selling",
    question: "Where are my reports, and what is the tax pack?",
    answer: [
      "Open Reports under Tax & Bookkeeping and pick one from the list, such as Profit and loss, What you own and owe, or Full ledger. It opens on the page. Press Print or Spreadsheet to take it with you, and pick another year at the top.",
      "Get the tax pack puts the whole year in one file: every report, every sale and cost, your sales tax returns, and each receipt named by its date and amount. The window first tells you what is missing, such as costs without a receipt.",
      "Someone with the Accountant role in Settings › Team sees the main reports too, as they stood the last time you opened this page. They can read and download, never change.",
    ],
    where: ["Tax & Bookkeeping › Reports", "Settings › Team"],
    plans: ["shop"],
  },
  {
    id: "sales-tax-states",
    topic: "Selling",
    question: "When do I charge sales tax in another US state?",
    answer: [
      "Once your sales or orders shipped to a state pass that state's line. For most states that's $100,000 in a year, and some also count 200 orders. The Tax centre shows the states you're nearing, Do these next lists any you've passed, and the Monday 8am email tells you once.",
      "Get the state's sales tax permit, then add it in Settings › Sales tax. Checkout charges the full rate for each buyer's address, city and county included, in the states that publish their rates, and the state's own rate everywhere else.",
      "A shop that buys your books to resell can give you a resale certificate. Add its number on the stockist's page and invoices to them carry no tax until it expires.",
    ],
    where: ["Settings › Sales tax", "Tax & Bookkeeping › Tax centre", "Stockists"],
    plans: ["shop"],
  },
  {
    id: "gst-hst-payments",
    topic: "Selling",
    question: "How do I pay my GST/HST, and in instalments?",
    answer: [
      "Pay the Canada Revenue Agency the way you always do. When the payment shows up in your bank lines, it's offered as the match for the return it pays, so the return is marked paid. A refund from them matches the same way.",
      "Filing once a year and owed $3,000 or more last year? The Tax centre shows four instalments and when each is due. Press I paid an instalment on the open return after each one.",
      "On the Quick Method, the tax you pay on most costs doesn't come back. Tick Big purchase I'll keep for years on equipment like a computer, and its GST/HST comes off what you owe.",
    ],
    where: ["Tax & Bookkeeping › Tax centre", "Tax & Bookkeeping › Money in and out"],
    plans: ["shop"],
  },
  {
    id: "sell-on-social",
    topic: "Selling",
    question: "Can I sell on Instagram, Facebook, Pinterest or TikTok?",
    answer: [
      "Yes. Open Sales channels and connect the accounts you use. Your books go to each one's shop, so people can buy from your posts.",
      "Then post a book from Social posts, now or at a time you choose. Connecting is optional, and you can do it any time.",
    ],
    where: ["Sales channels", "Social posts"],
    plans: ["shop"],
  },
  {
    id: "policies",
    topic: "Selling",
    question: "Which store policies does my shop need?",
    answer: [
      "Four: shipping, returns, privacy and terms. Shoppers read them before they buy, and the law and the card companies ask for them. Your shop won't open until all four have words.",
      "Open Settings › Your shop › Store policies. Each one has a Start from our wording button: read it, change what doesn't fit your press, and save.",
    ],
    where: ["Settings › Your shop"],
    plans: ["shop"],
  },
  {
    id: "look",
    topic: "Selling",
    question: "How do I change how my shop looks?",
    answer: [
      "Open Online store. The website shoppers see is at the top, and the dots change its colours. To start from another website, click one under Choose a website: you can walk around its sample shop there, on a computer or a phone, before you decide.",
      "Use this website puts it in your draft, with your own products. Press Open designer, at the top, to change words, photos and sections, then Publish. Shoppers see nothing until you publish, and you can switch back to your old website for 30 days.",
    ],
    where: ["Online store"],
    plans: ["shop"],
  },
  {
    id: "words",
    topic: "Selling",
    question: "How do I change the words on my shop?",
    answer: [
      "Open Online store, press Open designer, then choose Text & labels in the ⋯ menu. Every button, message and heading shoppers see is there, and you can write your own.",
      "Like every design change, new words go live when you publish.",
    ],
    where: ["Online store"],
    plans: ["shop"],
  },
  {
    id: "discounts",
    topic: "Selling",
    question: "How do I make a discount code?",
    answer: [
      "Open Discounts and press New discount. Choose the code shoppers type, how much it takes off and when it starts and ends.",
      "You can also limit a code to one use per customer.",
    ],
    where: ["Discounts › New discount"],
    plans: ["shop"],
  },
  {
    id: "pre-orders", side: "products",
    topic: "Selling",
    question: "Can I take pre-orders for a book that isn't out yet?",
    answer: [
      "Yes. Open the book, set its publication date and switch on Take pre-orders until the publication date.",
      "Shoppers can buy it straight away. The order waits in Orders until the book is out, and you send it then.",
    ],
    where: ["Books › a book"],
    plans: ["shop"],
  },
  {
    id: "email-sender",
    topic: "Selling",
    question: "Which address do my order emails come from?",
    answer: [
      "Order emails go out from us under your press's name, and when a shopper replies, the reply comes to you.",
      "Sending from your own address comes with connecting your own web address. There is nothing to set up and no password to find.",
    ],
    plans: ["shop"],
  },
  {
    id: "test-order",
    topic: "Selling",
    question: "How do I try an order before real shoppers do?",
    answer: [
      "While your shop is still private, open Settings › Payments and press Try a practice order. For an hour, you can buy a book in your own shop with the practice card shown there. Then see the confirmation email and refund the order.",
      "Each step ticks itself when it is done, practice orders never count in your sales, and no real money moves.",
    ],
    where: ["Settings › Payments"],
    plans: ["shop"],
  },
  {
    id: "refund-order",
    topic: "Orders",
    question: "How do I refund or cancel an order?",
    answer: [
      "Open the order in Orders and choose More order actions, then Refund. Pick the whole order or just some items, give a reason, and say whether the copies go back into stock.",
      "You see the amount before anything is sent. The money goes back to the customer's card, and they get an email. It can take a few days to show on their statement.",
    ],
    steps: ["Open the order in Orders", "Press More order actions, then Refund", "Choose the items and the reason", "Check the amount and confirm"],
    where: ["Orders"],
    plans: ["shop"],
  },
  {
    id: "open-shop",
    topic: "Getting started",
    question: "How do I open my shop to shoppers?",
    answer: [
      "A new shop starts private: shoppers see an under-construction page while you set it up. When you are ready, press Open my shop at the bottom of Home.",
      "It first checks that your shop can sell. What we can fill in for you, such as your policies, is filled in and shown. If something else is missing, it says what and takes you there. You can close the shop again from Settings › Your shop › Store status.",
    ],
    where: ["Overview", "Settings › Your shop"],
    plans: ["shop"],
  },
  {
    id: "share",
    topic: "Selling",
    question: "How do I tell people my shop is open?",
    answer: [
      "Copy your shop's web address from your browser and share it in your newsletter, on social media and at your next event.",
      "Each book has its own page, so you can share a link straight to a new book too.",
    ],
    plans: ["shop"],
  },
  {
    id: "new-order", side: "products",
    topic: "Orders",
    question: "What happens when someone places an order?",
    answer: [
      "You get an email, and the order appears in Orders. The customer gets an email that confirms their order.",
      "The stock of each book goes down by itself, so you don't sell copies you don't have.",
    ],
    where: ["Orders"],
    plans: ["shop"],
  },
  {
    id: "send-order", side: "products",
    topic: "Orders",
    question: "How do I send an order and let the customer know?",
    answer: [
      "Open the order in Orders. Pack it, add the tracking number if you have one, and press Mark as shipped.",
      "The customer gets an email saying their order is on its way. If they say it didn't arrive, you can send that email again from the order.",
    ],
    where: ["Orders"],
    plans: ["shop"],
  },
  {
    id: "fairs", side: "products",
    topic: "Stockroom",
    question: "How do I sell at a fair or a market?",
    answer: [
      "Open the stockroom on your phone and go to Event POS. Add each sale as you make it.",
      "Sales at the fair come off the same stock as your website, so you never sell a copy twice.",
    ],
    plans: ["stockroom"],
  },
  {
    id: "stock-everywhere", side: "products",
    topic: "Stockroom",
    question: "How do I keep my stock right on the website and in the stockroom?",
    answer: [
      "You don't need to do anything. The stockroom keeps the count, website sales come off it by themselves, and the website shows what the stockroom says.",
      "To check one book, open it and look at its Stock and sales tab. A book that isn't matched yet shows a Match them button there.",
    ],
    where: ["Books › a book › Stock and sales"],
    plans: ["shop", "stockroom"],
  },
  {
    id: "team",
    topic: "Your account",
    question: "Can someone help me run the shop?",
    answer: [
      "Yes. Open Settings › Team and add them with the Google email address they sign in with.",
      "Staff can do everything except change the team or your payment and email settings. Authors only see their own books, in the stockroom.",
      "If you take bookings, Front desk sees the day, books clients and checks them in. A Service provider sees only their own visits and checks people in.",
    ],
    where: ["Settings › Team"],
  },
  {
    id: "copy-of-everything",
    topic: "Your account",
    question: "How do I get a copy of my books, orders and customers?",
    answer: [
      "In Books, open More catalog actions and choose Export. In Orders and in Customers, press Export CSV. Each saves a spreadsheet file you can keep.",
      "Your shop is also backed up every night, so a mistake can be put right.",
    ],
    where: ["Books", "Orders", "Customers"],
  },
  {
    id: "close-shop",
    topic: "Your account",
    question: "How do I cancel my plan and close my shop?",
    answer: [
      "Open your shop's admin and go to Settings › Close shop. Download everything first, then press Close shop and say yes.",
      "If you've paid for this month, your shop stays open until that time ends, and you can keep it open until then. On a free trial it closes right away.",
      "Once it's closed, shoppers see a closed page. For 90 days you can still sign in, download everything or press Open my shop again. We email you 30 and 7 days before it's deleted for good.",
    ],
    steps: [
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
      "Ask from your account page and a person answers in writing. We fix anything that doesn't work, help when bringing your shop over goes wrong, and answer questions about your bill.",
      "We don't do setup calls, data entry or design work. Every setup step has a written answer on this page instead.",
    ],
  },
  {
    id: "customer-accounts",
    topic: "Selling",
    question: "How do customer accounts work?",
    answer: [
      "Customers sign in on your website with a six-digit code sent to their email, or with Google. There is no password, and nobody has to sign in to buy. Their orders are there already, matched by email address.",
      "On an order they can change the address or add something, and ask to cancel or return it. Asking changes nothing until you say yes. You choose what they can do, and what else the page shows, such as saved products and gift cards.",
      "Some website designs leave the Account link out of the header. If yours does, Settings › Customer accounts tells you and takes you to the designer to show it.",
      "To see who has one, open Customers, press Filter and choose Has an account.",
    ],
    where: ["Settings › Customer accounts", "Customers"],
  },
  {
    id: "checkout-questions",
    topic: "Selling",
    question: "Can I ask for a delivery date or a name to engrave?",
    answer: [
      "Yes. Open Settings › Checkout questions and pick the kind of answer you need: a date, a few words, one of your choices, yes or no, or a longer note. You can ask it for every order, or only when certain products are in the bag.",
      "For a date, choose the weekdays you deliver, how much notice you need and the days you're closed. Shoppers only see days that work.",
      "The answers show at the top of the order, on its packing slip and in the emails you both get. Deleting a question never changes an order that answered it.",
    ],
    where: ["Settings › Checkout questions"],
  },
  {
    id: "shop-rules",
    topic: "Selling",
    question: "Can my shop do small jobs by itself?",
    answer: [
      "Yes. Open Settings › Rules. There are six ready-made rules, and each stays off until you turn it on. They can mark big orders and email you, remind you to add a card to a first order, or put regulars in a group. They can also hide a product while it's sold out, tell you when an order waits too long, or hold an order going abroad.",
      "Press Change to set your own amount, days or words. The rule shows who it would have caught this month, so you can judge it first.",
      "Rules never write to your customers.",
    ],
    where: ["Settings › Rules"],
  },
  {
    id: "trade-accounts",
    topic: "Selling",
    question: "Can I sell to other shops at lower prices?",
    answer: [
      "Yes. Open Customers › Trade accounts and set your trade prices: a percent off for any amount, then more off from 12 or 36 of one product, or whatever numbers suit you. A product with its own wholesale price keeps that one.",
      "You can also set a smallest order, one amount for the first time and another after that. It counts products only, before shipping and tax.",
      "Add a shop with its email address, or say yes to one that asked from your website. We email them where to order. They sign in, see their own prices and order many products on one page, with their own order number if they use one.",
      "Shops pay by card, or later if you choose a number of days. Unpaid invoices show under Owes you. Everyone else keeps seeing your normal prices.",
    ],
    where: ["Customers › Trade accounts"],
  },
  {
    id: "refer-a-shop",
    topic: "Your account",
    question: "How do I refer another shop?",
    answer: [
      "Send them your own link. When they start a shop from it and pay their first bill, you each get a month's fee free. Yours comes off your next bill by itself.",
      "What your shop uses each month is still billed. The other shop has to be new to Colophon. The page shows how far each shop you invited has got, and your next bill.",
    ],
    where: ["Settings › Refer a shop"],
  },
  {
    id: "trial-ends",
    topic: "Your account",
    question: "What happens when my free trial ends?",
    answer: [
      "If you have added a card, your plan simply carries on. If you haven't, your shop pauses. Everything is kept for 60 days, and adding a card opens it again.",
      "Add a card at any time and your shop opens again, billed from that day. If you cancel, your plan runs to the end of the time already paid for, and you can change your mind until then.",
    ],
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
    ...(a.steps ? { steps: a.steps.map(w) } : {}),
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
    const body = fold([...item.answer, ...(item.where || [])].join(" "));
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
