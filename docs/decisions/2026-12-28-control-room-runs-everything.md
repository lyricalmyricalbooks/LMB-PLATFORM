# The control room runs everything it can (28 December 2026)

Julian, 28 December: "Improve the control room, add more features, I want it to be fully capable of running the platform
from there", then "Make it a big build it needs to be very robust". The four rounds of 26 December covered the bills,
the inbox and the books. Going through what still sent him to GitHub, Google, Firebase or Stripe left the list below, most
important first. Each round is its own pull request.

## Round one: starting Colophon's own runs

- **Updates › Start it from here** (`control-room/platformRuns.js`, `services/release-runner/githubRuns.js`): how the last
  run of each went, and a button for each: put the platform live again, send the newest work to the test shops, take the
  test shops back to an earlier version, and repair them. An update to real shops keeps its own board and its own rules.
- **Honest times.** The page said "within 15 minutes". GitHub really ran that job about four times a day between
  20 and 28 December, so an update could wait most of a night. Now it says "the next time GitHub looks".
- **At once, with one key.** `github-start-key` is a GitHub token that may start and read this repository's runs and nothing
  else. It is optional and made by Julian. The server only starts workflows from its own list, always on main, and a
  version only when it already ran well on the test shops, so a stolen control room session can't choose what runs.
- **One press starts one run.** A request is claimed in the records before GitHub is asked (`release-runner/pressOnce.js`), so
  two tabs, or the server and the scheduled look, can't both start it. When GitHub gives no clear answer the page says so
  and nothing presses it again. Opening GitHub to start one by hand takes the waiting request back.
- **Going back is only for what was there.** A waiting "Go back" is dropped once something newer reaches the test shops, and
  test shops that went back are never offered to real shops as the next update.
- **Today** hears when Colophon's own update stopped, and when a request has waited over eight hours.

## Round two: what went wrong

- **Errors** (`control-room/errorsDesk.js`, `services/errors/errorBook.js`): people whose page breaks are shown an
  eight-letter code and told to quote it, but only Google's logs knew what it meant. Now the code goes in the find bar, or
  the box on this page, and says what happened, when and to which shop.
  - One record per distinct error, counted by day. A number, a name or a line that moved doesn't make a new one.
  - Email and home addresses, phone numbers, keys, passes and long numbers are taken out before anything is saved. A name
    on its own can't be told from any other word, so only the owner can read the page and records go after 30 days.
  - "Copy for Claude" gives the message, the place in the code and how often, ready to paste. Nothing is sent by itself.
  - Marked fixed, it opens again by itself when it returns, and that is on Today the same day. Otherwise Today hears of
    one only when people met it three times in a day.
  - A flood is counted, not saved one by one, and saving never holds an answer up for more than 1.5 seconds.
- **In shops this week** reads what shops' own websites and stockrooms wrote down, on request, and shows the same thing in
  several shops as one line: every shop wears one version, so it is one fix.

## Round three: getting in to help

- **Opening a real shop's admin** (`control-room/supportAccess.js sharedSupportAccess`): the visit buttons were built in the
  spring and never connected for shops in the shared system, so a shop could only be helped by asking its owner to
  describe the screen. They now sign in on that shop's own sign-in list, checked against the shop's own record each time.
  - Look only, for 30 minutes, is written in the shop's log before it opens. Changes still wait for the owner's yes.
  - It needs one permission in Google: the platform's server may sign as the shops' project. That lets a stolen platform
    server into every shop, so the owner gives it by hand, once: step 13 of the "Shared system" run, which a full run never
    includes. Until then Launch and each shop say so, and no visit is logged and no owner is emailed.
- **Turning off two-step sign-in** for somebody who lost their phone and their codes works for shops in the shared system,
  on that shop's list only. It asks why, and is logged first, as before.
- **Move the account** (`accounts/moveAccount.js`): an owner who lost their email waited for a person to change a dozen
  records by hand. The three-day wait, the emails to the old address and the review stay as they were; pressing it now
  makes the change.
  - Every shop is checked before the first change, and one that can't be stops it with nothing moved.
  - Cut short anywhere, the request can only be finished, never stopped, and the same press finishes it. The test stops it
    after each write in turn.
  - The old account lets go of the card, so whoever gets into the old address later can't charge it.
- An author's books move with them (`accounts/moveBooks.js`): the books in the stockroom that name the old address, and the
  list its rules trust, so the new address opens them and the old one doesn't. So does a place at a shop's front desk
  (`accounts/moveDesk.js`): their bookings, shifts and time off, and the daily list of clients.

## Round four: a shop's plan and bills, without opening Stripe

- **End its plan** (`services/billing/shopEndings.js`, Look after its bill on a shop's Money tab): at the end of what it has
  paid for, or today. Today goes through the closing sweep's own door, so the shop closes exactly as when its owner closes
  it: an email, 90 days to download or come back, then deletion. No money goes back by itself; Send money back is beside it.
- **Closed, and still billed.** Closing a shop for abuse (`closure.js`) stops its sales and never touched its plan, so its
  card went on being charged. Today and the shop's page now say so, with the button that ends it.
  A plan that ended with its shop still open (a press cut short, or before the nightly look) can be closed at once.
- **Try the card again** charges the card on file for one open bill. Stripe refuses a bill that is already paid, and a
  double press is one try, so nothing is ever charged twice. A decline is said in plain words.
- **Cancel this bill**: the owner owes nothing on it and gets a short email (`bill-let-go`).
- Each one asks first, is for the owner and people with the money role, and is written in the shop's log and the room's
  history. Tests use the pretend Stripe only.

## Round five: signing off the launch, and the test card key

- **Sign it off** (`control-room/launchDesk.js`, Behind the scenes › Launch): the Launch page always read the sign-offs in
  `platformState/launchEvidence`; writing one meant opening the database. Now each check folds out to what it covers and a
  short form. The rules for what counts are one file, `launchEvidence.js`, that reads and writes both.
- **A sign-off is the owner's word.** Nothing here does a review, and nothing here opens sign-up. Only the owner can sign,
  each one is dated and in the room's history, and it can be taken back. The go-ahead comes last: signing, trying or taking
  back anything else asks for it again.
- **It counts for one version.** A new deploy starts the list again, as before (docs/launch-readiness.md). The last
  version's sign-offs are kept beside the new ones, and the page says they start again. Every press carries the version the
  page showed, so one left open across an update signs nothing.
- While Colophon takes practice payments nothing can be signed; the page shows what each covers and says why.
- **Stripe's test key** can be pasted on Launch. It is Stripe's public key (every checkout shows it), so it isn't a secret; a
  secret, live or another account's key is refused. It goes on every test shop at once, and "Make the test shop" uses it when
  the repository variable is empty. Real shops are never touched.
