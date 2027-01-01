# Live websites in the list (31 December 2026)

Julian: "Better photos for the starter websites … and they should all be scrollable and live." Design approved the same day:
https://claude.ai/artifact/NspSkbVwgTG91C6FRbrC3A

- **On for every shop.** The control room's `trywebsites` (now **Live websites in the list**) used to start off; it now starts on
  and turning it off gives the pictures and each website's own page back. It covers Online store and the shop's own setup page.
- **`StarterLive.tsx` `LiveStage`**: a computer and a phone on the website's own colour (`--tint`, made pale in CSS). The picture
  is always underneath, so a shop that is asleep, slow or broken is simply its picture. Used by `WebsiteCard` (`live`) and by
  setup's `LookStage` (`pick` makes it a radio choice). `setup` is for the page before a shop exists: the windows then load
  Colophon's own `/demo/` (`WebsiteFrame` `src`).
- **`liveQueue.ts`** decides which shops run: at most 8, one starting at a time, the card under the pointer first, then
  computers in view, then phones in view. One in view is never put to sleep for another in view.
- **The wheel** belongs to a card only after the pointer has rested on it (180 ms); passing over a card, or reaching the
  website's end, moves the page. Both screens move by share of the page, not by pixels.
- **Only where there is a mouse or trackpad.** On a touch screen the cards stay pictures (nothing could scroll them without
  trapping the page) and a tap opens the working shop. The same when the browser is saving data.
- **Two a row to start** (`Large previews`), three with `Compact previews`; one a row on a phone, two when compact.
- **An open website** shows the computer and the phone side by side; under 861px of room the phone goes and the window's own
  Computer / Phone switch comes back.
- Checked by `StarterLive.test.tsx`, `liveQueue.test.ts` and `pnpm run test:online-store`.
- **Pictures retaken on 1 January 2027**, all at double size: a computer one (1440 × 1800) and a phone one (780 × 1386) for every
  starter in every colour, the 12 shared colours too. They are WebP, which keeps one at about the weight of the old, half as sharp
  JPEG. `scripts/starter-thumbs.mjs` still compares at the old size, so its check is as strict as before.
