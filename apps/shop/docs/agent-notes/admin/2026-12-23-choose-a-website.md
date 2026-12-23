# Choose a website (23 December 2026)

Julian: the pictures didn't show exactly what a website looks like, and he didn't want a preview screen; "I want it to be
like Shopify". Design he approved: https://claude.ai/artifact/JXVaDURHry8NF57wbQg2QK.

- **Online store** (`DesignHome.tsx`): a Live card with the shop's own storefront drawn small on a computer and a phone
  (`ShopPicture.tsx`), then a Draft row when something waits. Edit sits on the Live card only when there is no draft, so
  the page has one place to edit and one Publish.
- **Choose a website** (`WebsitePicker.tsx`, `StarterCards.tsx`): tall pictures, name and colour dots, Mix your own last.
- **A website's own page** (`WebsitePage.tsx`): its working sample shop on top, details and colours below. It is a page
  (browser Back returns to its card), not a pop-up. Use this website makes a draft and goes back to Online store.
  `keepWalkInFrame` stops the sample shop's own links from adding to the browser's history.
- **Setup** uses the same cards and page (`LookStage.tsx` and `ChooseLookWelcome.tsx` open it over the step). Setup mode has
  no shop, so its frame is the public sample shop (`/demo/?starter=…&style=…&frame=1`).
- Styles are in `websites.css`; the dark stage's colours are the `--rp-show*` tokens.
- **Pictures**: `scripts/starter-thumbs.mjs`, 720×900 and 450×800 for each colour. CI's `starter-pictures` takes them again
  and fails when more than 0.3% of one changed (one missing heading is 0.5%). The run keeps what it drew under Artifacts, and prints the command to retake them. Never widen the limit to get past it.
- Fixture: `admin-fixture.html?page=design&mix=1&site=starter-gallery&style=stone`, `&draft=0` for nothing waiting.
- **Typefaces.** The picture taker waits for every typeface the page asks for and stops with its name if one never arrives.
  That found a real fault: the storefront skipped loading Inter, so shoppers without it installed saw a stand-in
  (`interFontLoads.test.ts`). A picture that differs only on GitHub is probably a typeface installed on your computer:
  hide it with a `FONTCONFIG_FILE` that rejects it and run the check again.
  The browser is told not to round letter widths (`--font-render-hinting=none`), or a word can move to the next line on
  GitHub only. To see what GitHub sees, set `CHROMIUM_PATH` to the headless shell, not to full Chromium.
