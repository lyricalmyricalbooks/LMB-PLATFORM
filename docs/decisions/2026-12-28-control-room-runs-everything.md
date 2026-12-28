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
