# Updating the platform

How a change reaches the test shop and then real shops, in three steps. Nothing needs a tag, a version number or a
command typed by hand.

## 1. Merge

A pull request is checked (every test, the shop and stockroom in a real browser, on Linux and Windows) and merged when
all checks pass. Merging puts the platform's own pages live (`deploy.yml`, "Deploy the platform").

## 2. The test shop updates itself

Every merge goes to the test shop, https://lmb-test-shop.web.app, by itself ("Update the test shop",
`update-test-shop.yml`). It takes about 10 minutes. The run's summary page says, in plain words, which version the test
shop now runs and whether it passed the release check: a test purchase, the stockroom, the admin and a refund.

- A merge that only changes docs is skipped.
- Several merges close together: only the newest one is sent.
- A broken update (a part didn't update, a page doesn't answer) puts the test shop back on the version before, by itself.
- An older run started again changes nothing when the test shop already has a newer version; its summary says so.
- When only the release check fails, the test shop keeps the new version so it can be looked at, the run is red, and
  that version can't go to real shops.

Each version names its commit (`1.2.<run>-g<commit>`), so any version can be built again or gone back to. The control
room's Behind the scenes page shows which version the test shop runs and when it got it, and the shop's own admin says when it was
last updated (What's new).

## 3. Send the update to shops

In the control room: **Behind the scenes**, Next update for your shops, **Send to all shops**. It can be pressed once the
test shops have the update and their test purchase passed. With the start key
(server/README.md, "Start updates at once") it starts in seconds. Without it the request waits for `shop-pages.yml`, which
presses GitHub's button (`services/release-runner/run-send-request.js`) and can be taken back until then. That job is
set for every 15 minutes, but GitHub really ran it about four times a day in December 2026, so it can take hours.
The page then says whether it went out, stopped or never reported back.

It can also be started by hand on GitHub: Actions, "Send the update to shops", Run workflow, Run workflow. Leave the box empty: it sends the version the
test shop runs now. The test shop goes first and must pass the release check again; only then do real shops get it. If
a real project's check fails, it goes back to the version it had by itself, and the run says so.

Tick "Only say what it would do" for a look first, which changes nothing.

## Going back

- **Test shops, for now:** in the control room, Behind the scenes, Updates, "Start it from here", Your test shops: pick
  the earlier version and press **Go back**. (Or on GitHub: Actions, "Update the test shop", Run workflow, with the
  version typed in the box.) They stay on it until the next merge. Never use Re-run on an old run.
  Practised for real on 23 December 2026 (1.2.885 back to 1.2.883): the older website was sent out about 4 minutes after pressing
  Run, and every check had passed on all four test shops after 24. The next merge took them forward again by itself. Hold
  merges while the older version is needed, and trust the run's own release check: a page looked at just after another run
  starts may already be the newer version.
- **Test shops, for good:** revert the pull request on GitHub (its Revert button, then merge the revert). The test shop
  updates itself to the reverted main.
- **Real shops:** Behind the scenes, **Take every shop back one update**. For an older one still, run "Send the update to
  shops" on GitHub with an earlier version typed in the box (copy it from that merge's
  "Update the test shop" run). It goes through the same checks, test shop first.
- **Stop everything:** Pause updates, in the control room under Behind the scenes, Updates, stops any update before
  its next step. Resume updates there too.

## Safeguards

- Real shops only ever get a version that passed the release check on the test shop in the same run.
- One update at a time (a lock); a second one waits up to an hour for the first to finish.
- Only this repository's main branch can sign in to Google to deploy; there is no key anywhere in the repository.
- The rare jobs (readying a new shared project, the restore drill) stay in "Shared system"; "Make the test shop" makes
  the test shop from nothing once.
- After a shop's server code goes out, old copies of its own secret settings that no function uses any more are
  destroyed (`firebase functions:secrets:prune`, 5 December 2026), because Google bills every stored copy. It only
  touches Firebase's own secrets and never stops an update.
