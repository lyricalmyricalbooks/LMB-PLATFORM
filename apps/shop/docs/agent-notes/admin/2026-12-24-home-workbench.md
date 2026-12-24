# Home, "The workbench" (24 December 2026)

Julian: "home screen needs a big redesign". Two designs were shown and design A was picked
(https://claude.ai/artifact/Kw1rQsKbhtqvqvmQ1Z6kdG). It replaces "One list" (22 December). What was wrong before: setup
leftovers filled the first screen, the same job was counted in two places, and Home was rows of text where other pages have photos.

**What is on it.** One big tile with the day's main job and its photos, the week's money beside it, then small tiles that exist
only while they hold something, best sellers, and "When you have a minute" for everything that can wait.

- `HomePage.tsx` reads and decides, `homeJobs.ts` holds the rules (pure), `HomeTiles.tsx` draws, `home.css` is all its styles.
- **What leads:** appointments for a shop led by bookings; else the parcels; else the most pressing alert or job, beside the people
  it is about; else a calm line with the last orders. The page's one black button is always the lead's.
- **Never count a thing twice.** The parcels hide the late-parcels alert and the stockroom's unsent-orders to-do; Running out hides
  the low-stock alert, and lists a product once however many of its sizes are gone; Owed to you hides the invoices' to-dos.
  A new job on Home goes in `jobs` in `HomePage.tsx`, and any tile that already says it is named in `homeAlerts` or `stockroomJobs`.
- **Full rows.** `packHome` lays the tiles in sixths. Latest orders and Your website are fillers: they only complete a row.
  `homeJobs.test.ts` tries every mix of tiles.
- **When you have a minute** (`HomeMinute.tsx`): moving in and Grow your shop (drawn into the tile by `SetupStart` through
  `minuteSlot`, their lists open in a window), two-step sign-in, Connect Google and Tidy up. Never give one of these a card of its own.
- **On a phone** the small tiles become one short list under the lead (`SmallTile.lines`), then the money.
- Mark done hides a job on this browser until its count changes (`useHomeDone`). Alerts hide through their own rules.
- Before the shop opens Home is still its setup cards, with one "Needs you" list under them.
- An alert's button words and where it goes live in `alertWays.ts`, shared with the Alerts page.
- `HomeToday.tsx` is now `homeFigures.ts`, `HomeServices.tsx` is `homeBookings.ts`; `ConnectGoogleCard.tsx` is gone.

**Look at it:** `/admin-fixture.html?page=overview` with `&busy=1`, `&busy=1&orders=sent` (nothing to pack), `&busy=1&alerts=1`,
`&move=1`, `&sells=hair` (appointments), `&products=1`, `&setup=new`. Check 1440, 1024, 719 and 390 wide, day and night.
