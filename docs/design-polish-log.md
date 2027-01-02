# Daily design polish log

One entry per daily polish run (the scheduled "Daily design polish pass", set up 17 November 2026). Each run reads this
first and picks screens not covered lately. Screenshots: project files `design-polish/<date>/`.

## 17 November 2026

**Screens reviewed** (walkthrough, desktop 1440 and phone 390): Your shops, Plan & billing (paused and trial), sign-up,
control room (Shops, Sign-ups, Support), help, status, join, waitlist, trust, terms.

**Fixed**
- Phone top bar: the links sit on the wordmark's row while they fit, instead of always dropping to a row of their own.
- Your shops: each shop card no longer repeats "Website and stockroom plan" (every shop is on that one plan); an older
  plan still shows.
- Plan & billing, paused shop: the plan card no longer repeats the red line's words; the cancel card no longer says the
  shop "stays open until" a date, since a paused shop is already closed to shoppers.
- Tables on platform pages: the date never breaks over two lines.

**Noticed, left for later**
- Plan & billing: the email language choices look like empty text boxes rather than choices.
- Plan & billing: the Invoices table has an empty Invoice column until a bill has a number.
- Control room Shops table: the Plan and Health columns wrap into tall rows on a laptop (control room views thread is
  active there).
- Sign-up page: very long on a phone (two long lists of choices); left alone while services sign-up work is in flight.

## 18 November 2026

**Screens reviewed** (shop admin fixture, desktop 1440 and phone 390): Customers, Discounts, Gift cards, Reviews,
Messages, Settings › Shipping, Taxes and Team, Stockroom › Invoices, Bookkeeping › Expenses and Overview, Tax centre,
Stockists, and the phone search box.

**Fixed** (one PR, shared admin look plus three small screen fixes)
- Phone top bar: the shop name was cut to "Yo…" on every admin page (the hidden search box kept its desktop width).
- Phone cards made of a title and a body (Bookkeeping, Tax centre, Customers…) had a double margin, and the fold arrow
  dropped to a row of its own; they now use the full card, with the arrow beside the title.
- Plain buttons inside white cards ("Try again" and others) had no fill or edge and read as text; they are now the
  cream pill Settings already used.
- Phone search: "Ctrl K" no longer sits on top of the close button.
- Customers: "Nov 18 (0d ago)" now says "today", "yesterday" or "N days ago".
- Gift cards: a disabled card shows its status as a tag, like Discounts.

