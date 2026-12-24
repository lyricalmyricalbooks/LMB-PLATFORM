# The bell's window: alerts and what's new (24 December 2026)

Julian: "make this more robust", then "Build all of it" on https://claude.ai/artifact/6sE9GfzEdPHZLJeWwHwjgz.

- `WhatsNew.tsx` draws one window, styles in `alerts.css` (`bw-`). **Needs you:** up to five alerts, urgent first, each with its own
  button (`runAlert`, the same as Home and the Alerts page), then "See all" to `#alerts`. **What's new:** eight notes at a time by day,
  "New" on those newer than the last one seen, and a search over every note. On a phone the top bar's count opens it too.
- **Hiding ends.** `alertHides.ts` (pure): an urgent alert is back after a day, any other after a week, sooner if its orders change. The
  list lives in `adminPrefs/alertHides` with a copy on the device; whichever changed last wins. The old "hidden for good" list ends in a day.
- **Never a false all-clear.** "Nothing needs you" needs a finished check and nothing hidden. A read that fails joins `failedParts` in
  `Dashboard.tsx` (stock and the card account do now), and that alert can't be hidden. A new read for alerts must do the same.
- `cardAccountAlert` warns with the date while Stripe's deadline is still ahead (only once the account takes cards).

**Look at it:** `/admin-fixture.html?page=catalog&busy=1&alerts=many` and press the bell.
