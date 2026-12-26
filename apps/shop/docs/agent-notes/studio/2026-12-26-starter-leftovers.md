# Changing starter leaves nothing behind (26 December 2026)

- `themeSwitch.ts` › `withoutLastLook`: `applyLook` first takes out what the last look wrote (`design.themeBase.look`) where it
  still stands as written and the new look doesn't set it. The owner's edits, the shop's own switches (`SHOP_SWITCHES`) and the
  sample words stay out of it. A test applies every starter after every other one and expects the same as picking it first.
- It only knows the **last** look. A shop that switched before this keeps older leftovers; the two rules below hide the worst.
- The shop's drawing is never laid over a photo: not in a footer with `footerPhotoUrl`, not on a missing page with its photo
  behind. `quietSettings.ts` says so (`footer-drawing`, `missing-drawing`).
- `/page/contact` without a published Contact page shows the shop's email (`policyPages.ts` › `contactPageFrom`), kept out of
  search. Without an email it stays a missing page. A forward the owner set for that address still wins.
- `/collections/<a category the shop doesn't have>` still shows every product, on purpose, and stays out of search.
