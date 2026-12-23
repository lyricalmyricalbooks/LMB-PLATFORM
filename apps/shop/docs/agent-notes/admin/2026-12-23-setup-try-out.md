# Setup pages: what the try-out on the test shops changed (23 December 2026)

- **Opening words are the whole line** (`studio/makeItYours.ts` `openingHeadline` / `withHeadline`): some openings keep their
  last words apart in `accentWord`. The field shows title and accent together; accent words still at the end keep their look.
- **The preview beside a setup page is sticky on a computer** (`overview/setupHome.css`), starting at the top of its panel, so
  it stays in view next to the long list of websites.
- **What do you sell uses line drawings, never photos** (`OfferStage.tsx`), sharing `GROUP_LOOK` with Settings.
- The admin fixture's `?page=overview&setup=new&ask=1` opens on that question (`&kind=both|services` for the others).
