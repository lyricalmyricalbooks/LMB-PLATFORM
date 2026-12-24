# Help, "Show me how" guides and the new owner's welcome

Julian, 24 December 2026: "help should be better, tours should be better" and "when new shop owners first enter the admin,
they should be prompted with a tour and how to". Design approved the same day. No AI in any of it.

- **Guides** (`admin/guides/guides.ts`, pure): 12 short guides, at most five stops. A stop rings the real button
  (`at`: a CSS selector, `=words on a button`, `~words of a heading`). `press` moves on when the owner presses it, `until`
  waits for a window to close, the rest have Next. `GuideRunner.tsx` never presses, types or saves anything. It replaced the
  21-stop tour (`walkthrough/` is gone).
- **Never write "book" as a verb** in a guide or an answer: `wordsFor` turns it into "product" for other shops.
- **Welcome** (`GuideWelcome.tsx`): the first time an owner opens the admin, over Home's setup cards but never over a setup
  page (`useSetupBusy` in `overview/firstStep.ts`). A five-stop tour and three guides for what the shop sells
  (`firstGuides`); after the tour it comes back once with the guides alone. Seen is kept on the device and in
  `adminPrefs/combinedTour` (`guides/seen.ts`), so it is offered once. Account menu › Take the tour opens it again.
- **Help page** (`HelpPage.tsx`): ask box, guides (ticked once done, kept on the device), answers. The answers live in
  `help/articles.js` as one short answer and `steps`; `help/helpLabels.test.js` fails when a button they name is gone.
- **"?"** (`pageHelp/`): every page, Home included, with the page's guide first.
- **The check**: `pnpm run test:guides` (`scripts/guide-check.mjs`, in the shop-admin-phone job) builds the fixture and
  walks every guide in a busy shop, and the welcome, tour and offered guides in brand-new shops of each kind, on a computer
  and a phone. `GUIDES=refund SHOTS=/tmp/x node scripts/guide-check.mjs` tries one and keeps pictures.
- Found by the check: Settings › Shipping › Profiles was a blank page in a shop with no shipping prices. It now opens on an
  empty profile, saved only on Save.
