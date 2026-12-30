# Control room

The platform's own admin (code plan 2.8; closing a shop, emergency payments, the breach register and the backup person
are plan 8.4 to 8.7; the owner's controls are Phase 9). Platform admins only: a confirmed email on
`PLATFORM_ADMIN_EMAILS` (comma-separated). The list is empty unless it is set, so nobody is an admin by accident.

## Signing in: Google alone

Every control-room call, the support inbox's and account recovery's admin calls and the backup person's run book need a
listed, confirmed address, a sign-in made **with Google**, and one under 12 hours old (`controlRoom.js` `signInProblem`:
the ID token's `firebase.sign_in_provider` and `auth_time`, both signed by Firebase). The platform's other pages also
take an emailed link; that never opens this room, even for the owner's address.

There is no authenticator code (22 December 2026, Julian: "just a google sign in is fine"; it was asked for from plan 9.1
until then). Google sign-in keeps asking for a code while an app is on the account, so the web door takes it off the
people in `PLATFORM_ADMIN_EMAILS` and `PLATFORM_BACKUP_PERSON` each time it starts (`adminCodes.js`). One effect to know:
if one of them turns two-step on from the account page for a paid shop of their own, it comes off again. Shop owners'
two-step sign-in (`accounts/twoStep.js`, the shop admin's Settings › Security) is separate and unchanged.

The sign-in card: a kept sign-in shows "Checking your sign-in…", never the Google button, and the room opens as soon as
Today answers. Each failure has its own words in the card itself (`signInSteps.js`); a closed Google window says nothing.
Google always asks which account. A refused sign-in is signed out so the button starts clean. See the card with
`npm run walkthrough`, then `/control/?signin=ask`.

## Round two (24 December 2026): the street, sample shops and blank pages

Plan with pictures: "Build it all, with The street (A)". The decision is in `docs/decisions/2026-12-24-control-room-round-two.md`.

- **The street** (`ui/streetUi.js`, `street.css`): Today opens on a street with a building for each shop, its website in
  the window. `townShops` decides the order (trouble, first sales, best week, newest) and the one tag each shop gets;
  `street.test.js` pins both. A website that is down has its shutters closed, a shop being set up has boards up, and free
  plots fill the row. Sky, ground and lamp colours are in `shared/admin-look/colophon.css`; a building's own wall is its
  starter website's strong colour (`WALLS`): add a line there for a new starter.
- **Sample shops** (`samples/`): "See it with sample shops" fills every page with made-up shops for that browser tab.
  `samples.js` answers in place of the platform, moves the kept dates to today, and refuses everything that would save or
  send. **After a page asks for something new, or an answer gains a field, run `npm run samples`**;
  `samples.test.js` fails until you do. `steady.mjs` holds the clock and made-up ids still,
  so the file changes only where the platform's answers did. After a merge changed it on both sides, run it once more.
- **Blank pages**: a page with nothing in it yet uses `blank` in `ui/rows.js` (a drawing from `ui/tiles.js`, what will
  show there, and the way to see it with sample shops). `nothing` stays for a part of a page.
- **Real pictures of websites**: while a shop's pages are drawn, its home page is photographed at computer and phone size
  (`apps/shop/scripts/homePicture.mjs`), and `services/release-runner/sitePictures.js` keeps it in the registry, up to twelve
  designs a shop. `sitePictures.js` hands them over, `useRealPictures` in `shopPicture.js` puts them wherever a shop's
  picture stands (the starter's picture until there is one), and a shop's Story tab shows "The website over time"
  (`ui/websiteUi.js`).
- **Live** (`live.js`, `ui/liveUi.js`): the payment service writes one line for each card payment it passes on to a shop
  (shop, amount, time; never who or what), kept nine days. The page reads the day once, then only what is new: every ten
  seconds while Live is open, once a minute on Today, never while the tab is hidden. A test shop's orders show as
  "Practice" and are never in a total. An order paid some other way than by card isn't on Live; it is in the daily totals.
- **Growth** (Marketing; `growth.js`, `ui/growthUi.js`): visits to Colophon's website (`waitlist/visit.js`, `signup/visits.js`: a
  number for each day and kind of visit, no cookie, nobody's name or address), then who asked to join, made a shop,
  opened and sold. "What if you had" takes the fee less about 2.9% and 30 cents a bill.
- **The week** (`week.js`, `ui/weekUi.js`): Monday to Sunday, from the daily counts on each shop's row (`sales.js`, whose
  `earlier` keeps the orders older than twelve weeks, so a 100th order can be told). One moment a shop, the one that
  matters most. "Send a card" emails the owner and puts the card on the shop's Home for two weeks; one card a moment, ever.
  The email's picture comes from `/api/card-picture`, whose address can't be guessed. The Monday email says the same week,
  and Today shows the newest moment that hasn't had a card.
- **News on a shop's Home** (`messages.js` "card", `newsArt.js`): the tile a letter below puts on Home. The shop's side is
  `apps/shop/src/app/admin/overview/NewsTile.tsx`; it keeps what its owner saw and pressed, which "Sent" counts. A new
  page for the button goes in `newsArt.js`.

## Messages (28 December 2026): everything written to everybody

Why it works this way: `docs/decisions/2026-12-28-messages.md`.

- **Write** (`#messages`), **Sends by itself** (`#messages-auto`) and **Who hears from you** (`#messages-readers`). The two
  new pages are `ui/messagesDesk.js`; all three read `/control/letters`.
- **Who can be reached**: `letterPeople.js`. Shops, and people on the waiting list (`w-…`, shaped like a shop so one letter
  reads for both). Never a shop's own customers.
- **News needs a yes** (`accounts/news.js`). `leftOut` in `letterWords.js` is the one rule for who the email skips and why;
  the page, the sending and the result all use it. `isService` letters ("About their shop", "A change they must know")
  go whatever an owner chose, and carry no stop link: never put an offer in one.
- **Nothing leaves for five minutes** (`UNDO_MS`). `letters.tick` (job `letters`) is one small read unless something was
  just approved; the hourly `press-messages` job does the chosen days and the ones that send themselves.
- **A few first** (`few`): the rest wait in `held` for a second yes, and Today says so (`needs`).
- **Sends by itself**: a letter with `auto: { when, days }`. On is state `auto`, off is `draft`. `MOMENTS` and `momentDue`
  decide who is due; it never writes about anything from before it was switched on, and looks again just before it sends.
- **A question** is the block `ask`; `letterAnswers.js` is its public page and its count. Opening the link counts nothing.
- **On your website** (`#messages-site`; `siteLine.js`, `siteLineWords.js`, `ui/siteLineUi.js`): one line across the top of
  Colophon's public website, drawn by `waitlist/site.js` from `GET /api/site-line`. It leads only to the pages in `PLACES`,
  comes down by itself after its last day in Toronto, and shows on the French pages only when it was written in French.
- **Stop every message** is `platformState/letterPause`. Bills, sign-in and order emails don't go through here.

## Email setup, and emails that had to wait (30 December 2026)

Why it works this way: `docs/decisions/2026-12-30-email-from-the-control-room.md`.

- **Set up › Email** (`#email-setup`; `emailSetup.js`, `ui/emailSetupPage.js`): the five steps to get Colophon's emails going.
  `services/email/setupCheck.js` looks at the domain's lines and asks Google for the same token every send starts with;
  looking never sends. The switch (`services/email/switch.js`, record `emailSending`) turns on only when Google says yes.
- **Emails that couldn't go out** are kept in `emailWaiting` (`services/email/waiting.js`) and tried again by the `letters` job.
  A new kind of email waits by itself unless it is in `NO_COPY`, pausable, a letter, or goes to the platform's owner. If its
  words go stale in less than three days, give it a shorter time in `SOONER`.
- Anything that asks "is email on" asks `emailSwitch.isOn()`, never `GMAIL_SENDING`.

## Round three (24 December 2026): emails to shops, and Marketing

Plan with pictures: "Build it all". Why it works this way: `docs/decisions/2026-12-24-emails-to-shops.md`.

- **Messages** (its own place in the menu since 28 December 2026, see "Messages" below; `letters.js` on the server, `letterWords.js` shared with the page, `ui/lettersPage.js`,
  `ui/lettersUi.js`, `ui/letterWriter.js`, `ui/letterView.js`, `letters.css`). One letter is a list of blocks. The page
  draws them in `letterView.js`; the real email draws the same shapes in `services/email/letterParts.js`: **change both
  together**. A new block also needs `keepBlocks`, `missing` and `blocksFor` in `letterWords.js`.
- **Who**: `GROUPS` in `letterWords.js`, joined with "and". The list is fixed the moment it is sent or set.
- **When**: each shop's own clock (`shopClock`). The hourly job sends what is due, and the five-minute one what was just approved, 200 a run and 800 a day, so sign-in
  codes and order emails always have room.
- **Pressed**, never opened: links go through `/n/go`, `/n/stop` stops the news and brings it back. Neither says who
  the owner is; the key in it is random.
- **Drawings** (`artwork.js`): one set for the control room, emails, posts and ads. Add one there, then
  `npm run artwork` makes its pictures for emails.
- **Marketing** (`marketing.js` on the server, `marketingWords.js` shared with the page, `ui/marketingPage.js`,
  `ui/marketingUi.js`, `marketing.css`; why: `docs/decisions/2026-12-24-marketing.md`). `GET /api/control/marketing`
  answers for every tab, Growth included.
- **Campaigns**: `/go/<name>` opens `campaignPage.js`; a press is one more on that day, never a person. The name travels as
  `?go=` through the website to sign-up or the waitlist (`waitlist/visit.js`, `join/`), which is how a shop is counted
  under it. A name is fixed once made: flyers carry it. Its code is drawn here (`qr.js`). Spend is typed in; the
  ten-minute job emails the owner once when it reaches the limit they set. No ad account is connected.
- **A longer free trial** (28 December 2026): a campaign's `trialDays` (`TRIALS` in `marketingWords.js`). Its page, the
  pricing page and sign-up say those days (`/api/plans?go=`), and `signup/frontDoor.js` writes them on the person's setup
  the day they come (`goTrial`), so they keep them if the campaign ends first; `waitlist/invites.js` does the same for
  somebody on the waiting list, from the campaign's `trialLog`. `startTrial` never gives fewer than the usual
  days, or more than `MOST_TRIAL_DAYS`. Any words about free days on its page show the days sign-up
  gives today (`withDays`).
- **Posts and ads** (`ui/postMaker.js`): drawn in the browser and saved from there; nothing is stored or sent.
  **Prices** (25 December) are three posts and a card for a fair, with the numbers from `waitlist/bill.js` and today's fee,
  so they always match the pricing page. "Give it its own link" makes a campaign that opens the pricing page (`opens`).
- **Shop stories**: an owner answers on `/n/story` with a key of their own. A yes waits for "Put it on the website"
  (`GET /api/stories`, filled into the front page by `waitlist/site.js`); a no takes it down at once.
- **People to reach**: a list with reminders, which show on Today (`toReach`) on their day.

## Today (`today.js`, plan 9.2)

The page opens on the numbers: monthly income, shops live, on a free trial, paying, signed up this week, failed
payments, paused and closed, then **Needs you** (shops with a problem, failed plan payments, the repair queue, waiting
support requests, recoveries to check, new shops stuck while being made), each a link to its place on the page. Income
counts each paying shop at its plan price (`billing.amount` when billing keeps it, else today's price), less its own
`billing.percentOff`; the test shop never counts. `GET /api/control/today`; give `createControlRoom` `settings`
(`liveSettings`), `supportStore`, `recoveryStore` and `signups` for the full list.

## The page (`index.html`, `app.js`)

Plain HTML and browser JavaScript, like the sign-up page; sign in with Google.

**Redesign four (Julian picked it 22 December 2026; Marketing joined on the 24th).** Seven places in the menu: Today, Shops,
Inbox, Money, Marketing, What shops get and Behind the scenes (`palette.js` `GROUPS`; a place has tabs, and a tab with several pages shows them as pills under it;
`placeOf(pageId)` says where a page lives). Only Today and Inbox carry a number in the menu; every other count sits on its
tab. Every page is: a title that is its place's name, one line, at most two buttons, the tabs, then the page. The last
block of `room.css` ("Redesign four") holds the look; add to it, not to the older layers above. Test shops never show on
Today or in its counts, except before the first real shop.

- **Today** (`todo.js` words, `ui/todayUi.js` drawing): the to-do list, one line per shop with its worst problem in plain
  words; the first is an apricot block when shoppers or money wait on it. Beside it the month's income, then "Your shops"
  as pictures. While there is no real shop the same places hold the steps left (`firstShop`), the launch checks as
  squares and the test shops. A new kind of "need" in `today.js` gets its words and its steps in `todo.js`.
- **Fix it** (`ui/fixPanel.js`): what happened, a button for each thing that can be done from here, and a note to the
  owner already written. `todo.js` names the steps, `FIXES` in `app.js` does them; anything that changes a shop asks a
  yes/no first (`ask`). The note goes out as a support conversation (`POST /api/control/support/write`), or as the answer
  when the owner already wrote.
- **Shop pictures** (`shopPicture.js`): the starter website a shop wears with its own name across the top. The nightly look
  (`driftWatch.js` `checkLook`) keeps `website: { starter, style }` on its registry row; the pictures are the shop app's
  own starter thumbnails, copied to `/control/pictures/` by `site/build.js`. A new starter needs its colours in `PICTURES`.
- **Shops** (`ui/shopsUi.js`): every shop as a picture with its plan and one tag, or as the older table (the list button;
  remembered on this computer). Filters sit behind one button. **Getting started** is a board (waitlist, setting up, open,
  first sale) from `GET /api/control/getting-started` (`gettingStarted.js`), read when opened. **Closed** holds shops that
  closed or are closing, with Delete for good.
- **One shop's page** (`#shop/<shop id>`, `ui/shopPage.js`): its picture and name, then tabs. Story has what needs you
  there (the same steps and note as Fix it), what's been happening, orders each week, what works, and your notes, from
  `POST /api/control/shop-story` (`shopStory.js`). Money, Setup, Apps and features, and People and access hold everything
  the older side panel had. A new section goes into one of those tabs (`shopTabs` in `app.js`), never above them.
- **Sales totals** (`sales.js`): once a night, two numbers a day for each shop, how many orders and what they came to,
  kept on its registry row. Never who bought or what. The terms and the trust page say so.
- **Use the free address for now**: a broken web address can't send shoppers on, so the shop's links and emails move to
  its free address (`services/domains` `standIn`) and move back by themselves once its own address works.
- **Money** (`ui/moneyUi.js`): This month is what each paying shop pays beside what it costs, and what that leaves
  (`moneyMonth.js`, `GET /api/control/money-month`); a second currency has its own total. Bills lists every shop's bills
  from Stripe (`GET /api/control/bills`, `billing.recentBills`). Costs, Tax, and Prices follow. A new price
  setting gets its plain words in `PRICE_TILES`; without them it shows the server's own.
  **Refer a shop**, now under Marketing (`ui/referralsUi.js`, `referralDesk.js`) sets what Refer a shop gives each side and its yearly most, and
  lists who brought whom and what it has cost.
  Costs also has **Turn AI off**, the one switch for every shop's AI and for Ask here (`switchAi`, the flag `shop-helper-calls`).
- **Behind the scenes** (`ui/runUi.js`): Right now has the last 30 days as strips (`thirtyDays.js`, written by the health
  checks, only when there is news) and the next update. **Send to all shops** and **Take every shop back one update**
  write one request (`sendUpdate.js`); `services/release-runner/run-send-request.js` starts it (docs/updating.md).
  **Start it from here** on Updates (`platformRuns.js`, `ui/platformRunsUi.js`) does the same for the platform and the test shops. A new
  daily job gets its plain name in `JOB_NAMES`, a new launch check in `LAUNCH_WORDS` (`ui/launchUi.js`); tests ask for both.
  The **Shop helper** tile under them (`GET /api/control/helper-health`) has this month's answers and how many failed,
  each AI's score on the repeat test and whether it may make changes, and the answers owners marked "Not right?". Add each
  to `apps/shop/scripts/askTasks.mjs` by hand, then press Done.
- **Errors** (`errorsDesk.js`, `ui/errorsPage.js`), under Behind the scenes › Safety: what broke on the platform
  (`services/errors/errorBook.js`, written by the web door, the shop's plan door and the server itself) and in shops. A
  code somebody was shown finds its error, here or in the find bar.
- **Inbox** (`ui/inboxUi.js`): who waits, the conversation, and the shop it came from, side by side; Questions and Lost
  access are the same page. **Draft an answer** (`draftAnswers.js`, `POST /api/control/support/draft`) writes from the help
  pages and the shop's own state; nothing is sent until you press Send. Saved answers open beside it. Writing to shops has its own place, Messages.
- **Ask** (`ask.js`, `ui/askUi.js`): one button on every page. It looks things up and writes drafts through the one AI door
  (`services/helper`), and suggests buttons; it never presses one. It reads the same facts Today and the shop pages show.
- **Reminders** (`reminders.js`): pick a day and the shop comes back to the to-do list then.
- **The find bar** also finds an order by its number (`findOrders.js`: which shop and its state, never the shopper), and a
  question typed there goes to Ask.
- **What shops get** (`ui/offerUi.js`): the starters as pictures with one switch each; a click opens the colours, the New
  tag, the shops on it, the weekly test and what changed. Every switch asks yes or no and saves at once. A starter that
  still waits for a yes stays waiting when another one is saved (`waiting: true` in `startersToSave`). Features, Apps, Emails and
  Search are rows; emails show one kind at a time, and the search looks through all of them. Colophon's own apps are one
  list, each folding out to the shops that connected it (`loadOwnApps`).
- **Rows** (`ui/rows.js`): every list on these pages is the same row (picture or mark, name, one line, a dot with words,
  a figure, one button, and what folds out). Use it before drawing a new table.

**Redesign five (Julian picked it 24 December 2026, "Restyle the whole control room").** The pages redesign four left plain
(Might leave, Setting up, Waitlist, Test shops, Costs, Bills, Tax, Closed, a shop's Money, Setup, Apps and People tabs, Emergency,
Automatic jobs, Repairs, History, Emails) now read like Today: one tinted tile says how it stands, then white cards.

- **Tiles** (`ui/tiles.js`): `figureTile` is the tinted tile (a title, one figure, one line, and a chart of its own numbers or a
  flat drawing, never both). `bar`, `barLines`, `ring`, `split` and `squares` are the charts; `face`, `mark` and `chips` go in rows.
  Every row has a picture, a face or an icon. Colours come from the `--cl-` tokens in `shared/admin-look/colophon.css`.
- **Might leave** (`ui/leavingUi.js`): shops gone quiet, cards that fail, trials with no card and cancelled plans, once each.
- **Getting started** (`ui/joiningUi.js`): `signupFunnel.js` also says who stopped at each step, so there is someone to write to.
- **A shop's tabs** (`ui/shopRecordUi.js`): a new line in `region.js` needs its plain words in `SETTING_WARNINGS`; a test asks.

It wears the Colophon bento look (`look/colophon.css`, `room.css`), laid out by the control room redesign (11 November
2026): nothing was removed, and every older address still opens its page.

- **Shops** (tabs Shops, Sign-ups, Setting up): a search pill, quick filters (All, Needs a look, Free trial, Paying,
  Payment failing, At risk) and every older filter under **Filters**. A shop opens on its own page (redesign four, above).
  Setting up has **From sign-up to first order** (`signupFunnel.js`, `GET /api/control/signup-funnel`): of the shops
  made in the last 90 days, how many reached Home, added a first product or service, set up getting paid, opened and got
  a first order, read from each shop's `firstWeek/start` and `settings/website` (test shops and stockroom-only plans left out).
- The **find bar** (Ctrl K or ⌘K, `palette.js`) finds shops, pages and actions. Every older address still opens its
  page (`#support`, `#tickets`, `#test-shop`, `#payments`…). A phone gets Today, Shops, Inbox, Money and More at the bottom.

The colour tokens and styles in `look/` are copies of `shared/admin-look/`, written by `node shared/admin-look/sync.mjs`:
change the source there, never the copies. Day or night is kept in the browser.

- **Every shop** with its plan, release version, status, billing, last release check and health. Shops with a problem
  come first.
- **Health** (`shopHealth`):
  - **Problem**: the last release check failed, a live shop has no saved profile, or something is in the repair queue.
  - **Look**: not live yet, the plan is paused or ended, or the test shop was never checked.
  - **OK**: none of these.
- **Your test shop** (plan 9.10): a card under Shops › Test shops with the platform's own test shop, its last release check, links to
  its storefront and admin, and **Reset the sample books** (the five sample books and the shipping zone go back to 5
  copies each; logged; only the test shop). Until the test shop exists, the card says to use the demo.
- **View this shop**: a 30-minute support sign-in to the shop's admin that only looks (plan 9.8). It asks why first.
  The shop's rules and server refuse anything it tries to change, and the admin shows "viewing only".
- **Make changes**: the same visit with staff access. It asks why, then asks a second time.
  - Who, why and until when go in the registry and in the shop's own audit log before the sign-in is made.
  - If the log can't be written, there is no sign-in.
- **Switches**: retired on 14 November 2026. The five were one brand's old features from its move here (old stockroom
  sign-in, forwarding an old web address, the Gmail receipt finder, reading orders from Gmail, orders from an old shop
  system), off in every shop. The page, the routes, `switch.js` and the features behind them were removed; an older
  saved profile that still names `switches` is accepted and written without them (`profile/profile.js`).

- **Close this shop** (plan 8.4, `closure.js`): for abuse. It asks why, logs it, then turns on the shop's own pause
  (`settings/website` `maintenance`: the pause page with the press's own words, and checkout closed on the shop's
  server) and records `closure` on the registry row, where the platform payment service refuses the shop. A self-check
  turns the pause back on if the press turns it off. **Open this shop again** puts the pause back as it was.
- **Card payments** (plan 8.5, `emergencyPayments.js`): the emergency payments switch, per shop and for every live
  shop at once, below the list. Only for when the platform's Stripe account is paused. See below.

New trials can't take real money before Stripe has checked the press: the payment service refuses a live payment
until the account's `charges_enabled` is true (`services/payments/service.js` `liveChargesAllowed`).

**Easier pages (28 December 2026).** Every page was looked at on a computer and a phone; the last block of `room.css` holds
what came of it. On a phone: a page's button stands beside its title; the menu (More) opens each place's pages
(`.cr-nav-pages`, made in `app.js` from `GROUPS`; its links carry `data-opens`, never `data-page`, which marks a page); a
row whose line is long gets the whole width and its button goes under it (`rows.js` `LONG`). What waits for a yes comes
first (new starters), what no shop uses folds away (`usedFirst`), and Save on Prices shows only once something changed.

## One shop's record and its fee (plan 9.3, 9.6)

- **Search and filters** over the shop list: press name, shop id or owner email; health, plan and billing state.
- **Open record** (`POST /api/control/shop { shopId }`): owner, plan and billing, setup steps, connections (payments,
  web address, Google, email sending), the per-order fee, the last checks and the shop's control-room history. No
  customer details.
- **Fee on each order** (`POST /api/control/fee { shopId, basisPoints, refunded, reason }`): any change is written to
  the row as `platformFee.next { basisPoints, refunded, from }` 30 days ahead and the press is emailed
  (`platform-fee-changing`) once; `services/payments/fees.js` `feeForShop` uses it from `from` on. Setting today's fee
  again cancels a change that hasn't started. Pass `feeDefaults` (`readFeeSettings(env)`) to show the platform's fee.

## The server (`controlRoom.js`, `routes.js`)

`createControlRoom({ registry, auditLog, profileFiles, publish, shopAccess, repairs, admins })`, added to the
platform's one web door with `routes: controlRoutes(room)`:

| Route | What |
| --- | --- |
| `GET /api/control/shops` | every shop and its health |
| `GET /api/control/test-shop` | `{ testShop }`: the test shop's card, or null |
| `POST /api/control/test-shop/reset` | `{ shopId }` -> `{ shopId, reset }` |
| `POST /api/control/test-shop/open` | `{ shopId }` -> `{ shopId, url }`: a test shop's admin, signed in as its owner (logged first; test shops only) |
| `POST /api/control/google-run-again` | `{ shopId, step }` -> `{ outcome }`: one Google step again (needs `googleSteps`) |
| `POST /api/control/act-as` | `{ shopId, reason, mode? }` (`"view"`, the default, or `"edit"`) -> `{ url, expiresAt, mode }`; `"edit"` asks the press first and opens only with an approved `requestId` (19.6, below) |

## The support sign-in (`supportAccess.js`)

`supportAccess({ identity, registry, serviceAccount })` is the real `shopAccess`. It makes a custom sign-in token in the
shop's project for the support account `colophon-support`, carrying `support: { by, reason, until }` (an hour at
most). Then it opens `<site>/admin/#support=<token>`. The platform's service account signs the token through IAM
(`clients/identity.js`); there is no key file.

The shop copy does the rest (`apps/shop/functions/CLAUDE.md` › Platform support visits):

- it treats the visit as **staff**, never owner, until `until`;
- its rules check the same time;
- the admin takes the token out of the address and shows a banner with who, why and until when;
- it signs out at the end.

## The press says yes before "Make changes" (`accessRequests.js`, plan 19.6)

**View this shop** (act as, `mode: "view"`) is unchanged: logged, then a 30-minute look-only sign-in, no yes needed.
Making changes now waits for the press:

1. **Ask the press** in the shop's drawer (`POST /api/control/act-as { shopId, reason, mode: "edit" }`, no
   `requestId`) makes a support-access request `{ id, shopId, by, reason, askedAt, expiresAt (24 hours), status }`,
   logs `access-asked` like every action (registry, the shop's audit log, the activity log), and emails the shop's
   owner (`support-access-request`: who, why, and **Approve or decline** on their account page). No sign-in is made.
2. The owner approves or declines on their account page (`accounts/accessRequestRoutes.js`); the answer goes in the
   registry and the shop's audit log.
3. Once approved, the drawer shows **Open their admin**: `act-as { shopId, mode: "edit", requestId }` uses the request
   (an atomic `update`, so two clicks make one sign-in), logs the visit and makes the 30-minute staff sign-in. A
   request that is waiting or declined is refused (403); one that ran out or was used is refused (409), in plain
   words. A sign-in that can't be made gives the yes back.

Status: `waiting`, `approved`, `declined`, `expired` (a waiting or approved request past its 24 hours) or `used`.
`POST /api/control/access-requests { shopId }` lists a shop's requests for the drawer. Without `accessRequests`
passed to `createControlRoom`, "edit" is refused (503) rather than opened without a yes.

**Emergencies don't wait for a yes.** Closing a shop for abuse (`closeShop`) and moving its card payments
(`movePayments`) still act at once, with a log entry, as before.

## Support requests

The page's **Support requests** lists the requests presses send from their account page (`services/support/`):
waiting, answered or closed. **Send the answer** emails it to the press and keeps it on the request; **Close** files
it. The calls are `POST /api/control/support`, `/api/control/support/answer` and `/api/control/support/close`
(`services/support/routes.js`).

## Self-checks after every change (`selfChecks.js`, plan 2.11)

After the platform changes a shop, these look at the shop as the platform left it. They run:

- when the shop maker finishes;
- from **Check now** on the page;
- on the daily sweep (`self-check.js`).

| Check | Passes when | On failure |
| --- | --- | --- |
| profile | a live shop has a saved profile with no problems | repair queue |
| profile-file | the `/shop-profile.js` the platform keeps matches the saved profile | rewritten from the saved profile, and the pages are deployed again at their release |
| release | the rules, the server code and every app's pages are on the release the registry records | repair queue |
| service-key | a shop with a shop app has its service key, and it matches the registry's hash | repair queue |
| plan | a shop whose plan has ended is not still marked live | repair queue (a person decides) |

- **Fixes:** a fix is tried once and the check runs again. A fix that fails goes to the queue with what went wrong.
- **One check failing doesn't stop the others.** A check that can't be made ("couldn't check: …") counts as failing.
- **Logging:** each run is a registry event (`self-check`).
- **What else watches the shops:** `services/health` watches every five minutes whether the pages, checkout, payment
  events and backups work. Its failing checks also show in the control room's health.

```bash
RELEASE_BUILD_ROOT=/var/lmb/builds node control-room/self-check.js [<shop id>]   # one shop, or every live shop
```

## The repair queue (`repairs.js`)

Each item is one problem for one shop that needs a person. The shop maker reports steps that keep failing or stop
for a person; the self-checks report the rest.

- **No duplicates.** The same problem again counts on the open item and doesn't add a new one. A problem that comes
  back after it was fixed reopens the same item, so its history stays in one place.
- **Closing:**
  - a check that passes again closes its own items ("fixed itself"), and the shop maker closes its own when the
    shop is ready;
  - a person can **Mark fixed** with a note.
- **Logging:** each item opened or closed is in the registry and the shop's audit log.
- **Storage:** items live in `repairs/<id>` in the platform project (`clients/stores.js` `firestoreRepairs`).

| Route | What |
| --- | --- |
| `POST /api/control/repairs` | `{ status: "open" \| "fixed" }` |
| `POST /api/control/repairs/fixed` | `{ id, note }` |
| `POST /api/control/check` | `{ shopId }`: run the self-checks now |

## Account recovery

**Account recovery** lists requests from people who lost the email address their account uses
(`accounts/recovery.js`): to check, approved and waiting, moved, denied or stopped. Each shows what the person wrote,
whether the old address has an account and which shops it owns. **Approve** needs a note on how you checked; **Deny**
needs the reason the person is sent. After its 72-hour wait, **Move the account** moves every shop, bill and team place to
the new address (`accounts/moveAccount.js`; `accounts/README.md`, "Recovery: applying"). The calls are
`POST /api/control/recovery`, `/approve`, `/deny` and `/apply` (`accounts/recoveryRoutes.js`).

## Emergency payments (`emergencyPayments.js`, plan 8.5)

`POST /api/control/payments` `{ shopId | all: true, to: "own" | "platform", reason }`. Off unless used.

- **own**: the shop takes cards with the press's own Stripe keys (`SHOP_PAYMENT_MODE="own"`, the shop's own-key
  path; the admin then shows the key fields under Settings › Payments).
- **platform**: back to how it was before, from what the move saved (`paymentsEmergency.before`).

Each move logs, saves `paymentsEmergency` on the registry row (which the payment service
routes by), rewrites the shop's server settings file and deploys its server code again at its release, writes the
profile's `payments` and deploys its pages again, then emails the press (`payments-moved`) with what to do. Running it
again finishes a move that stopped half-way and sends no second email. Every live shop at once skips a stockroom alone
and a shop not on the platform's Stripe, and one shop's trouble doesn't stop the others.

## Breach register (`breaches.js`, plan 8.6)

Every privacy breach, whether or not it had to be reported: the day found, what happened, the shops and people
affected, reported to the Privacy Commissioner yes/no, people told yes/no. Kept at least five years, as Quebec asks (`keepUntil`); there
is no way to delete an entry from here or its store (`breaches/<id>`). Marks and notes only add to its history. Each
affected shop's history and audit log name the entry, not its details. Calls: `POST /api/control/breaches`,
`/breaches/record`, `/breaches/update`.

The privacy contact shown with it is `PLATFORM_PRIVACY_CONTACT` (`people.js`), privacy@ the platform domain until
Julian names one.

## The backup person (`backupPerson.js`, `runbook.js`, plan 8.7)

One named person, `PLATFORM_BACKUP_PERSON` (nobody by default), who can act when Julian can't be reached. They sign in
to this page and see only the run book:

- **pause releases** (`platformState/releasePause`; the release runner doesn't start, or stops before its next shop),
  and resume them;
- **roll back a shop** to an earlier release (`services/release-runner` `rollBackShop`, refused while a release runs);
- **post a note** on the public status page, or take it down.

The access is sealed: it opens for 12 hours only after the email to Julian's address
(`PLATFORM_ADMIN_EMAIL`) has gone; with no address set it stays shut. Every use is written to `emergencyLog/<id>` and
emailed (`backup-access-used`). Platform admins see the same run book under their list and use it without a seal
(logged, not emailed). Routes: `GET /api/control/emergency`, `POST /api/control/emergency/open`, `/pause-releases`,
`/resume-releases`, `/roll-back`, `/status-note` (`emergencyRoutes`, added to the web door beside `controlRoutes`).

## Platform settings, the waitlist and the activity log (`platformControls.js`, `activity.js`, plan 9.4, 9.5, 9.9)

`createPlatformControls({ admins, settingsStore, env, activity, waitlist, invites, signups })`, added to the web door
with `routes: platformRoutes(controls)`. Platform admins only.

- **Platform settings**: sign-up open or waitlist only, new shops a day, the three plan prices, trial days
  and pay as you sell (a switch, off by default, and its share of each website sale). Saved as
  `platformState/settings` `{ values: { path: value }, updatedAt, updatedBy }`; `services/settings.js` `liveSettings`
  puts them on top of the environment, so sign-up and billing read them with no release. Only real changes are kept: a
  value equal to the environment's is dropped. A new price is a new Stripe price (billing's lookup keys), so presses
  already paying keep theirs.
- **Sign-ups and the waitlist**: the waitlist newest first, **Invite** (emails `waitlist-invite` once and writes
  `invites/<id>`, which sign-up's daily cap checks with `waitlist/invites.js` `isInvited`), and shops being made with
  **Try again**, which also restarts a stop that needed a person.
- **Activity log**: every control-room action, the shop ones too (`controlRoom.js` `log` writes there when given
  `activity`), as `controlActivity/<id>`, kept a year, read only.

| Route | What |
| --- | --- |
| `GET /api/control/settings` | the editable settings, their values and the environment's |
| `POST /api/control/settings` | `{ values: { path: value }, reset?: [path], reason }` |
| `GET /api/control/waitlist` | the waitlist and the shops being made |
| `POST /api/control/invite` | `{ email }` |
| `POST /api/control/retry` | `{ shopId, reason }`: make a stopped shop again |
| `POST /api/control/activity` | `{ shopId?, limit? }` |

## Income, leaving and failed payments (`incomeHistory.js`, `leaving.js`, `paymentTrouble.js`, `business.js`, `nightly.js`, plan 19.7-19.9)

The business side of the Today page, below the test shop. Admins only (`adminOf`); nothing here changes anything, so
nothing asks for a reason. The routes come from `businessRoutes(createBusinessRoom({ registry, incomeHistory, admins }))`,
joined to the web door next to `controlRoutes` (walkthrough/world.js).

- **Income over time** (19.7). Once a night `snapshotIncome({ registry, settings, store, now })` writes
  `incomeHistory/<YYYY-MM-DD>` (Toronto's day): monthly income in cents, paying, on trial, paused and closed, counted with
  Today's own `monthlyCents` and `planCounts` (`today.js`), the test shop never; and the movements since the last record
  before today: new paying (`trialToPaid` among them), bigger and smaller plans, shops lost, trials ended. Run twice the
  same day, it writes the same key with the same numbers. `history({ store, months: 12, now })` answers the 13 month-end
  values (12 months plus this one so far, `null` for a month with no record), money kept (new paying plus bigger plans)
  and lost (smaller plans plus shops lost) this month in cents, and trials that became paying over the last 90 days.
  The page draws the line as inline SVG in the theme's colours (months along the bottom, income on the left, the last
  point marked and labelled, a hidden table for screen readers), with the three figures above it. Before the first
  night: "The line starts the first night the platform runs."
- **Failed plan payments** (19.9). Shops whose plan payment is failing, unpaid, waiting for a first payment or paused for
  a card, with days since it began (`billing.troubleSince`, or the closing sweep's `pausedAt`) and, for a paused shop, the
  days left before it closes (`PAUSED_DAYS` from `services/billing/closing.js`; download for `DOWNLOAD_DAYS` after). Most
  urgent first: shops closing soonest, then payments still being tried (no closing date yet), longest first. A table;
  a row opens the shop's record.
- **Why presses leave** (19.8). The answers presses gave when they cancelled (`billing.leaving`), by month and reason,
  newest first; counts this month and over the last six months (answers from presses who then kept their plan counted
  apart); the latest words. **Still time to talk**: shops whose plan is set to end, or paused for a missing card, soonest
  first, with their reason and the date it ends.
- **The nightly run**: `runBusinessNightly({ registry, settings, incomeHistory, billing, now, print })` writes the income
  record and runs billing's card-expiry warnings (`services/billing/cardExpiry.js`); each part runs even if the other
  fails. For real: `node control-room/nightly.js` once a night (platform registry, `firestoreIncomeHistory`, live
  settings; the card warnings join once billing is hosted).

| Route | What |
| --- | --- |
| `GET /api/control/income` | `{ months: [{ month, incomeCents, paying, … }], kept, lost, trials, started, currency }` |
| `GET /api/control/leaving` | `{ reasons, months, thisMonth, lastSixMonths, latest, saveList }` |
| `GET /api/control/payment-trouble` | `{ shops: [{ shopId, state, daysSince, daysLeft, closesAt, … }] }` |

## Not yet

- **Schedules:** the daily self-check sweep, the shop maker's sweep and the nightly business run
  (`node control-room/nightly.js`) (Cloud Scheduler in the platform project).
- **More callers:** the release runner and billing changes don't run the self-checks yet; the daily sweep covers them.
- **Hosting** the page and the `/api` function, with the clients the newer actions take: `shopData`, `envFiles`,
  `deploy`, `build`, `email` and `squareAccount` for closing a shop and the payments switch, `breaches`
  (`firestoreBreaches`), and `emergencyRoutes(createBackupAccess(...))` with `firestorePlatformState`.
- **Julian's choices** (each is a setting): `PLATFORM_ADMIN_EMAIL`, `PLATFORM_BACKUP_PERSON` and
  `PLATFORM_PRIVACY_CONTACT`.
- **Permissions:** the platform's service account needs permission to manage each shop's users. It already has it as
  owner of the projects it makes.

## One timeline per shop (`timeline.js`, plan 19.10)

`shopTimeline({ shopId, registry, auditLog?, activity, supportStore?, releases?, emailLog?, limit, before?, kinds? })`
merges, newest first, everything the platform already records about one shop: the registry's events (`readEvents`:
billing, payments, fee, switches, closures, act-as, health, backups, repairs, email…), its release checks and the
release runs that name it (`listReleases`), the control room's activity log for it, its support requests
(`listByShop`) and the platform's own emails about it (the email service's sent log, entries marked `platform`; a
shop's emails to its shoppers are never read). Each entry is `{ at, kind, words, by? }`, `kind` one of billing,
release, health, support, switch, visit, email, other. A control-room action is in the registry and the activity log
at once; it shows once. `kinds` filters; `next` is the `before` of the page after (stable when entries share a time).
The shop's drawer has a **Timeline** section with a chip per kind and **Show older**.

`createTimeline({ admins, registry, activity, supportStore, emailLog })`, on the door with `timelineRoutes(timeline)`:

| Route | What |
| --- | --- |
| `POST /api/control/timeline` | `{ shopId, kinds?, before? }` -> `{ entries, next }` (admins only) |

## The Jobs page (`jobs.js`, plan 19.11)

The jobs and their run log are `services/jobs` (its README lists every scheduled job). The **Jobs** page in the side
menu shows each job, how often it runs, its last run, how long it took and its result (worked, failed, late or not
run yet), with **Run now**. Looking at the page also sends a late alert not sent yet. `createJobsPage({ admins,
runner, jobs, activity })` takes `jobs`, a map of the jobs this server can run itself; **Run now** logs the reason in
the activity log first, then runs it through `runJob`, so it lands in the run log like a scheduled run. A job not in
the map answers 409 "This job can only run on the server."

| Route | What |
| --- | --- |
| `GET /api/control/jobs` | every job with its last run, last success, time taken, `late`, `never`, `canRun` |
| `POST /api/control/jobs/run` | `{ name, reason }`: run one job now (logged) |

## Payments and email delivery (`delivery.js`, plan 19.12)

The shop's record (`POST /api/control/shop`) gains `delivery: { payments: { received, failed }, email: { sent,
bounced, complained } }` over the last 7 days, when `createControlRoom` is given `delivery:
deliveryReader({ deliveryStats, sentLog, reputation })`. Payment events are counted by the payment service
(`deliveryStats`, below); emails sent come from the email service's sent log; bounces and spam reports from the
newsletter guard's own events (`services/email/reputation.js`), so nothing is counted twice. Those reports only come
back for newsletter emails, so the bounce rate shown is never higher than the real one. `shopHealth` takes the counts
as an optional `delivery` and adds a "look" reason when more than 5% of at least 20 emails bounced, or more than 3
payment events failed. Old callers, without it, get what they always got. The drawer shows the counts under the facts.

`deliveryStats` (`clients/stores.js` `firestoreDeliveryStats`, `visibilityFakes.js` `fakeDeliveryStats`):
`add(shopId, kind, at)` raises one counter a day per shop and kind (`deliveryStats/<shopId>_<kind>_<day>`), and
`count(shopId, kind, sinceIso)` adds them up. The payment service takes it as an optional `deliveryStats`.

## Notes and tags on a shop (`notes.js`, plan 19.13)

Private notes (up to 1000 characters) and up to 10 tags (lowercase words or short phrases, 30 characters at most) on a
shop, for the platform only. **Notes are private to the platform: they are never written to the shop's own audit log
or the registry's events**, which a press can come to see. Every add, delete and tag change is written to the control
room's activity log instead (`note-added`, `note-deleted`, `tags-set`), without the note's words; deleting a note and
changing tags ask for a reason. Stored as `shopNotes/<shopId>` (`clients/stores.js` `firestoreShopNotes`,
`visibilityFakes.js` `fakeShopNotes`). The Shops list shows each shop's tags as small pills and its search also matches
tags (`shopSearch.js`, shared by the page and its test); the drawer has a **Notes** section.

`createShopNotes({ admins, store, registry, activity })`, on the door with `notesRoutes(notes)`:

| Route | What |
| --- | --- |
| `POST /api/control/notes` | `{ shopId }`: its notes and tags; `{}`: every shop's tags (`tagsByShop`) |
| `POST /api/control/notes/add` | `{ shopId, words }` |
| `POST /api/control/notes/delete` | `{ shopId, id, reason }` |
| `POST /api/control/tags` | `{ shopId, tags, reason }` |

## Messages to presses (`messages.js`, plan 19.14)

A note from the control room at the top of every shop admin it reaches, from a start to an end date. The status page's
note (the run book) stays for outages.

- **Who:** every shop, the shops on one plan (`shop`, `stockroom`, `both`), or one shop. Only live shops; a shop being
  made or deleted gets nothing.
- **What:** plain words, at most 400 characters, no page markup; `info` or `important`; an end date is required and at
  most 60 days away; a start date is optional (now). A reason goes in the activity log (and a one-shop message in that
  shop's history and audit log).
- **Important** also emails each targeted owner once (`press-message`, key `press-message/<id>/<shopId>`, and the
  message row keeps `emailed`), the stockroom-only presses too. Without an email service an important message is refused.
- **How it reaches the shop:** the admin-only `platform/messages` document in the shop's own database, like billing's
  `platform/plan`: `{ messages: [{ id, words, level, startsAt, endsAt }], updatedAt }`, every message for the shop that
  hasn't ended, upcoming ones too. The shop admin shows each between its dates as a banner over every page, with Close
  (kept in that browser), under the plan's banner (`apps/shop/src/app/admin/platformMessages.ts`, `PlatformMessagesBar.tsx`).
  The shop's rules let only its admins read it and no browser write it; the storefront never reads it. Not the shop
  profile: `/shop-profile.js` is public and changing it means putting the shop's pages live again.
- **End now** takes it off every shop at once. **`sweep()`** (nightly, beside the self-checks) rewrites every live shop's
  document, so ended ones drop off and shops made since get theirs, and emails an important message still showing to an
  owner who hasn't had it. Everything is safe to run twice; adding the same message again changes nothing.
- Store: `pressMessages/<id>` in the platform project (`messagesFakes.js` `fakePressMessages`). The banner on the
  stockroom's own pages is not built: a stockroom-only press gets the important ones by email.

`createPressMessages({ store, registry, auditLog, shopData, email, activity, admins })`, added to the web door with
`messageRoutes(messages)`:

| Route | What |
| --- | --- |
| `GET /api/control/messages` | every message, newest first, with its state (showing, upcoming, ended) and how many shops it reaches |
| `POST /api/control/messages/add` | `{ words, level, audience: { all: true } \| { plan } \| { shopId }, startsAt?, endsAt, reason }` |
| `POST /api/control/messages/end` | `{ id, reason }` |

## Costs (`costs.js`, plan 19.15)

The **Costs** page: this month's Google bill per shop next to what the shop pays, the shops costing more than they pay
first, then the projects that aren't a shop. `GET /api/control/costs` (`createCostsDesk({ registry, reader, settings,
fees, admins })`, `costRoutes(desk)`); the sums and Julian's step to switch Google's billing export on are in
`services/costs/README.md`. Until then the page says "Costs appear once Google's billing export is switched on."

## A press's data (plan 19.16)

**Email the press its data** in a shop's drawer: every collection of the shop and the stockroom's records as
spreadsheet files, emailed to the owner as a link that works 7 days. It asks why; logged in the registry, the shop's
audit log and the activity log before anything is built. `POST /api/control/export { shopId, reason }`
(`services/export/README.md`).

## Took their data (`tookData.js`)

In a shop's drawer, **Took their data**: whether the press has taken a copy of everything, and how. Read only.
`POST /api/control/took-data { shopId }` lists the press's own browser downloads (the shop's `audit-log` lines of type
`export`: "Downloaded the whole shop: …" from **Download your shop**, and "Backed up to a folder on the computer: …" from **Back up to a folder**) and the emailed copies
(`dataExports` rows: asked by the press, the platform or the closing sweep; status; who it went to; when the link ends).
The link itself is never shown. A shop that isn't live shows only the emailed copies.

## Setting up (`setupPresses.js`)

Presses that signed up at the front door and are still in setup mode, or have pressed Open my shop (code plan 18.2 to
18.8). Before this page a press was invisible until its shop was being made. Read only: it reads the setup records
(`presses/<pressId>`, `firestoreFrontDoorStores(...).presses.list()`) and the registry, and shows what the press typed
(name, what it sells, country, plan, website and admin looks, "Selling somewhere already?", email language, the kept
product file's name and rows) with its dates. Never the owner's sign-in id or the kept file's path.

- **Counts:** in setup (signed up this week), ready to open (name and country filled in), opening (now live), bringing a
  shop over (with a product file kept), removed soon.
- **Flags, first in the list:** *Stuck opening*, Open my shop pressed over `STUCK_OPENING_HOURS` (24) ago and the shop
  isn't live (the side menu's badge counts these); *Removed <date>*, idle `GOING_SOON_DAYS` (45) of the 60 after which a
  setup record is removed.
- **Looks presses picked:** how many records chose each website look and each admin look.
- A row whose shop exists opens that shop's record.

| Route | What |
| --- | --- |
| `GET /api/control/presses` | `{ counts, looks: { website, admin }, presses }` (admins only; 503 without the store) |

## Sign-in safety and what was brought over (`signInSafety.js`, `broughtOver.js`)

A live shop's drawer has two read-only sections. **Sign-in safety** lists the owner and every member with two-step on or
off and backup codes left. The hosted reader checks the registry tenant against the shared shop record before looking up team identities. It returns counts from `twoStepBackup/<uid>` without returning hashes or user IDs. A failed read shows Unknown. Refresh the section to retry. This reader cannot reset two-step sign-in or start a support visit. **Brought over from the old shop**
adds up the shop's own audit-log lines from its import steps (past orders, customers, gift cards, old shop links) with
one range query on `message`, and shows the photo copy's progress from `systemStatus/photoImport`. Photos still on
the old shop are flagged, because they are lost if the press closes the old shop before the hourly copy finishes.

## No reasons asked (14 November 2026)

Julian asked for the "Why? This goes in the shop's log (at least 10 characters)" prompts to go. Nothing in the control
room asks for a reason any more and no endpoint requires one: `noteOf` in `controlRoom.js` keeps a note if one is sent
and accepts none. Every log entry still records who did what and when. Switches flip at once; careful actions (close a
shop, move card payments, a switch for every shop, pause updates, delete a note, end a message, email a press its data)
ask a styled yes or no (`askBox`/`askYes` in `app.js`), never a browser prompt. The two places that send words to a
person keep a text box: sending an app back to (or off the store for) its maker, and the account-move card (how the
person was checked, and the reason a move is denied), which guards against someone taking over a shop.
`noReasonPrompts.test.js` fails the build if a browser prompt, a "Why?" field or a minimum length comes back.

## Bookings (beta) page (`bookingsBeta.js`, 17 November 2026)

Shops › **Bookings (beta)** shows the beta across every live shop: tiles for shops with it on (N of M), bookings this
month (count, money kept, no-shows) and what needs a look (switch on but the Book a time page still closed, or a shop
whose bookings couldn't be read, each linking to the shop's record), then one row per shop (Switch, On the website,
Bookings, No-shows, Google Calendar). `GET /api/control/bookings/overview` (`overview`) reads each shop's
`bookingSettings/main` and this month's bookings; money kept follows the shop's `moneyKept` rule (`keptMinor`, checked
against the shop's copy in the test). **Turn on for all test shops** (`POST /api/control/bookings/test-shops`,
`setTestShops`) asks a plain yes or no, then turns the switch on for each live test shop through the same `set` as a
shop's record, so every change is logged the same way. Real shops are only ever switched one at a time from their record.

## Features (`features.js`, `featureFlags.js`, `featureUse.js`, `lookedAfter.js`, 24 December 2026)

What shops get › Features: one switch for every feature a shop can have, in six groups, and Colophon's own (sign-up, pay as
you sell, refer a shop). Each is for every shop, the first few to join, test shops or nobody; "Switches for" picks one shop.
`features.js` is the list, and says how each choice reaches a shop (its own desk, asked live, told by id, or a platform
setting). Off means nobody new: `lookedAfter.js` finds what a shop still has to see through (tickets, members, bookings) and
keeps that open. Turning off something in use asks first and names the shops (`featureUse.js`); a shop that couldn't be told
is listed with Try again. The shop's side: `apps/shop/docs/agent-notes/admin/2026-12-24-feature-switches.md`.

## Websites (`starterSites.js`, `starterReleases.js`, `starterScores.js`, `searchWatch.js`, 8 December 2026)

One menu group, two tabs (Starter websites and Search plan, https://claude.ai/artifact/TBgRwULgBXdgzakBcXGQCe).

- **Starter websites** (`#starters`): the starters shops pick from, in order, with their colour versions, New tags,
  live shops wearing each (`shopLooks.js` `acrossPresses().wearers`) and the release notes. The notes are a copy of the
  shop's `studio/starterVersions.ts` in `starterReleases.json` (the server image has no `apps/`): run
  `node control-room/starterReleases.js` after a starter's version note changes; a test fails until you do.
