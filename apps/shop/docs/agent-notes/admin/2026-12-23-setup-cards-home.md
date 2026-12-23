# Home's setup cards (23 December 2026)

Julian approved the design "A new path to creating a shop" (https://claude.ai/artifact/EAP3v7tRSQWEdDQfrrxG6q). It replaces the
step-by-step run (OnboardingWizard, startRun.ts, openList.ts, the final check page) and the setup guide for a shop that isn't open.

**How it works.** `overview/setupCards.ts` is pure: which cards a shop gets (products, services, both), whether each is done, what
stops opening, and the heading. `SetupHome.tsx` draws them; `SetupStart.tsx` opens each card's page and records it on
`firstWeek/start`. The page is a step in the browser's history (`history.state.setupPage`), so Back and reload work.

- A card is done from the shop's own facts (a live product, a card account, a booking page), never because a page was passed.
  "Not now" on a page only closes it.
- The website picked is published at once (`publishWebsite.ts`): the shop is private, and opening it must never show the plain
  starting design. Then **Make it yours** (`MakeItYours.tsx`): logo, colours, opening words, with the real shop beside it.
- **Open your shop?** (`OpenShopDialog.tsx`) asks for a missing address, starts the policies and delivery from ours and says so,
  lists anything else in the way, checks again fresh, then opens. A check that can't be read doesn't open the shop.
- Opening, from any button, writes `finalCheck { opened: true }` once: the setup emails stop on it.
- The top bar's Open button asks through `firstStep.ts` (`askToOpen`), so there is one way to open.
- Once open: Grow your shop (`SetupGuideCard.tsx`), as before.

**Look at it:** `/admin-fixture.html?page=overview&setup=new|some|ready&kind=products|services|both&site=<starter>&name=none`.
Phone pictures of the starters: `node scripts/starter-thumbs.mjs` writes `public/starters/phones/` with the website cards' pictures, and CI checks them.
