# Plan changes and Try it first (24 December 2026, big designer plan stage 12)

Plan: https://claude.ai/artifact/GgYPHXcyLkS4rTWYgMUGrF. Replaces the Schedule publishing dialog; what it saved is unchanged.

**Where:** ⋯ › Plan changes…, Find anything, and the Publish question (Choose a time, Try it first). `StudioPlan.tsx` lies over the page like All pages; hidden before the shop exists.

**Calendar**
- Pure rules in `planCalendar.ts`: the month, the bars, and `shownAt`, which follows `functions/themeSchedule.js` (a look that ends gives way to the one before it, unless something else went live meanwhile). Change both together.
- The day's picture is the page being designed, in the look shoppers see then, with parts that come and go by themselves as they are at that moment. A dot marks a day a part of the live website comes or goes.
- Drag across days fills in both dates. `changeThemeSchedule` changes a plan's times and name, or only the end of one that is on. The bars take no clicks, so a press or a drag always lands on a day.
- `themeSchedule` stores designs whole, so the list never carries them; `scheduledDesign(id)` reads one when it is pictured.

**Try it first**
- Documents and the shopper's side: top of `features/site/tryout.ts`. `settings/website.tryout.base` must equal `designPublishedAt`, so any Publish or planned look ends a test at once, with no clean-up step that could fail.
- Counts: shoppers by the browser (+1 once, `designTests` rule), buyers only by the server after a real payment settles (`functions/tryoutCount.js`). Neither can stop or change a payment. Prices, products, stock and paying never differ.
- `tryoutAnswer.ts` is a sequential test, so looking every day doesn't make a false winner. In simulated tests of two equal looks, checked every day, about 2 in 100 named a winner. It never answers before 7 days and 20 buyers.
- Honest limits: only shoppers who accepted cookies take part. On a page the server draws first, a shopper of the new look sees the live one for a moment. Small shops get few answers, and the screen says so.
- The new look is public in `settings/tryout` while a test runs, as the live one is.

**Order of release:** rules and functions before the shop page (the usual pipeline). Without the rules the test screen says it isn't switched on.