- **What shops chose** (under the pictures, `ui/offerUi.js` `renderChoices`): live shops on a starter, on a website from
  Mix your own, or on something else, and the feel, colours and opening most mixes share (`shopLooks.js` `mixTally`, from
  `design.themeBase.mix`). `MIX_WORDS` copies the shop's names; a test keeps them in step.
- **Starter scores** (`starterScores.js`, weekly job `starter-scores`): Google PageSpeed Insights tests each starter's
  sample shop on the platform site (`/demo/`), home and shop page, phone and computer. Under 60 speed or 90 accessibility
  on average (Shopify's theme store bar) is a warning, never hidden from shops. `PAGESPEED_API_KEY` is optional.
- **Speed on phones** (`#phone-speed`, `phoneSpeed.js`, nightly job `phone-speed`): Google PageSpeed Insights times each
  shop's home page on an ordinary phone (the largest picture or words showing), once a week and a slow one (over 4
  seconds) every night. Photos over 600 KB are named, with their product found by the photo's file name. "Tell Kit how to
  fix it" writes the note; it is sent only when you press Send. `ui/morningUi.js` draws it.
- **This morning** (Shops, `#morning`, `morning.js`, job `morning-look` at 6:00): one line a shop: last sale, last email,
  last backup, speed. The worst two troubles get a tile: stuck emails, no fresh backup, gone quiet (five days and four
  times its usual gap), slow. "Send them again" makes the shop's own queued emails due; the shop's 15-minute sweep sends
  them and still drops any its order has moved past.
