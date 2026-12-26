# The thank-you page, and every setting on the other starters (26 December 2026, round 8)

- **Thank-you page.** `previewPath(cartPage, { paid: true })` shows `/checkout?success=true&order_id=sample`. Before this the
  designer steered that address back to the form, so `showThanksOffer`, the "After the order" words and ten parts could not be
  seen. `paid` in StudioEditor is set by the switch above Parts, by Find › Thank-you page, and by opening anything
  `showsAfterPaying` knows (previewPaths.ts): add a new thank-you setting, word or part to that pattern.
- Checkout reads whether it was paid once, as it opens, so the two sides are loaded from the start (never `openInFrame`).
- The sample order's offer uses the preview's own products: checkout's list is empty when nothing could be read.
- **Settings another choice decides** (quietSettings.ts): the logo's side under a layout that places it, the phone name's side,
  sub-categories inside the Shop menu, the footer logo's height and middle, and where the sign-up box is.
- The side menu's links now follow "Space between links" (`--nav-gap`, half of it, because the links are stacked).
- **Audit.** `AUDIT_STARTER` runs open the phone menu's panel, look for the sign-up box on the shop page and for ordinary-case
  button words on a product page, and leave out settings that wait for a switch.
- **One note per choice.** `QUIET_ONCE_CSS` (quietSettings.ts) writes the "say it once" rules for every quiet group, so a new
  group needs no line in studio.css. The Classic header, a full-width bag and links a header layout places are groups too.
- **Capitals and Shadow on every button.** `buttonUppercase` and `buttonShadow` now reach the buttons a section draws by its own
  class (`buttonDetailsEverywhereCss`), from the first time each is picked (`…Everywhere` flags, lastPick.ts), so a website
  from before looks the same. A new button class goes in the lists in buttonStyleEverywhere.ts.
