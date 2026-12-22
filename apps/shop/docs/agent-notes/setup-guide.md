# One setup guide (8 December 2026)

Plan: https://claude.ai/artifact/XFPCWvHbGGZhDHHkfWjf2o, approved by Julian with every recommendation, then "like how
Shopify does it".

- **One list.** `firstWeek.ts` is the only setup list after Get started: `firstWeekSteps` (before opening) and `growSteps`
  (after). Groups: `ready` (needed), `extra` (optional), `launch` (Open your shop), `grow`. Needed tasks per shop kind are in
  `READY` (a Both shop gets both sets, ordered by its lead side). The mailing address check is part of the policies task.
- **One count.** `neededLeft(steps)` is the card's "N of M tasks complete" and the top bar's "Open · N to go"
  (`SetupStart` calls `setRunLeft`). Optional tasks never count.
- **Ticks.** Tasks tick themselves from the shop. Only the web address and sales tax ("I don't collect tax yet") and the
  move day can be ticked by hand. Optional tasks get Skip, stored as `done["skip-<id>"]` (no rules change).
- **Card.** `overview/SetupGuideCard.tsx` + `setupGuide.css`: one open row at a time, buttons go to the real page (the
  old side panel, `SetupStepDrawer`, is gone). Page names come from the shop's menu (`pageLabel`). Dismiss writes
  `hiddenAt` before opening and `done.growHidden` after; Help › Setup guide clears both (`adminApi.showSetupGuideAgain`,
  an update, so a shop without the document never gets one).
- **Grow your shop** shows while the shop is open, not put away, a task is left and there are fewer than five real paid
  orders (`showGrow`). The tell task records `done.tell` when a share button is used.
- **One opening moment.** `toggleUnderConstruction(false)` calls `announceShopOpened()` (event + session flag) and goes to
  Home; `SetupStart` celebrates with `WizardCelebration`. The old `ShopOpenedCard` and `ResumeSetupCard` are gone; a
  paused Get started shows the guide with "Continue step by step".
- Home's Tidy up skips readiness rows the guide covers or that aren't the owner's job (first-sale, deployment, hosting).

## Calmer opener (8 December 2026)

Mockups https://claude.ai/artifact/FMQGsityiiR1TdTCQumw4i, Julian picked "build all eight".

- **One action bar.** A step never draws its own Continue/skip buttons: it renders `<WizardActions primary later>`
  (`overview/WizardActions.tsx`), which portals into the opener's footer (`WizardFootSlot`) beside Back, and renders
  inline anywhere else. Putting a step off is always `LATER_LABEL` ("Do this later"); in-card actions that aren't "go on"
  (Add and publish product, Choose my product file, Check again, Open Shipping) stay in the card. The ✕ closes and keeps
  the owner's place; there is no Pause button and no "N of M done" pill (the rail's ticks are the count).
- **Phone.** The sheet's grid column is `minmax(0, 1fr)`: without it the title row and choice rows pushed the whole
  sheet past a phone's right edge. The phone stepper shows "Step N of M · name" with a thin bar.
- **What do you sell / What do people book** are tick tiles in `.rp-offer-grid`, never wrapping pill rows. Books is one
  tile (note shows once ticked); Something else stays last. Product group `not-parcel` is named "Downloads and gift cards".
- **Final step** names blockers with `openerTodoWords` (finalCheckStage.ts; add a plain line there for any new block
  check) with a `go` button that says what happens ("Set prices"), never a step number; the first blocker is the black button. A tab of `agree-terms` (the terms dialog, above the opener)
  doesn't pause the opener.
- **First product and first service forms** (22 December 2026) draw `WizardActions` themselves, so their save button sits in the
  footer; the stage around them must not draw a second bar. The product form shows its stock count, never a silent one.

## Agreeing to Colophon's terms before opening (8 December 2026, legal protection plan part 3)

- Ready to sell has a `colophon-terms` block (`termsAgreement.ts` `termsCheck`) until the owner has agreed to the terms
  in force now and clicked Agree, which records the opening promise (may sell what they list; own sales tax, refunds, shipping). Shops not on
  a plan get no row; an unreadable answer is a warning, never a lock-out.
- The platform keeps it (`terms/agreeing.js`): calls `terms` / `agree-terms` on the shop billing door, owner only,
  recorded on the registry row (`termsAgreement`, `openingPromise`, `termsAgreements` with who, when, network, version)
  and on the sign-up row so the change-notice sweep sees the new version.
- The row's page id `agree-terms` (`termsIds.ts`) never shows a page: Dashboard turns it into `TermsAgreeDialog` over the
  page the owner was on. The policies task opens it too once the terms are its only open part.
- Admin fixture: `?guide=1&plan=open&terms=needed` (or `changed`).
- **No tick box (Julian, 8 Dec 2026):** the agree dialog is only "Read the full terms", "Click Agree to accept them." and Agree. Don't add bullet points or a tick box back.