- **On your phone** (Behind the scenes, `#phone-alerts`, `phoneAlerts.js`, `services/ownerAlerts/`): web push with the
  platform's own keys, no outside service. Run at the end of every health check. Quiet hours hold all but a checkout or
  website that stops; three or more shops in the same trouble buzz once. An iPhone needs the page on its Home Screen.
- **Search** (`#search`, `searchWatch.js`, nightly job `search-watch`): reads what Google reads on every live shop's
  website (robots, sitemap, home head, three product pages from the sitemap) plus Colophon's own site, read only. Errors
  (Google can't see the website) come first under Needs you, put `searchHidden` on the shop's row and a line on Today.
  Shops with no figures from Google (never connected, sign-in ended, no answer) are named in their own list.
  Clicks over 28 days come from Search Console with the shop's own Google grant, only where Connect Google set it up.
  Real-visitor speed comes from the Chrome UX Report and needs a Google key (`CRUX_API_KEY`, or `PAGESPEED_API_KEY`
  with the Chrome UX Report API switched on for it); most new shops have too few visitors for it. Ready for Google (product
  readiness, `shopFeatures.js`) moved here from Feature adoption.

## Emails (`emailsDesk.js`, `services/email/catalog.js`, `services/email/shopCatalog.js`, 8 December 2026)

One menu group under Operations, three tabs (Emails plan, https://claude.ai/artifact/2NzMDzwUR6WW9KLZRbfNK4). Email
health moved here from Messages; Messages keeps Messages to brands and the Launch checklist.

- **From Colophon** (`#emails`): every kind in `services/email/templates.js`, each with its section, when it goes, who
  gets it and sample words (`catalog.js`). `catalog.test.js` fails when a template has no catalog entry, or when a
  sample draws `undefined` in English or French. Counts come from the email service's sent log (`emailSent`, 30 days;
  tests and shops' own emails left out). The drawer draws the real email in a frame with no scripts, English or French,
  desktop or phone width. **Send a test to me** sends it to the signed-in admin only, subject marked `[Test]`, logged
  with `test: true` and never counted; it needs `GMAIL_SENDING=on`.
- **Pausing**: only `PAUSABLE_KINDS` (setup tip, first-sale tips, quiet-shop check-in, monthly check-up, weekly summary)
  can pause, after a plain yes. The record is `platformState/emailPauses`; the email service asks `paused(kind)` before
  each send (a test still goes). Money, sign-in, safety and terms emails always send.
- **From shops** (`#shop-emails`): the emails shops send to shoppers and their team (`shopCatalog.js`, 75 entries:
  the 18 editable templates, the alert switches and every logged kind in `apps/shop/functions`). Read the first time
  the tab opens: each live shop's `emailLog` (30 days), its `settings/notifications` (turned off, own words) and pending
  `emailOutbox`. Counts only, never an address or what a shop wrote. `DEFAULT_WORDS` is a copy of the shop's
  `DEFAULT_NOTIFICATIONS` (the server image has no `apps/`); the test fails when they drift. Every shop send names
  its `kind` (the shop's email module logs `queue || kind`); `catalog.test.js` fails on a logged name with no line and
  on a line whose email the shop no longer sends. Test sends stay unnamed so they're never counted.
- **Today**: when a Colophon email failed in the last day and none has gone out since, a red line and a banner say
  emails have stopped (`stopped` in `summarizePlatformEmails`).
- **Your own words** (28 December 2026; `services/email/ownWords.js`, `ui/ownWordsUi.js`): a line near the end of most
  emails, and a subject on the six in `SUBJECT_KINDS`, each in English and French. Kept in `platformState/emailWords`; the
  email service asks `ownWords(kind)` before each send and goes on with the usual words when it can't be read. Sign-in,
  safety, notices and handwritten emails never take any (`NEVER`). Everything else in an email still changes through code
  (templates.js / templatesFr.js), so a date, an amount or a button can't be lost.

## Shops past their date (`closedShops.js`)

The Shops page shows, above the list and only when there are any, each shared-system shop that has been closed for 90
days with both warnings sent, with what it holds and **Delete for good** (a plain yes or no). The deleting is
`services/billing/eraser.js`, asked for through the closing sweep (`deleteNow`). Test shops are never listed.

- `GET /api/control/closed-shops`, `POST /api/control/closed-shops/holds {shopId}`, `POST /api/control/closed-shops/delete {shopId}`

## Round four: running the whole platform (26 December 2026)

What still meant leaving the control room, one round at a time. Why: `docs/decisions/2026-12-26-run-the-platform.md`.

- **A shop's Money tab › Look after its bill** (`billCare.js`, `ui/billCareUi.js`): a longer trial, free months, money back
  on a paid bill (fold out the bill), keeping a cancelled plan. The money work is `services/billing/shopFavours.js`.
- **Today › Coming up** (`ahead.js`, `ui/aheadPage.js`, `run.css`): the next three months from what is already kept, plus
  your own dates. A new kind of thing with a day gets a line in `comingUp` and one in the page's `KINDS`.
- **Inbox › Reports** (`reports.js`, `ui/reportsPage.js`): what people say is wrong with a shop, from the public page
  `/report/` (`site/pages/report.js`, `waitlist/report.js`; the kinds are in `waitlist/reportKinds.js`). Ask the owner, then
  decide: both hear about it. Unlooked-at ones come to Today.
- **Money › Disputes** (`disputes.js`, `ui/disputesPage.js`): payments shoppers' banks took back, in every shop. One with
  three days or less left comes to Today, and each deadline is on Coming up.
- **Money › Books** (`books.js`, kinds in `bookWords.js`, `ui/booksPage.js`): Colophon's own year, read from Stripe and Marketing plus the costs typed here.
- **Do shops stay?** (`staying.js`, `ui/stayingPage.js`), under Marketing: how many of the shops that joined each month are
  still here, when the others left, and a letter to the ones on trial. Read from the registry each time, nothing is kept.
- **Help pages** (`helpPages.js`, `helpText.js`, `ui/helpPagesPage.js`), under Inbox: what owners looked for in Help and
  didn't find, what didn't help, and the page you write about it, which every shop's Help reads through the app store door
  (`docs/decisions/2026-12-28-help-pages-you-write.md`).
- **Ideas** (`ideas.js`, `ui/ideasPage.js`), **answer times** (`services/support/speed.js`) and **planned work** (`plannedWork.js`, words in `plannedWords.js`, `ui/plannedWorkUi.js`; shown by `status/page.js`).

## Autopilot (`autopilot.js`, `autopilotJobs.js`, `ui/autopilotPage.js`, 28 December 2026)

Behind the scenes › By itself › Autopilot: what the control room does by itself, why and how safely in
`docs/decisions/2026-12-28-autopilot.md`. `autopilotJobs.js` says what each job finds and does; `autopilot.js` decides when
one may act and keeps the record (`platformState/autopilot` what people chose, `platformState/autopilotRuns` what each last
found, `autopilotActions/<id>` each thing it did, kept a year). The scheduled job `autopilot` runs it every 15 minutes.

To add a job: one entry in `autopilotJobs.js` whose `find` only reads and whose `act` calls the desk of its own page.
`startsOn` is false, with `touches` saying why, for anything that bills, writes to people, closes, sends an update or
changes a shop. `outward` is true when doing it twice would be noticed. Give each thing a `key` with the day its trouble
began, and add its failures and its repeats to `autopilotJobs.test.js`. A new scheduled job goes in `SAFE_AGAIN`,
`CAREFUL_AGAIN` or the test's own list of neither.

## Go through your day (`day.js`, `ui/dayPage.js`, `day.css`, 28 December 2026)

Today › Go through them: the to-do list one thing at a time. `day.js` turns to-do items into cards and says what is
ticked; the page presses the same code as the Fix it panel, the Inbox and the Starter websites page, so a new kind of
to-do item needs nothing here unless it should be settled without leaving. Why: `docs/decisions/2026-12-28-go-through-your-day.md`.

## Behind the scenes on one board (`thirtyDays.js`, `neighbours.js`, `ui/runUi.js`, 28 December 2026)

Five tabs: Right now, By itself, Updates, Safety, Launch. Right now is eight tiles of thirty days (`runningView`), **Is it us,
or them?** and the next update in short; Updates has it in full. `neighbours.js` reads Stripe's, Google's and GitHub's own
public status pages and keeps only trouble with parts shops use: a new part Colophon stands on gets its name in the lists at
the top. Why: `docs/decisions/2026-12-28-behind-the-scenes-board.md`.

## Sales (`salesMonths.js`, `ui/salesPage.js`, 30 December 2026)

Money › Sales adds up what every shop sells, a month at a time. `row.sales.months` keeps each month's two totals for good; the
daily look adds a month up again from the 84 days `sales.js` keeps, for as long as all of it is among them, so it costs no
reads after a shop's first count. Before refunds: the terms name two totals a day, so counting refunds is the owner's to
decide (`docs/decisions/2026-12-30-shop-sales-by-month.md`).

## Taken down (`takeDowns.js`, `ui/takeDownsPage.js`, 30 December 2026)

Inbox › Reports › Taken down takes one product off a shop's website, tells its owner why and puts it back. The decision is in
`takeDowns/<shopId>_<hash>`; its line on the shop's own `platform/takenDown` is written before the product itself
changes, so a press that failed halfway is finished by pressing again, and the daily look puts a lost line right. The letter is a conversation
(`support.write`), so an appeal is the owner's answer. The daily look (`driftWatch.js`) only reads, and puts one that is on
sale again on Today. Owner only; helpers can look. Why: `docs/decisions/2026-12-30-take-down-one-product.md`.

## People (`peopleDesk.js`, `ui/peoplePage.js`, `signup/blockList.js`, 30 December 2026)

Shops › People: everybody Colophon knows by their address, put together as the page opens, and a page for each
(`#person/<address>`; typing a whole address in the find bar leads there). Notes are `personNotes/<hash of the address>`.
Blocked addresses and domains are `platformState/blockedPeople`, asked by `signup/frontDoor.js` and `signup/signup.js`.
Why: `docs/decisions/2026-12-30-one-page-for-each-person.md`.

## Your team (`helpers.js`, `ui/teamPage.js`, 30 December 2026)

Set up › Your team. `helpers.door(routes)` wraps every `/api/control/` route in both worlds. To let a helper use a new
route, add it to `LOOK`, `SUPPORT` or `MONEY` there; until then only an owner can. A route may go on `LOOK` only when it
writes nothing. Kept as `platformState/controlTeam`. Why: `docs/decisions/2026-12-30-helpers-by-one-door.md`.

## Privacy requests (`privacyDesk.js`, `everythingAbout.js`, `personCopy.js`, `forgetPerson.js`, `ui/privacyPage.js`, 30 December 2026)

Inbox › Privacy. Somebody asks for a copy of what Colophon holds about them, to have it put right, to be deleted, or to get no more news. Colophon's terms promise an answer within 30 days, so each request has its day: on Today in its last week, in Coming up always. One drawer takes it from start to answered.

- **The copy** is read by `everythingAbout.js`, one part at a time, and written by `personCopy.js` in English or French. A part that couldn't be read says so. Why somebody is blocked is never in it. The email that carries it is never kept in the list of sent emails (`NO_COPY`).
- **Deleting** is `forgetPerson.js`: `plan` says what goes, what stays and what is in the way; `run` does it, the sign-in last. Everything is found by the address, so somebody with a sign-up and no account is deleted too. It stops for the only owner of a shop, a shop still in their name, and anybody who helps run the control room or makes apps. Pressing again finishes one that stopped partway.
- **No more news** stops it for each of their shops and on the waiting list. The ready answer is written only once the step was really done.
- Two years after the answer the person's address and words are taken off the request (`privacy.forget` in the nightly look).

## Connections (`connections.js`, `ui/connectionsPage.js`, 30 December 2026)

Behind the scenes › Set up › Connections. Every outside company Colophon can be signed up with: what it gives, whether it's connected, how many shops use it, and what is left to do, in order. The server says only whether each key is there, never its value. A new company is a line in `COMPANIES` and its words in `WORDS` (a test keeps them level).

## A shop's name and the language we write in (`shopBasics.js`, 30 December 2026)

A shop's Setup tab. The name changes in Colophon's own copies: the lists, the sender's name on the shop's emails, and its plan. The name on its website is the owner's. Not while the shop is still being made, because the shop maker writes the same record.
