# The new way to start a shop (27 December 2026)

Behind the control room's **New way to start a shop** (`newstart`, off to start) and its parts `startsite`, `drawings`, `firstweek`, `cardsmail` (each `needs: "newstart"`, `asked: true`). `useStartParts()` (featuresApi.ts) gives the ids; `startWay.ts` turns them into `{ on, site, drawings, week, mail }` and shares them with the pages (`useStartWay`). Off, every page is the one before; a test for today's setup mocks `useStartParts` to `[]`.

- **SetupStart.tsx** still owns the state. With the way on it draws `StartHome` (words from the pure `startCards.ts`), `StartMade`, `StartOpened`, `StartRest` and, through HomePage's slots, `StartWeek`. The short pages are today's (`QuickFirstProduct`, `QuickFirstService`, `HoursStage`, `PaymentsStage`, `MakeItYours`) with a few lines behind `way.on`.
- **What goes on without asking** is in `startSetup.ts` and runs once (`done.startSet`). A website that won't go on is a card on Home and is tried again next visit.
- **Drafts** (`startDrafts.ts`): words in localStorage, the photo in IndexedDB, both on this device only. Saving or `Add another` drops them.
- **Drawings** (`startDrawing.ts`, `StartPhoto.tsx`): the same name always gives the same drawing (`riso/tileArt.tsx`), saved as an ordinary photo.
- **Emails** open a page with `#overview/start/<look|product|service|pay|hours>` (`startLink`). Add a page there and in `services/trial-tips`.
- **Guides**: `guides/startGuides.ts`, asked for with `askGuide`. They stay on the page they start on, so they aren't in `GUIDES`.
- **Home's website card** uses `LiveShop`; it can take another window without anything else changing.
- Checked in a real browser by `pnpm run test:start` (`START_SHOTS=dir` saves a picture of every step; CI keeps them as `start-pictures`), the sign-up by `walkthrough/browser-check.js` (`sign-up-pictures`). By hand: `admin-fixture.html?page=overview&setup=new&on=newstart,startsite,drawings,firstweek`, with the options at the top of `src/adminFixture/setupShop.ts`, and `/join/?preview=<test shop>&start=new`.
