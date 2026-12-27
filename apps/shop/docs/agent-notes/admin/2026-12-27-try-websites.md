# Websites that open in Online store's list (27 December 2026)

Behind the control room's **Try websites in the list** (`trywebsites`), which starts off. Unlike the other "list" features a shop has it only when `platform/features.on` names it (`asked: true` in `control-room/features.js`), so nothing changes for a shop until Julian turns it on. Off, the page is exactly the one before.

- **`StarterTry.tsx`**: `StarterTile` (one open in the list), `StarterPairTile` (two compared, scrolling together), `StarterSheet` (either, over the page on a phone), `ShopSheet` (the owner's own shop, same way). They know nothing about drafts: the caller passes `onUse`. `StarterWindow` is the sample shop alone, with its picture under it, "Opening…" after 0.9 s and "Try again" when it doesn't open. Setup can use these too.
- **`WebsitePicker.tsx`** with `inPlace` puts the open one in its card's own place in the grid. It remembers each website's colour, page and screen while the page is open. `glide.ts` slides the other cards aside and keeps the open one still when going to the next. On a computer the browser's Back stays the page's own; on a phone it closes the sheet.
- **`YourWebsite.tsx`**: one window for live and draft with a switch, in place of two.
- **A shop that isn't open yet** gets the website it picks at once (`publishWebsite`), because nobody but the owner can see it. It asks the database whether the shop is still closed first, and with edits already waiting, or when that fails, the pick waits as a draft as before.
- **Made for**: `MADE_WITH_IN_MIND` in `websiteChoice.ts`. A new starter joins a line there; "Something else" lists the ones that suit any size.
- Checked in a real browser by `pnpm run test:online-store` (`STORE_SHOTS=dir` saves pictures; CI keeps them as `online-store-pictures`). Try it by hand at `admin-fixture.html?page=design&on=trywebsites&site=starter-gallery`; `&wall=1` is a shop that isn't open.
