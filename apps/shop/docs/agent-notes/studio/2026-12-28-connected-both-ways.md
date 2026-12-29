# The admin and the designer, connected both ways (28 December 2026)

Julian: "continue cross connecting the main app and the shop designer".

- `admin/connections.ts` is the ONE list. Each line is an admin place (`settings/shipping`, `spot/policies`) and the designer
  settings it shows in (`group/topic`, or `group/topic/key`). A new setting about something kept in the admin gets a line.
- Designer to admin: `AdminLink` (`studio/SettingsLink.tsx`) at the foot of a page of settings, drawn by `TopicSettings`, so a
  picked part's pages have it too. Only when most settings on the page belong to one place (`keptIn`); `quiet` lines never show
  there. Not before sign-up, and not for a page the shop doesn't have.
- Admin to designer: `OnYourWebsite.tsx` at the foot of the page, drawn once by `Dashboard.tsx`. Pages with a
  `WebsiteVisibilityBar` (`ownBar`) and the welcome offer have their own. Leaving with unsaved settings asks first.
- `StudioLocation.setting` (`o=checkout/ways`) opens a page of settings or one setting; `find` (`q=…`) opens Find with words. The
  admin's top search ends with "Look for “…” in the designer". "Back to designer" lands on the settings that were open.
- Exit goes back to the page the designer was opened from (`beforeDesigner`), a product or an order too; Online store otherwise.
- `admin-fixture.html?designer=1` opens the real designer inside the real admin, in memory.

The page budget (`scripts/page-budget-check.mjs`) leaves the "On your website" card out: it is always the foot of the page, and
a page with no list of its own (Settings > Shipping's overview) would otherwise count it as rows above the list.

The round trip is checked by `scripts/designer-links-check.mjs` (an admin check: it loads the whole admin, which the list of files for `studio-e2e.mjs` leaves out).