**Noticed, left for later**
- Bookkeeping › Expenses: "Costs that may be missing" writes money without a currency sign ("You have 2167.00 of
  website sales"); the stockroom's wording code doesn't know the shop's currency yet.
- Customers: the table card's title "Customers" repeats the page title.
- Settings › Shipping: the Profiles tab says 1 while the Profiles tile says 0, and "Go to Profiles" and "Manage
  profiles" do the same thing in one card.
- Reviews: the Hidden tile has no line under its number, so the three tiles sit unevenly.
- Row actions such as "Remind me later" and "Mark paid" are plain text; the v4 mockup draws them as chip-buttons.

## 18 November 2026 (second pass, desktop only)

**Screens reviewed** (shop admin fixture, desktop 1440): Home, Analytics, Orders, Books, Inventory, Sales channels,
Social posts, Settings › General, Payments, Google, Apps, Security, Plan.

**Fixed** (one PR)
- Off switches had a cream track on the cream page, so "Show test orders" looked like a lone white dot; off is now a
  grey track everywhere.
- Sales channels: TikTok's Connect sat further right than every other row's tag; a gap where the ⋯ menu sits lines it up.
- Inventory: untracked rows said "Not tracked" twice (On hand and Status); On hand now shows a dash.
- Inventory and every filter row: a search box beside labelled choices now lines up with their boxes, not their labels.
- Settings › Google and Apps had no line under the title, so the settings menu jumped up when you opened them.
- Payments: "Test (sandbox) mode" says "Test mode".

**Noticed, left for later**
- Settings tabs (Your shop, Shop status…) are bigger and lighter than the tabs on every other page.
- Analytics: period chips (Today, 7 days…) look like the page tabs above them but larger.
- Orders: the footer row scatters "3 of 3", "Bring past orders over" and the switch across the width.
- Google settings error box: "Try again" reads as plain text.
- Security page is blank in the local preview (needs a signed-in user), so it wasn't reviewed.

## 18 November 2026 (third pass, desktop only)

**Screens reviewed** (shop admin fixture, desktop 1440 and 1280, the stockroom side): Stock and sales, Count, Reorder,
All sales, Record a sale, Parcels, Buyers in person, Quotes, Repeating invoices, Bills to pay, Receipts, Artist payouts,
Reports, Backups.

**Fixed** (one PR)
- All sales: "Money taken" broke a sum in the middle ("CA$4,990.0 / 0 · US$25.00"); each currency now has its own line
  and the figures fit their tile. On a laptop the three tiles stay in one row instead of leaving a hole.
- Stock and sales: "Add book" floated alone as plain text between two cards; it is the page's button by the title now.
- Repeating invoices: "Start again" and "Delete" stacked on one row while the others sat side by side, and the table
  squeezed every column on a laptop; how each invoice is sent now sits under the customer's name.
- Artist payouts: the table had square top corners and no edge; it sits in the same card as Bills to pay, and "Settle"
  is a button like "Mark paid".
- Parcels: the status column had no heading.
- Reorder: "Download Excel" comes before "Download CSV", as on every other download.
- Count: a product with no format showed a lone dash under its name.

**Noticed, left for later**
- Stock and sales and Count: the search box sits further from its table than on other pages.
- Stock and sales: the Sold and Out at stores tiles have no line under the number, so the tiles sit unevenly.
- All sales: "Best channel" has no line under it (its share of sales would fit).
- Backups and Receipts: row actions ("Open", "Choose", "Check and add") are still plain text, unlike "Mark paid".
- Quotes, Bills and Repeating draw their table inside a padded card; Parcels and All sales run the rows to the card's edge.

## 24 November 2026 (desktop only)

**Screens reviewed** (shop admin fixture, desktop 1440, phone glanced at): Backups, QR codes, Bookkeeping › Receipts and
Bills to pay, Orders, Customers, Reviews, Analytics, Online store, Stock and sales, Count, Inventory, Settings › Your
shop and Emails.

**Fixed** (one PR)
- Backups, QR codes, Online store and Receipts by email: "Open", "Choose", "Download", "Print", "Check now" and
  "Check and add" were plain words; they are the cream pill buttons every other card uses (white on a cream receipt).
- Customers, Reviews, Stock and sales and every page that stacks a search row over its table: the search row sat twice
  as far from its table as anything else on the page.
- Orders: the footer scattered "3 of 3", "Bring past orders over" and the test switch across the width; the link and
  switch now sit together on the right.
- Reviews: the Hidden tile has a line under its number ("Not on your website") like its neighbours.
- Stock and sales: Sold ("All time") and Out at stores ("Left with stores to sell") have their line too.
- Customers: Export CSV and Bring customers over drop their icons, matching Orders next door and the v4 mockup.

**Noticed, left for later**
- Receipts by email: three receipt cards leave an empty fourth column on a wide screen.
- Online store: "Unpublished changes" shows a lone dash as its number when Studio has nothing waiting.
- Settings › Emails: the loading box has a dashed edge, so it reads like a drop zone.
- Customers: the table card's title still repeats "Customers"; Backups' card title repeats "Backups" too, but the
  mockup draws it that way.

## 25 November 2026 (desktop only)

**Screens reviewed** (walkthrough control room, desktop 1440, phone glanced at): Today, Shops, Inbox › Support, Money ›
Income, Failed payments, Why brands leave, Costs, Prices and sign-up, Platform, Run book, Ways to sell.

**Fixed** (one PR)
- Today: the snooze menus were narrower than "Snooze 30 days", so Note and Open shop jumped sideways on one row; every
  row's last button is one width now and the buttons line up down the list.
- Money: Income and Why brands leave had no line under the title, so the tab row jumped up when you opened them; each
  has one short line like the other Money tabs.
- Money › Fair till by month: months read "November 2026" instead of "2026-11", and the money is in the same type as the
  other numbers.
- Money › Income chart: the last month's figure sat on top of the line when income fell; it goes under the point then.
- Why brands leave: the counts sat tight under the card title and floated mid-card; they have room and line up on the
  right.
- Run book: the shop and release boxes had no fill on the white card, so they read as plain words; the close date says
  "Nov 27, 2026, 8:00 PM" instead of "11/27/2026, 8:00:00 PM"; its buttons match Today's height.
- Inbox: Send reply, Send and close and Open shop were smaller than every other button in the control room.
- Ways to sell: six tiles sat as five and one left alone; they are two rows of three. Page Refresh buttons (Ways to sell,
  Bookings, Setting up, Jobs) have the same outline as the top bar's Refresh instead of reading as plain words.

**Noticed, left for later**
- Prices and sign-up: tick boxes and number boxes share one four-column grid, so the form zigzags; labels stack two
  bracketed units ("(CAD; running cost comes on top) ($)").
- Costs: the empty card names a file ("services/costs/README.md") instead of saying what to do.
- Shops table: Plan and Health still wrap into tall rows on a laptop (also noted 17 November).
- Failed payments: the Reminder column is empty with no dash or button.
- Today: lines with no snooze (repair queue, support) end their buttons further right than the shop lines.

## 26 November 2026 (desktop only)

**Screens reviewed** (walkthrough, desktop 1440, phone glanced at): the front page, Your shops, Plan & billing (trial,
paying), the sign-in boxes, help, status, trust, terms and the front door's first step.

**Fixed** (one PR)
- Plan & billing: the email language choices looked like three empty text boxes (noted 17 November); they are a row of
  pills with a dot, like a choice.
- Plan & billing: "Next bill 26 December" broke over two lines and made its tile taller than the rest; the big date reads
  "26 Dec" (the year and full month are on the plan card).
- Plan & billing: an invoice with no number left a blank gap in the table (noted 17 November); it shows a dash.
- Plan & billing and sign-up: the small "Cards are kept by our payment company" lines were in typewriter type; they are
  in the page's own type now.
- Your shops: a short shop name pulled its "Free trial" tag up beside the name while longer names had theirs underneath;
  every shop's tags sit on their own row under the name.
- Status, help, terms, trust and every page with the plain footer: the footer's line ran out past the cards into the side
  margins; it is as wide as the cards.
- Hints on every platform page avoid leaving one word alone on the last line where the browser can.

**Noticed, left for later**
- Front door (sign-up): the "01 Sign in / 02 About your brand" steps sit tight on the title (sign-up and shop types work
  is active there).
- Your shops: the mint trial tile repeats the Moth Press card's own trial line and bar.
- Plan & billing: the plan price shows three times (tile, Your plan, How you pay).
- Your shops: "Delete my account" sits a few pixels in from the buttons above it.
- Front page: the "three simple steps" heading leaves a tall gap beside its short paragraph.

## 30 November 2026 (emails, desktop first)

**Screens reviewed** (every platform email layout rendered locally at desktop 1440 and phone 390): welcome, sign-in code,
trial ending, payment failed, receipt, invite, support answer, weekly summary, account deleted, shop check-up, app closed.

**Fixed** (one PR, in the shared email layout, so every platform email gets it)
- Two buttons were two equal black pills, so "See this bill" and "See your bills" fought for the eye; the first stays
  black and any after it are outlined.
- An https address in the words ("Turn it off here: https://…") was plain text; it is an underlined link now, with
  the full stop left outside it.
- A support answer written in paragraphs arrived as one block; the writer's line breaks are kept.
- References such as COL-0042 and T-1042 broke at their dash across two lines (in the title and the words); they stay
  on one line.
- List lines ("• Moth Press is waiting on setup") were spaced like paragraphs and wrapped under their dot; they sit
  closer together and wrap under the words.
- The address line under the email was in typewriter type and sat a few pixels in from the Colophon tag; it is in the
  email's own type and lines up with the tag.

**Noticed, left for later**
- Shop check-up: "To do:" and "Good:" lines read as plain sentences; a tick or a dot per line would scan faster.
- Health alert and new-device emails weren't rendered today (need sample data with the right shape).
- The sign-in code box uses a typewriter face that most inboxes don't have, so it falls back to Courier.

## 1 December 2026 (desktop only)

**Screens reviewed** (shop admin fixture, desktop 1440, phone glanced at): Home, Messages, an order, Books, Discounts,
Settings › Team, Emails and Your data.

**Fixed** (one PR)
- Every drop-down in the admin (a team member's role, the invite form's Role and the rest) had lost its arrow under
  the field fill, so it read as a text box; the arrow is back.
- Messages: dates read "Dec 1, 2026, 8:42 a.m." like an order's, instead of "12/1/2026, 8:39:32 AM"; "Read & reply"
  and "Open" are one width and the icons sit in fixed places, so the buttons line up down the list.
- Team: the account holder's Owner tag ends where the role boxes below it end.
- Emails (and any page that can't load or is loading): a plain white card instead of the dashed "nothing here yet"
  box, with Try again as the cream pill instead of bare words.
- Order: Payment summary and the items' prices were small typewriter figures beside larger labels; they are in the
  page's own type, lined up. Store credit's line sat low under its title with the button tight under it.
- Home: Payments and Books to-dos stacked their buttons on two rows ("Open the to-do list"); "See them all" keeps every
  tile's buttons on one row.
- Empty states inside a card (Your data › No open requests and others) are shorter, without the empty band.

**Noticed, left for later**
- Books: format and dashes are typewriter type, so the table's dashes look shorter than the price column's.
- Messages: the search box has an outline while every other page's search is a filled pill.
- Order: Store credit sits above Customer in the right column; the mockup puts Customer first.
- Your data: Download data and Delete data look disabled until an email is typed, with no hint why.

## 2 December 2026 (desktop only, Studio)

**Screens reviewed** (Studio fixture, desktop 1440, phone glanced at): Style › Basics and Every setting (with Header &
announcement bar open), Pages › Menus, Words, Media, Page, and the preview bar and bottom strip. First pass on Studio.

**Fixed** (one PR)
- Every Style setting's name, the logo and favicon fields and their Upload image / Choose from library buttons were in
  tiny spaced capitals; a long one ("Header layout on the shop pages (Classic = …)") ran to five shouting lines. They are
  sentence case, a size up and darker, like "Site name" beside them.
- Menus and Media: the admin's buttons inside Studio (Edit, Delete, Add category, Upload images, Try again) drew as bare
  capital words with no edge; they are the Colophon's rounded buttons. Category names lost their capitals too.
- Media: the filters (All, Unused, Over size budget, No description) and the image tags were square boxes; they are pills,
  the chosen filter in ink like every other switch.
- The line above the preview ("Home · desktop (1200px) · Double-click text to type · click other elements for settings")
  wrapped to two lines beside the screen-width box that already says the width; it reads "Home · Double-click text to type".
- The To-dos count in the bottom strip was in typewriter type in a square box; it is a soft pill in the page's type.
- Menus: the intro was three sentences of system words; it is two plain ones. The header note no longer says "(Reference
  layout)", and a category past the limit no longer points to a note "below" that sits above it.
- Media: the intro no longer lists pixel widths.

**Noticed, left for later**
- The left panel's gutters differ: headers at 16px, Page and Words cards at 12px, Style's map card at 24px.
- Style › Every setting: the group hints ("What shoppers see first…") run to the panel's edge with no right margin.
- Basics: "Your shop's name" says what the name does twice (above the box and again below Rewrite with AI).
- Top bar: "Live / the shop shows this" sits on two lines; "Previewing: Home" under each panel title repeats the page picker.
- Menus: Find categories is an empty box with no hint, larger than every other search box in Studio.

## 3 December 2026 (desktop only)

**Screens reviewed** (shop admin fixture, desktop 1440 and 1280, phone glanced at): Marketing › Gift cards, Social posts
and Sales channels, Settings › Payments, Taxes, Emails, Google, Apps, Plan & billing, Security and Close shop, Online
store, Stockroom › Invoices, Quotes and Repeating, Tax centre, Bookkeeping › Expenses.

**Fixed** (one PR)
- Pill tabs (Payments, Apps, invoice and quote filters, Tax centre periods): the tabs you weren't on were grey and thin
  beside a bold chosen one, so the row looked half switched off and each tab changed width when picked; every tab is
  ink 600 on white as v4 draws them, with v4's 18px sides.
- Tabs above a page (Marketing, Invoices) were 12px; they are v4's 13px sub-page pills.
- Sales channels: the line under the title wrapped to two rows, so Marketing's tabs dropped 20px when you switched to it;
  it reads "Sell on Facebook, Instagram, Pinterest, TikTok and Google." on one line.
- Gift cards: a Disabled tag touched the amount beside it; they sit 10px apart.
- Invoices: invoice numbers were 16px against 14px quote numbers on the next tab (the row button's reset only loaded
  with the Quotes page); they match.
- Tax centre › Tax by channel: each row sized its own columns, so the bars started and ended at different places; they
  line up.
- Settings › Google: a "Google — Every Google service now has its own page. Open Google settings" card pointed back to
  the page it sat on; it is gone.

**Noticed, left for later**
- Bookkeeping › Expenses: "You have 2167.00 of website sales" shows money without the currency sign or thousands comma
  (the stockroom's gap wording, shared with the stockroom app); Remind me later / Not missing sit 10px in from the text.
- Plan & billing: the "No plan details yet" and "No bills yet" lines sit 20px in from their card titles.
- Online store: the Live now tile and the Your website card both show the look's name large ("Atlas" twice).
- Tax centre at 1280: "Before you file" wraps every line, making the four tiles very tall with empty white space.
- Settings › Google: a 48px gap between the connection card and Your own visits (24px elsewhere).
- Payments: the third tab reads "On the shop & related settings"; a shorter name would scan better.

## 4 December 2026 (desktop only, control room)

**Screens reviewed** (walkthrough control room, desktop 1440 and 1280, phone glanced at): Activity log, App store,
Bookings (beta), Breach register, Launch, Messages to brands, Emergency payments, Account recovery, Repairs, Setting up,
Prices and sign-up, Shop types, Sign-ups, Jobs. First pass on most of these since 25 November.

**Fixed** (one PR)
- Prices and sign-up: tick boxes and number boxes shared one four-column grid, so the form zigzagged (noted 25
  November); the three switches stack first, then the number boxes in their grid. The CAD and USD fee labels no longer
  add a second bracket "($)" after "(CAD; running cost comes on top)".
- Activity log: the shop box ran the full width with "Show" as bare words at the far edge; the box stops at a readable
  width and Show is the outlined button, beside it. Sign-ups › Invite someone and Emergency payments get the same.
- Breach register: entries read "Found 2026-12-04" and "kept until at least 2028-12-04"; they read "Found Dec 4, 2026".
- Shop types › Changes of type: dates read "2026-12-01"; they read "Dec 1, 2026" like every other date in the room.
- App store: "Send again" on a notice was underlined words on a cream pill; it is the plain pill.
- Setting up › Starter websites: starter names broke inside a word on a laptop ("Wareho / use", "Commissio / n"); they
  wrap only between words.

**Noticed, left for later**
- Sign-ups and Messages: empty states are still dashed boxes with a large full-stopped title, unlike the shop admin's
  plain white cards.
- The waitlist: a person with no brand name shows their email twice (Brand and Email columns).
- Starter websites: "Mark New" and "(its own)" wrap to two lines on a laptop; the table has nine columns.
- Launch › Try it as a brand: a tall gap between each step's hint and its Open / Done row.
- Tick boxes: an unticked box is smaller than a ticked one (Prices and sign-up, Starter websites).

## 5 December 2026 (desktop only, sign-up and Plan & billing)

**Screens reviewed** (walkthrough, desktop 1440 and 1280, phone glanced at): the sign-up page (email step and About
your brand), the walkthrough's /signup/ page, Your shops (signed out and with three shops), Plan & billing (signed out, on a
free trial, paused, paying), the front page. First pass on the sign-up page since its redesign on 25 November.

**Fixed** (two PRs)
- Sign-up: the step pills sat 10px above the big title; they sit 24px above, and the Your new store tile moves with it.
- Sign-up: each kind of shop's tools line (PRODUCTS · STOCK · SHIPPING) wrapped to two lines in spaced typewriter
  capitals; it is one line in the page's own type.
- Sign-up: the running-cost note was in typewriter type on two lines; it reads in the page's type on one.
- Sign-up: the country hint sat 16px under its box where the shop kinds' hint sits 8px under; both sit 8px under.
  What happens next step 2 no longer leaves "time." alone on a line.
- Plan & billing: one page used three date styles ("4 Jan", "4 January 2027", "Jan 4, 2027", and invoices in whatever
  style the browser chose); sentences read "January 4, 2027" as the billing emails do, tiles "Jan 4", invoices
  "Jan 4, 2027", always in Toronto time.
- Plan & billing signed out: Sign in floated on the bare background under the title; it sits in a white card like
  Your shops' sign-in, and "We couldn't open your plan" gets a card too.

**Noticed, left for later**
- Plan & billing repeats itself: the four tiles, then Your plan ($5.00 again, Active tag again, next payment again),
  then a How you pay card that only says "You pay $5 a month." A calmer layout needs a design pick from Julian.
- Plan & billing: invoice amounts and column names are in typewriter type; the admin's tables use the page's type.
- Plan & billing: "Cards are kept by our payment company. We never see the number." leaves "the number." alone.
- Your shops: the mint "Free trial · Moth Press, 14 days left" tile repeats Moth Press's own card line below it.
- Your shops signed out: the dark tile has a tall empty gap between its headline and its one line.
- The walkthrough's Sign up page (/signup/) shows three steps and says "press" where the sign-up page says "brand".

## 6 December 2026 (desktop only, shop admin lists)

**Screens reviewed** (shop admin fixture, desktop 1440 and 1280, phone glanced at): Orders, Customers, Books ›
Collections and Reviews, Bookings, Analytics, Settings › Shipping, Stockroom › Count, All sales and Stockists. First pass
on most of these since the calmer-admin rebuild (4–5 December).

**Fixed** (two PRs)
- Drop-downs: on every page that left the older styling layer (Customers, Reviews, Count, Bookings, invoices…) the 36px
  field fill wiped the select's arrow, so Sort, All ratings and Everything (4) read as plain labels; the arrow is back.
  Toolbar choices take the Filter button's 13px type and 14px side; Bookings' All services / All statuses were grey
  outlined boxes beside black pills and are the same white pill.
- Orders: each total touched its Paid tag (the total's right side lost to the table's own cell rule); 28px apart.
- Customers: "Toronto, / Canada" broke over two lines; one line.
- Reviews: dates were "12/6/2026, 10:40:14 AM" in typewriter type; they read "Dec 6, 2026". Pending shows only in All.
- Collections: the card line restated the page description; it reads "3 collections".
- Stockists: description left "you." alone; shorter. The first tile had no small line so its figure sat low; "At 3
  shops". The overdue note floated under the table in body type; it is the notes line above the list. The card no
  longer repeats the page title.

**Noticed, left for later**
- Bookings: tile labels are spaced typewriter capitals (NEXT UP, THIS WEEK) where every other page's tiles are
  sentence case; the "This week" button between the arrows looks switched off.
- Customers at 1280: the nine-column table scrolls sideways.
- Settings › Shipping: its tabs are 36px with 14px type, against 31px / 13px pills on every other page; "+ New profile"
  is smaller than other main buttons and sits mid-page; the overview says "3 books priced" while the General profile
  card says "no prices yet".
- Stockists: shop names are 16px in a table whose other rows are 14px; an "Action" column heading over Settle buttons.
- Analytics: the "Google Analytics couldn't be read just now" note sits beside the period picker in one line of grey.
- Count: the "Count correction" reason pick-list sits in the search toolbar, where it reads like a filter.

## 8 December 2026 (desktop only, settings, analytics and money pages)

**Screens reviewed** (shop admin fixture, desktop 1440 and 1280, phone glanced at): Settings › Your shop, Shipping and
Sales tax, Marketing › Search, Take a payment, Bookings, Analytics, Inventory › Count, Stockroom To-do, Tax & Bookkeeping ›
Expenses and receipts. Kept to look-only changes (no buttons moved) after the 7 December pull request was closed.

**Fixed** (one PR)
- Analytics: the customer card spoke jargon in title case ("Customer Lifetime Value & Margins", "Average LTV", "Export
  cohorts CSV"); it reads Customers and profit, Average spend per customer, Came back, Profit margin, Download who came
  back and Download profit by product.
- Settings › Shipping: its tabs were 36px with 14px type where every other page's tabs under the title are 31px with 13px
  type (noted 6 December); they match on a laptop, and touch screens keep their 44px.
- Bookings and Take a payment: tile labels were spaced typewriter capitals (NEXT UP, SOMEONE AT THE DESK; noted 6
  December); they are sentence case in the page's own type like every other page's tiles (same for Events, Classes,
  Donations, Members and Rentals, which share the label).
- Expenses and receipts: receipt cards read "1 Apr 2026" beside "Nov 10, 2026" in Waiting for you; both read
  "Apr 1, 2026". The receipts email address broke in the middle of words; it wraps after the @ or a dot.
- Sales tax › Add your own rate: "Everything (all products)" was cut off in a four-across row; the form sits three across,
  and Add rate sits centred on the boxes beside it.
- To-do: the line under the title left "payments due." alone on a second line; it is one line.

**Noticed, left for later**
- Analytics: the customer card shows money as "$40.00" where the rest of the admin shows "CA$"; its title is 18px where
  Visitors per day is 14px; coloured tiles sit inside a white card.
- Take a payment: times are in typewriter type ("9:00 AM"); Check out and QR / Reader are bare words beside pill buttons.
- Marketing › Search: each row says "We can fill in: 1 photo description" and also carries a Can fill in tag.
- Settings › Shipping: the overview still says "3 books priced" while the General profile says "no prices yet".
- Settings › Your shop takes about seven seconds to show its form in the fixture, with a blank space meanwhile.
- To-do: "Customer WEB-1041 (WEB-1041)" repeats the order number.

## 22 December 2026 (desktop only, ways to sell, till, an order)

**Screens reviewed** (shop admin fixture, desktop 1440, Rentals and Events at 1280 too, phone glanced at): Events, Classes, Donations, Members,
Rentals, Bookings, Stockroom › Till, an order, Analytics, Customers. First pass on the five ways to sell pages. Look and
wording only; no button moved. (Runs from 9 to 21 December left no entry here.)

**Fixed** (one PR)
- Events, Classes, Donations, Members, Rentals: row buttons (Edit, Returned, Ask for a payment, Refund, End now, Mark
  sent, New post) were loose words; they are the pill every other page uses, white where they sit on cream or mint.
  Analytics' two downloads too.
- Dates: Events read "Thu 31 Dec, 6:00 p.m." and Rentals "05:00 – 09:00"; both read "Thu, Dec 31, 6:00 PM" style.
- Tiles on the same pages and Bookings: the words under a money figure sat 10px higher than under a count; they line up.
- Typewriter type on class times and prices, rental units, "In memory of" and Past fundraisers is the page's own type.
- Members: the stock notice had square corners; plan cards' Edit rows sit on one line whatever the plan's length.
- Rentals: a bar an hour or two long read "A."; it has no letter now (the name is on hover and in the list).
- Order: the scanning box touched "2 items"; the amounts beside each book line up on the right.
- Till: "Tap a book to add it." touched the line above Total.
- Analytics › Customers and profit: money shows the shop's currency ("CA$40.00"); padding and title match the chart card.

**Noticed, left for later**
- (Fixed the same day) Bookings week: a place held for the waiting list covered a booking at the same time (1 PM Wednesday);
  it sits beside it now, and narrow cards lead with the name, not the time.
- Bookings week starts at 3 AM when one early booking exists, leaving a tall empty stretch.
- Till: "Paid 6 other" in the day's summary doesn't say what other is; prices show "$" where the admin shows "CA$".
- An order: "9:42 a.m." where other pages write "9:42 AM"; the ⋯ and arrows are bare next to pill buttons.
- Customers: Trade accounts keeps its whole form open under an empty list; "Booked, no order yet" repeats down the table.
- Classes: a weekday and time can split over two lines ("Thursdays 6:30 / PM").

## 23 December 2026 (desktop only, the morning after the full restyle)

**Screens reviewed** (shop admin fixture with busy data, desktop 1440; 60 pages also scanned for odd dates, money signs, drop-downs and
search boxes): Stockists, Reorder, Apps, Bring people back, Tell a friend, Messages, Sales spreadsheet, QR codes,
Payments, Backups, Discounts, Gift cards, Newsletter, Sales channels, Social posts, Reviews, Insights, Shares and
royalties, Record a sale, Sales history, Parcels, To-do, Security, Your data, Team, Repeating invoices, Search, Customers.
Look and wording only; no button moved.

**Fixed** (one PR)
- Drop-downs in every form page (Record a sale, Your shop) and inside sentences (Bring people back, Emails) showed the
  browser's own arrow, jammed against the edge; they show the admin's arrow.
- Reviews: a 4.7 average showed five full stars; the last star fills only part of the way.
- Dates and times: Newsletter ("Monday 14 December", "9:00 am"), billing and Security ("3 November 2026"), Backups
  ("03:17 AM") and the Tax centre ("1 January") read like every other page.
- Newsletter: what an issue sold shows the shop's currency ("CA$486"), as other pages do.
- Record a sale: the total's label was spaced typewriter capitals; it is the page's own type. A shop that doesn't sell
  books read "1 copy" beside "2 items"; one place decides the word now (`copyWord`).
- Your data: a request's two tags broke around the email address; they sit on their own line. More is the size of the
  buttons beside it.
- Apps: its search box was squarer and shorter than the row it sits in; it is the round one.
- Shares and royalties: three black Pay buttons competed with Log expense; they are the quiet row button, and Items sold
  lines up with its row.
- Stockists: the words under each bar touched it. Parcels, Search and Security: the same gap between a figure and its word.
- Messages and board tiles: a last word no longer sits alone on its own line where the text can share it out.

**Noticed, left for later**
- QR codes and Sales history show the Sales tabs with none of them picked, so it isn't clear where you are.
- Tell a friend: rewards read "$5" where the admin shows "CA$" (it matches what the shopper sees).
- Shares and royalties: the Net after payouts tile is mostly empty.
- Stockists: three of four shops get the same mint circle.
- Apps: its tabs are 36px where a page's tabs are 31px; other Settings pages' tabs are the same, so it needs one decision.
- To-do: "Show all" is a bare word beside pill buttons.

## 24 December 2026 (desktop only, Marketing, stock, invoices and Settings)

**Screens reviewed** (shop admin fixture with busy data, desktop 1440; Marketing at 1280 and 1600 too, phone glanced at): Home, Campaign
links, Discounts, Gift cards, Newsletter, Launches, Products, Collections, Messages, Customers, Count, Stock and sales, Invoices, Quotes,
Repeating, and Settings › Your shop, Move your shop, Emails, Team, Plan & billing, Refer a shop, Shipping, Payments,
Sales tax, Google, Your data, Close shop. Tax & Bookkeeping, order pages and Studio left to the threads working on them.

**Fixed** (one PR)
- Marketing: Campaign links made it nine tabs, and Sales channels dropped to a second line on every Marketing page. A row of nine
  goes without its pictures below 1600 wide, and sits closer below 1400, so it stays on one line from 1280 up.
- Circles of initials (Invoices, Quotes, Repeating, Customers, Team): the next circle cut into the letters; they overlap
  less, and lilac and sky tiles have the same ring as the others.
- Count: the colour key was black and grey under a blue bar; it matches. Counts were in typewriter type with slashed
  zeros. "copies" in a shop that sells no books reads "items". Low stock at lines up with the box beside it.
- Products: "2 left" sat short of the edge where "21 left" reached it; they line up on the right.
- Settings › Shipping: prices read "$8.00"; they show the shop's currency ("CA$8.00"), in profiles, zones and rates too.
- Emails: the order email's picture ended in a blank white strip; it fills its tile.
- Your shop: the clock read "America/Toronto"; it reads "Eastern Time, Toronto" (from the shop's own zone). "Required"
  was in typewriter type; the designer link now looks like a link.
- Google and Your data: folded cards had small type and a thin outline; they match the cards beside them. Recent handled
  requests had the browser's own triangle.
- Payments and messages about email said "Email sender"; the page is called Emails. The test sale's tick boxes are rounded.
- Newsletter: "Stop it from going" lines up with the buttons above it.

**Noticed, left for later**
- Payments still says "Stripe publishable key is invalid", "test secret key" and "Check webhook": needs plain words.
- Shipping: "from CA$8.00" floats in the middle of the wide tile, beside the drawing.
- Emails: the sample email is headed "Your Press" in a shop with another name (in the preview pages).
- Invoices and Quotes: "not a stockist" repeats on most rows. Count's three shares can add up to 101%.
- Your shop: YouTube and Mastodon each sit alone on a row.

## 25 December 2026 (desktop only, about 50 shop admin pages)

**Screens reviewed** (1440, and 1280 for the changed ones): the newest pages (Ads, Channels and each channel's page, Launches, Points,
Trade accounts, Filters, Prices by country, Languages, Repeat deliveries, Analytics reports and notes, Customer accounts, Checkout
questions, Alerts), the rest of Marketing, Ways to sell, Customers, Count, Collections, Team, Security, Help.

**Fixed** (one PR)
- Big amounts broke in the middle of the number ("CA$1,525.8 / 0" on Channels). `BigFigure` (riso/board) shrinks an amount to
  what its tile fits; every tile whose headline is one amount uses it.
- Marketing with Ads is ten tabs, and Channels dropped to a second row. Ten stay on one row from 1280 up.
- Events: the next date split as "Sun, Jan / 3". Tell a friend left "$5" alone on a line, Points left "off".
- Settings menu: "Checkout questions" wrapped inside its pill.
- Analytics › Notes: the cards' figures sat at different heights.
- Ads and channel pages: the first week's label was not under its bar. Ads: the sold column lines up with longer amounts.
- Channels and marketplace pages: "CA$151" beside "CA$611.80"; amounts in a list all show cents.
- Points and Languages: the search boxes match the other lists. Members: a plan's Edit and Copy no longer touch.
- Launches: "in 22 days" starts with a capital like the line below it. Repeat deliveries: shorter "Card refused" line.
- Error messages no longer say their title twice.

**Noticed, left for later**
- Tax & Bookkeeping: Reports drops to a second row of tabs at 1280.
- "Change" is drawn three ways on Trade accounts and Points; Bring people back has a mint switch where Search has a black one.
- Events: "Money taken" cuts event names short ("Autumn l…").
- Filters: a shade it doesn't know shows as white. Analytics › Notes: a note's name covers the line.
- Tell a friend: "$5" on the pictures, "CA$" elsewhere.

## 25 December 2026, second pass (desktop only, asked by Julian)

**Screens reviewed** (1440; 1280 for Reports, Points and Trade accounts): Home, Orders, Products, Reviews, Bookings, Take a
payment, Events, Search, Analytics, Count, Reorder, Stock and sales, Till, Sales history, Parcels, QR codes, Backups,
Invoices, the Tax & Bookkeeping tabs, and several Settings pages.

**Fixed** (one PR)
- Bookings week: on a closed day, today's date was grey on its black chip and could not be read.
- Events "Money taken" and other ranked bars: long names take a second line instead of being cut off.
- Points and Trade accounts: the Change buttons are the same white pill as the other tiles.
- Invoices and Quotes: "not a stockist" repeated on nearly every row; now only the ones billed to a stockist say so.
- Supplier orders: "2 titles" reads "2 products" in a shop that sells no books.

**Noticed, left for later**
- Payments still shows technical words ("publishable key", "webhook") on the test-sale steps.
- The till shows "$" where the rest of the admin shows "CA$".
- Home: "Tidy up 6 small things" cuts its one line off.

## 25 December 2026, more rounds (desktop only, asked by Julian; four sweeps at once)

**Screens reviewed** (1440, many at 1280): daily pages, every Settings page, the stockroom and Tax & Bookkeeping pages, and
the pop-up windows and menus.

**Fixed** (one PR)
- Till, Count, Insights, To-do, All sales, Record a sale and Reports: shop-money amounts, shares that add to 100%, plain
  and non-book wording.
- Payments, Emails and launch checks: plain words; Stripe's own key names are kept. Shipping prices show the currency.
- Home rows, Analytics notes, Filters' unknown shade, Events, Classes, Repeats and Rentals: nothing covered or cut off.
- Order page: a sent order shows Packed ticked and is headed "Products".
- Pop-ups and menus: counts on the right, visible footer line, admin drop-downs, header pictures back, "Delete product".

**Noticed, left for later**
- Home help panel is titled "Overview"; a sale's side panel has technical wording about record numbers.
- Product table view and Bookings' narrow overlapping entries still need work.
- Order page "…" menu, refunds and part shipments were not opened.
- Plan & billing, Refer a shop, Rules and Google show "not loaded" in the preview pages, so were not reviewed.

**Follow-ups, same day**
- Country is picked from a list in New order to pay, Correct the receipt and a product's country of origin.
- The raw page tags in the description box were only the preview shop's made-up products (imports already turn them
  into plain words).
- The two profit figures were the preview pages too: Reports was not given the same made-up records as the Overview.
  Both pages add up profit the same way.

## 26 December 2026, overnight rounds (asked by Julian: "continue refining the design of the colophon app over multiple rounds")

**Round 1, the order page** (1440, 1280 and phone: to pack, needs attention, sent, plus the refund, hold, change and label windows)
- Every time follows the shop's own clock (`shopMoments.ts`): the header and the history could show different days.
- An address problem names only what is missing or wrong. Warning boxes are rounded and no longer touch the line above.
- The price shows once for a quantity of one. "Mark delivered" shows once, in the bar. Steps count "items" like the rest.
- "Order 1165" as the title; tags under it are white pills; lines that open use the admin's own arrow, here and on other pages.
- Phone: the Pack and ship card had a double margin.

**Analytics, its own thread the same night** (1440, 719 and phone, day and night, a new shop, a busy one and one with years of orders)
- Redrawn with real charts over time, reasons and next steps, and new Sales and Customers tabs. Skip it in the next rounds.
- A menu near the side menu opened underneath it; every admin menu now measures from the page's own edge.

**Round 2, what a brand new shop sees** (about 30 pages with nothing on them, 1280 and phone; open the preview admin with `&empty=1`)
- Stockroom pages that said "Add a title first" now say "Add a book first" (or product) and have a button to the products page.
- Orders has the illustrated first screen the other pages have; a first screen alone in a card no longer has a second frame.
- Customers, Members, Shipping and Search: no words that contradict an empty shop. Events, Classes: pictures and icons no longer cover words.
- Tax & Bookkeeping: six tabs stay on one row at 1280. Newsletter: room between the title and the words under it.

**Round 3, the product page, a new discount and gift cards** (1440 and 1280, every section open)
- Weight's unit box was too narrow to read. Costs in Other prices showed "$" where the page shows "CA$".
- Hints that said "Blank = …", "reference prices" or named old tabs are plain sentences. A general shop no longer reads "book page" or "Publishing details".
- Details rows line up along the top; the size guide's two boxes no longer touch; Repeat deliveries has its picture.
- New discount: the offer is the big line in the blue card, with its limits under it. "Issue" and "Give a gift card" were two names for one thing: it is "Give" everywhere.

**Noticed, left for later**
- The product page has two checklists in its right column ("On this page" and "Still to fill in"). Joining them moves blocks, so it is an idea to show first.

**Round 4, the product table, the till and the windows behind the lists** (1440 and 1280, phone glance for the table)
- Edit in a table: white rounded card, cream boxes with the money sign and "g" inside, one focus ring, orange for a changed
  box, 40px photos, all seven columns in view at 1280, the save bar as the usual floating pill.
- Till: "Sold out" instead of "0 left". Stockist window: "They owe you" shrinks before it breaks; "Nothing to pay" for a dash.
- Classes and bookings: "Sat 26" instead of "26 Sat". Event guests: amounts line up on the right.
- Dates on the shop's clock in gift cards, payment links, team, security, saved websites, shop errors and social posts.
- Looked at and left alone: invoices, quotes, repeating, payments, expenses, money in and out, rentals, donations, links,
  link page, social posts, reviews, launches, prices by country, bring people back.

**Round 5, the boxes people type in, and phone lists** (every page and 122 windows measured by script)
- One look for every typed-in box: 12px corners, no outline until it is used, white on a cream panel so it never vanishes.
- Phone: bottom menu says "Bookkeeping" (it ran into Invoices); trade accounts and product cards show whole names.

**Round 6, discounts, apps, settings and invoices** (1440)
- Discount kinds in plain words (Money off; Buy some, get some; Spend more, save more); "Not typed yet" for a dash.
- White outlined buttons inside forms are now the cream pills used everywhere else (`.rp-fk-pill`).
- Apps: names line up across a row. Checkout questions: the preview is as tall as its questions.
- Dates on the shop's clock in apps, booking links, texts, reviews, terms, email deliveries and changed orders.
- Looked at and left alone: payments, plan and billing, customer accounts, reports, tax centre, sales history, team, parcels,
  points, messages, collections, customers, new event, class, rental, plan, booking, launch and gift card windows.

**Round 7, the pop-up windows** (102 opened by script at 1440 and 90 at phone width, looked at one of each kind)
- Product page questions: the title wraps (it ran past the window and pushed the close button outside).
- Price and stock window: shows the product's photo (it always showed a letter).
- Block time: first names when three or more bookings share an hour; short bookings no longer cut their name.
- Sale details: no "Order —"; "You or your team" for "Publisher"; a sale that can't be voided says where to fix the stock.
- Gift card: "From" only when known. Hang tags: tighter rows. Event guests: cream cards. Late invoices: room under the date.
- General shops: "Name" and "What it cost to make" when adding a product; "Product page" when cropping a photo.
- Left: invoice preview reads "Your Press" in the sample shop only.

**Round 8, the shop's clock and names**
- Social posts read, show and schedule times on the shop's clock (they used the computer's); the time box names the clock.
- Activity logs, email deliveries and backups: days and times on the shop's clock.
- Home's help panel and browser tab say "Home", like the menu (they said "Overview").
- Layout ideas to show, not built: the product page has two checklists on the right; Settings › Shipping has no settings list on the left.

## 26 December 2026, daily pass (desktop only: control room, public website, account pages)

**Screens reviewed** (walkthrough, 1440, with a check at 1280 and on a phone): all 52 control room pages, the public
website, sign-up, status, trust, Your shops and Plan & billing.

**Fixed**
- Control room dates read one way ("December 14"); some pages said "14 December". Times too ("9:00 AM", not "09:00").
- Canadian amounts say CA$ on Coming up, a shop's ads and Your shops; they said "$24.00" and "CAD 0.00".
- Names ending in s: "Moth Press’ free trial", not "Moth Press’s", on every control room page.
- Every switch in the control room is the same green when on; some were black.
- Drop-downs and lines that open on Test shops and the account pages show our own arrow, not the browser's.
- Your shops: "Storefront setting", "Check provider" and "2026-12-26 · America/Toronto" are now plain words.
- Plan & billing: "Displayed invoices · 3 / 3", "loaded history", "Issue month" and the email alert note are plain words,
  in English and French.
- The number on a chosen black pill can be read; an open privacy breach no longer shows a green tick; the waitlist and
  the shops board count days the same way.
- Public footer: "Français" no longer falls alone on a second row.
- Small print on platform pages is in the page's own type, not typewriter type.

**Noticed, left for later**
- Plan & billing: "Pending" shows three times in one card before a shop's first count.
- Page subtitles in the control room: some end with a full stop, some don't.
- Pricing (Add your card fees) and a shop's page (Everything on record) still show the browser's triangle.
- Small print in tables, labels and web addresses on platform pages still uses typewriter type.

## 28 December 2026, daily pass (desktop only: platform emails, new Shipping and starting-a-shop pages)

**Screens reviewed** (1440, with a check at 1280 and on a phone): about 95 platform and shop emails; Settings › Shipping
(all its pages and windows); every page of starting a shop; the new lists and menus; Home, Online store, Discounts,
All sales, Messages, Your shop, Apps and the six Tax & Bookkeeping tabs.

**Fixed, emails** (#1780)
- Alerts, new sign-ins, account recovery and late nightly checks printed the computer's time
  (2026-12-28T15:04:12.345Z); they say "December 28, 2026 at 3:04 PM (UTC)". The samples hid it: they now use real times.
- A fault that is still going on, and a check-up with something to fix, no longer have a green header.
- Lists hang on a tick or a dot; an amount in the title isn't repeated under it; the sign-in code is in the email's own type.
- "1 shop(s)" and "press" for any kind of shop.

**Fixed, shop admin**
- Shipping profile: "usually CA$22.00" stays on one line; a price box you are typing in has one ring, not two.
- New profile: the places of a profile you can copy are readable (they were cut at "Canada, The terr…").
- Page descriptions fit on one line when there is room, and never leave one word alone on the next.
- A pop-up window's title on its own sits level with the close button (it sat higher).
- "… is in your shop": its three links stay on one row.

**Noticed, left for later**
- Starting Home: empty space under "Get paid". Settings › Shipping has no settings list on the left.
- Notes to the platform owner have no button to the page they are about.
- A web address in an email's title can break at its dash.
- Planned-work emails say "4:00 a.m."; the others say "3:04 PM".
- The "card switch" email is for a choice of card company that was dropped.

## 28 December 2026, a normal day in the shop admin (add a product, send an order, answer a customer, check the money)

**Fixed**
- Buy a label stopped short of the parcel boxes; the rates opened under the bottom bar.
- A new product's page changed its layout after the first save.
- Buttons whose words vanished when pointed at (Channels, Bookings, Events, Classes, Rentals, Marketing, list cards, the website card).
- "Book" in messages of shops that don't sell books. "You keep 100%" now says when no cost is added.
- Two different totals were both called running costs (Overview, Expenses).

**Shown to Julian, then built the same evening ("Yes, all three"):** finished order steps on one line; open the next order after sending; centimetres for Canadian parcels.

## 29 December 2026, finding and starting things in the shop admin

**Fixed**
- The search box found nothing for 17 of 41 everyday phrases ("change password", "cancel order", "who owes me"). It finds a page for each now.
- Home's New menu opened a list to press a second button on. It opens the form, and can make an invoice or log a cost.
- No way to make an order on a phone.
- Menus near the bottom of the window ran off it. Customer filters were one long flat list.
- "Log a cost", "Log an expense" and "Add expense" were the same job.
- On a laptop, the box for an item's name on a new invoice was a sliver. The name has its own line now, with quantity, price and discount named under it.

## 29 December 2026, daily pass: the pages shoppers see (1440, checked at 1280)

**Screens reviewed** (sample shops of Slow Season, Catalogue, Aurel, Larder, Warehouse, Workshop and Ritual): product page and sold out,
bag, checkout, thank-you, order tracking, sign-in, saved list, search, filters, pop-up, cookies, page not found.

**Fixed**
- Shops with round buttons had square, widely spaced ones in search, the saved list, sign-in, checkout, thank-you, tracking,
  filters, the pop-up and cookies. The "quiet" page style now takes the shop's own button corners, and its fields match.
- Headings on those pages were always thin; they use the shop's own heading weight.
- Sample shops said "Free delivery over $80" at the top while the bag counted to $40. The bag counts to the amount the shop's words give.
- Capitals in the middle of a sentence or the whole way through: NOTIFY ME, ORDER #, Thank You, Order Confirmed, Continue
  Exploring, Track Order, Back to Store (English, French, German, Spanish).
- A sold-out button was almost invisible; it has an edge and readable words.
- Tracking said "Your order" twice. The empty saved list lines up with its title. Dashes left the cookie choices and the contact error.

**Noticed, left for later**
- Thank-you: the order number stands twice, in the green tag and under the heading (both are the owner's to edit).
- "Complete your collection" in the bag reads oddly for bread or clothes.
- Sign-in: a bare line with no "or" between the two ways in. Catalogue's quantity stepper is round while the rest is square.
- The "Notify me" box is narrower than its column in Catalogue and Warehouse.

## 29 December 2026, shorter forms (Julian's pick: all three)

- Log a cost: the receipt and the amount come first; who was paid, trip, reference and currency are one press away.
- New discount: what shoppers get comes before the code; several codes and the note are one press away.
- New invoice, quote and repeating invoice: who and when it is due; the number, dates and filing are one press away, with what they hold written beside the button.

## 29 December 2026, Messages like email (Julian's pick)

- The list and the open message stand side by side; a phone shows one or the other. It opens on whoever has waited longest.
- After an answer, "Next" goes to the next person who has had none. The week chart and the answered ring moved under the mailbox.

## 30 December 2026, daily pass (desktop only: 1440, checked at 1280)

**Screens reviewed**: control room Today, People and one person, a shop's page, Privacy, Reports, Taken down, Sales,
Connections, Email setup, Your team, Coming up, Search, and the panels they open; shop admin Home, Orders, Messages,
Customers, Invoices, SEO, Shipping.

**Fixed**
- Every side panel in the control room is the same white, rounded one. "Block somebody", "New campaign", "Who gets it", "Choose a drawing" and Protection still opened as the old cream one, where a box could be the colour of its background.
- Connections shows each company's logo (`shared/brand-logos`) instead of the same link picture twenty times. A company the kit has no logo for keeps the plain mark, coloured by how it stands.
- People: the date says what it is ("Last change Dec 30") and lost its empty ring.
- Dates across the control room leave the year out while it is this year, whatever the browser's language (`control-room/ui/dates.js`).
- Email setup: "Let it go" could be read as "send it". It says "Throw it away".
- Privacy said the 30 days twice. "Marketing, Search" says SEO, the page's name now.
- Shop admin: "On your website" has the corners and no outline of the cards above it, one link fills its row, and the AI words on SEO no longer end on a lone word.

**Noticed, left for later**
- Today: the To do tile has room to spare at its foot. Shop admin Home, "Tidy up": "Wrong Stripe key" is technical.
- A shop's page opened from its address draws the keyboard ring round the shop's name. Kept: `look.test.js` allows no ring to be removed.
- No logo in the kit for Shippo, Klaviyo, Slack, Plaid and Twilio: each needs its owner's own file and terms. Amazon stays out on purpose (`shared/brand-logos/README.md`).

**Later the same day**
- Messages: ready-made replies stay on one row at every width. "All replies" is always there and lists every one, with the link to their order.
- Coming up says whose privacy request is due, to the owner only: a helper can open Coming up but not the requests.
- GitHub's logo joined the kit.

## 30 December 2026, night mode, printed papers and leftovers (Julian: "Do #3, 4, 5, 6")

- Night mode and empty, loading and error screens: two unreadable search boxes and some clumsy wording fixed (`agent-notes/admin/2026-12-30-night-and-states.md`). Phone width and most pop-ups were not checked in this round.
- Printed papers and business emails: see `agent-notes/admin/2026-12-30-papers-and-emails.md`.
- Old "left for later" lines: see `agent-notes/admin/2026-12-30-leftovers.md`.

## 31 December 2026, daily pass (desktop only: 1440, checked at 1280)

**Screens reviewed**: every shop admin page in the menu, 98 with their tabs (website side, stockroom side, Settings), the day after all its text sizes changed. Nothing had broken. Not reviewed: the designer, pop-ups, night mode.

**Fixed**
- Helper: the side column's buttons and boxes were the colour of the page. New chat, Past chats and Saved shortcuts have white faces, and Playbooks is one card.
- Settings: the list keeps its search box in view while it slides.
- Dates in lists (sales, payouts, quotes, repeating invoices, bills, customers, gift cards, reviews, privacy requests, donations, members) leave the year out while it is this year (`shopShortDay`). Papers, emails and exports keep it.
- Bookings and Classes: a week across New Year names both years.
- "On your website" at the foot of Bookings, Events, Classes, Donations, Members and Rentals is the same card as on every other page, and no longer says there are no events when there are some.
- Events: full names under Money taken; the ticket tile has its blue back. Classes: Edit and Copy stand together. Team: "+2" is level with the circles.
- Record a sale: every part has its picture; price and stock stand the same way on every tile.
- Shipping: New profile has the kit's plus. Welcome offer says "the designer". The To do list lost its long dashes.

**Noticed, left for later**
- Plan & billing: "7 cents an order so far this month, across 23 orders" ends on a lone word. Stock and sales: the status line under the title holds four facts in a row.
- Shipping's own tabs are smaller than the tabs on other Settings pages. Policies: a wide gap above "On your website".

## 1 January 2027 (daily pass, desktop only)

**Screens reviewed** (1440, checked at 1280 and at night): the website designer's panels, windows and menus (parts list,
Text & labels, Pages, Photos, version history, Look, header layouts, sharing, plan changes), and about 39 pop-ups, side
panels and menus of the shop admin.

**Fixed** (one PR)
- Parts list: pop-up names are no longer cut ("Shopping …", "Cookie ba…"); "Open" is a small pill and every row lines up.
- Text & labels: the search was a tiny plain box; it is now the designer's own search field.
- Version history: an unnamed published version is titled by its date, said once.
- "Logo in the middle" header: a long menu drops to a centred row below instead of running over the logo.
- "Which products use this page": the default choice is no longer cut off.
- The bar above a selected part no longer shows two dividers with nothing between them.
- Yes/no questions: the close button sits level with the picture, with room between the coloured top and the words.
- Gift card panel: name and email on their own lines, no half-empty row of tiles, amounts no longer in typewriter type.
- Member panel: a long note goes under "Payments" instead of wrapping beside it.
- Menus that mix rows with and without a picture: every name starts on the same line.

**Noticed, left for later**
- Phone, "Big name" header: the bag's total overlaps the shop name. "One bar" on a tablet: the logo runs into the icons
  when many ways to sell are on.
- The designer says "section" in some menus and "part" in others; the bag's words are titled "Cart" while the list says
  "Shopping bag"; "Words for Pop-up" opens the general words.
- The designer's width, zoom and template pickers show the browser's own arrow; the visibility tools show a raw time zone.
- Pages panel: "Pages" is said twice, and addresses are in typewriter type.

## 2 January 2027 (daily pass, desktop only)

**Screens reviewed** (1440, some checked at 1280): 47 shop admin pages at night (24 stockroom, 23 website side), with the contrast
of every word measured, and about 50 stockroom pop-ups, side panels and tabs by day. Night mode had nothing to fix.

**Fixed** (one PR)
- Expenses: a kind of cost with nothing spent still showed a sliver of orange. Its bar is empty now.
- Expenses: the address to forward receipts to no longer leaves its last word alone on a line.
- Going through emailed receipts was titled "Receipts to find". It says "Receipts to look at", and the drawing is mint instead of pale grey.
- Mark paid told owners to "use the stockroom, which asks for the rate". That screen is gone, so the line is too.
- End of day with no sales: a proper empty state instead of one grey line.
- Invoices, stockists, repeating costs and supplier orders leave the year out while it is this year (`shopShortDay`), like the other lists.
- Orders ("On the way, sent Dec 30") and Trade accounts ("last on Dec 18") stay on one line in January: `shopNearDay` drops the year within half a year.
- Home, "Also needs you": no more last word alone on a line. New invoice: the remove button has the kit's cross.

**Noticed, left for later**
- Mark paid has no way to record an invoice paid in another currency.
- Shares and royalties in January: the year-end slips tile speaks of the new year, while the slips due are for the year just ended. Fixed the same day (`slipsYear`).
- The year menus offer next year first. Everything to do: every row has its own black button.
- Payments: "On its way CA$0.00" and "Nothing on its way" say one thing twice.
