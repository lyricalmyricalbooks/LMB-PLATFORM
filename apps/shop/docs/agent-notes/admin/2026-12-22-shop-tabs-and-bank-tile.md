# Your shop in five tabs, and the wide bank tile, 22 December 2026

Both picked by the owner from the admin critique.

- **Your shop** (`GENERAL_TABS` in `ShopSettings.tsx`): Details, Web address, What you offer, Policies, Open or paused.
  Addresses: `#settings/general/address`, `/offer`, `/policies`, `/store`; `/details` and unknown ones open Details. An
  older copy of the admin opens the plain page for these, so platform emails can link to them.
- **One draft, one save bar.** Every tab stays mounted. A tab with unsaved edits shows a dot. Save with the shop name or
  email missing goes to Details.
- **Link to a card, not to a tab.** `jumpWhenShown("gs-policies")` opens the tab the card sits on, on any page built with
  `TabPanel`. Readiness items can name their card with `anchor`.
- **Bank lines to review** (`BankFeed` `variant="review"`): one row per line (what, category, amount, one button). The bank
  is one quiet line, and Check now, Connect another bank and Disconnect are in its menu. A bookkeeper gets Check now alone.
  The tile takes the full width up to 1400px, where a half-width row would crush the names.
- **Every page:** ⋯ buttons are round when pressed, and tabs on a touch screen are full height and no longer cut off below.
