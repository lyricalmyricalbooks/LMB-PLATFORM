# Autopilot: what the control room does by itself (28 December 2026)

Julian, 28 December: "Continue improving the control room, more features. I also want things to be more automated".

Going through what a person still had to do by hand, or remember to look at, gave sixteen jobs worth handing over. They
are on one page, **Behind the scenes › Autopilot**, run by one scheduled job (`autopilot`, every 15 minutes).

## The rule

- **A job finds, then does. The switch only decides who presses.** Switched off, it still looks, and what it finds waits on
  the page with the same button for a person. So nothing has to be turned on to be useful.
- **On from the start:** jobs that only check, or tidy the platform's own records. Fix shops that need a repair, do a
  checking job again that stopped, start a stopped platform or test-shop run once more, clear errors that stopped
  happening, close settled questions.
- **Off from the start, for Julian to decide:** jobs that can bill, write to an owner or a shopper, close, change a shop or
  send an update. Do a billing or email job again that stopped, finish what a new shop is missing, carry on making a stuck
  new shop, send stuck emails again, lend a shop its free address, invite people off the waiting list, remind an owner whose payment failed, end the plan of a
  shop closed from here, keep plans in step with Stripe, remind a shop to answer its bank, send updates to every shop.
- **It presses the same buttons.** Every act goes through the desk its own page uses, with that desk's rules, words and
  history. It acts as `BY_ITSELF` (`controlRoom.js`), one object compared by identity that nothing from a browser can be.

## Keeping it safe

- **Once.** An act is claimed in `autopilotActions/<job>.<thing>` in a transaction before it starts. The thing's name holds
  the day its trouble began, so two servers, two presses or a run tried again do it once, and next year's trouble is new.
- **No guessing.** With no clear answer about something that reaches people or money, or when it was cut short part-way, it
  is never pressed again by itself: it says "Not sure it went out" and waits. An update that was taken back or did not go
  well is a person's to send again.
- **Too much means stop.** A job that finds far more than usual does none of it. One that fails three times in a row stops
  too. Both show on Today until a person starts them again; "Do all" allows that many once.
- **Said once.** Something done that didn't help is said once and not repeated. It leaves the list when it sorts itself out.
- **Polite.** Owners and the waiting list hear from it on their own daytime only. An update goes Monday to Thursday, nine to
  three, outside quiet weeks, after its days on the test shops, by the same request and the same checks as the button.
- **Its own brakes.** A switch each, "Pause all", and only the owner can use them. A job paused half-way through stops
  before its next thing.

## Telling Julian (the second round)

- **A morning email** (`control-room/morningNote.js`, 7:30): what needs him today in Today's own words, and what was done by
  itself since yesterday. With nothing to say, nothing is sent. One a day, and its switch is on the Emails page.
- **Two more phone alerts** (`services/ownerAlerts`): someone waiting (a question for over a day, or a new shop whose own
  tries are over), and Autopilot stopping one of its jobs. No names and nobody's words, as it shows on a locked screen.
- **A pause for each older job** (Runs by itself, `services/jobs` `JOB_SWITCHES`): nothing calls a paused job and it is never
  late. The ten that shops or a promise depend on can't be paused (`NEVER_PAUSED`).

## Left out on purpose

- Trades, refunds, deleting, closing a shop, privacy breaches, launch sign-offs and anything about who may sign in: a person
  decides each time.
- Answers to shop owners are not written ahead by AI: it costs money for each and the draft is a second away already.
- The jobs that write notes to Julian or run every few minutes are not done again: the next turn is close enough.
