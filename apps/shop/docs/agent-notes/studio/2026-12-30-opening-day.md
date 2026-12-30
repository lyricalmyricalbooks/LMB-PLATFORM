# Opening day: a starter before its first products (30 December 2026)

What shoppers see until a shop has four products of its own, and what the owner sees the first time. Follows `2026-12-26-starter-samples.md`.

- `features/site/openingDay.ts` decides everything as the page is drawn; nothing is saved. `openingState` is null (page as before) with four products, `design.openingDay === false`, a services website, a website without a starter in `OPENING_PICTURES`, the designer's own edit mode, or when products couldn't be read.
- Only parts still marked `sample` change. The first says the opening's words, product rows share one run of products (the shop's own first, then wrapped things), one picture stays between them, and the rest wait. A part the owner edited is left alone; their product row is filled to the end of its line.
- A wrapped thing is shaped like a product (`wrapped: true`) so every card style can draw it, but has no price or address. Its card gets `wrappedAttrs`: `inert` and `data-wrapped`. Never put one in search, the bag, a count or structured data. Styles: `[data-wrapped]` in `styles/index.css`.
- "Tell me when": any link ending `#tell-me-when` opens `TellMeWhen.tsx`. The address goes to the newsletter list with source `opening-day`. With the newsletter off there is no button and the line changes.
- Words: Text & labels › Before your first products (`extras/opening-day/feature.ts`). Switch: Style › Products (`openingDay`), and `openingday` in the control room, which also brings back the "Sample" stickers.
- Pictures: `scripts/wrapped/things.mjs` (twelve drawings) and `scripts/wrapped/starters.mjs` (each starter's colours, tiles and scenes). `node scripts/build-wrapped.mjs` writes `public/starters/wrapped/`; `openingDay.test.ts` says when it is out of date. **A new starter needs an entry in both** `STARTERS` and `OPENING_PICTURES`, or its empty shop looks as it did before.
- Salon and Workshop have no entry yet: they need a "Booking opens soon" sign Julian has seen.
- The owner: `StudioWelcome.tsx` once (remembered in `studioUiState.ts` as `welcomed`). `previewBridge.ts` › `sampleLine` says "Samples. Click one to put yours there." beside the first row and covers the first card with "Your first product", by attributes and CSS only.
