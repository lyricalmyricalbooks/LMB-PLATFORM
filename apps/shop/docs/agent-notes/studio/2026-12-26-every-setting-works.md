# Every setting works, or says why not (26 December 2026)

Julian: "features have to actually work". Every setting was tried on the Denim starter instead of the plain website: 53 did nothing
there, because its layout had taken them over.

- **`quietSettings.ts`** says beside a setting what decides it now, with one button that brings it back ("Use tabs"). A layout
  that takes a setting over needs a line there. `NEEDS` (`styleSchema.ts`) stays for a setting that waits for a switch.
- **`lastPick.ts`**: what is picked last shows. Picking a header colour clears the header's scheme and see-through header, so one
  Undo brings both back. Every write of a style in the designer goes through it.
- **Buttons › Style reaches the buttons in sections** (`features/site/buttonStyleEverywhere.ts`), and Soft is a light fill.
  Only once it is picked (`buttonStyleEverywhere`), so existing websites draw the same.
- **Zoom follows the mouse** also works when photos lie one below the other or in a grid.
- **The bag as a page of its own** opens in the designer (it said "Page not found"). `previewRoute` gives `{ templateId: "", bag: true }`.
- **The shop page at `/?catalog=true`** no longer has its title under the menu when the home page's header lies over a photo.
- **Find** is a button in the top bar. The ⋯ menu is in groups, and the size of the preview is not remembered.
- Header, footer and bag have their colours on their first page.

Check a starter: `AUDIT_STARTER=starter-denim AUDIT_SHARD=1/3 AUDIT_OUT=x.json node scripts/studio-control-audit.mjs`. A setting that
says why it is quiet counts as waiting; the rest need a reason in `scripts/studio-control-starter-baseline/starter-denim.json`.
