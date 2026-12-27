# Settings › Shipping by place and by product group (27 December 2026)

Behind the control room's **New shipping pages** (`newshipping`), which starts off (`asked: true`, like `trywebsites`). Off, the pages are exactly the ones before (`ShippingOverview.tsx`, `ShippingProfilesWorkspace.tsx`). Julian approved the design on 27 December 2026.

- **`shipping/ShipDesk.tsx`** holds which page is open, the unfinished work and every save; `ShipOverview`, `ShipProfiles` (and `ShipStart`, a new one's first question), `ShipProfilePage`, `ShipPick`, `ShipPlaces`, `ShipWay` and `ShipDelete` only draw. All prices and rules are pure in **`shipWork.ts`**, and every price comes from `quoteShipping` with the unsaved changes in it, so a page never shows one checkout wouldn't charge.
- **The usual prices** are checkout's own rule: `general-profile`, or whichever profile comes first. A shop's first profile from Get started has a random id, and profiles are read in id order, so a second one could become everybody's prices. The desk therefore gives the first one the usual id before it makes a second (`adminApi.saveUsualShippingProfile`, one batch). The earlier pages don't.
- **`onlyThese`** on a profile: sent nowhere else on purpose, so Overview stops asking. Save sets it from whether there is an "Everywhere else"; "Leave it" sets it alone. **`looked`**: the owner said the filled-in prices are fine.
- **A price left empty** in a saved profile is free at checkout, not refused. Overview says so; the new page can't save one.
- **Unfinished work** stays on the device (`shipDrafts.ts`), so leaving never asks. A profile changed elsewhere meanwhile gets a line saying that Save replaces it.
- Windows open outside `.shn`: it is a size container, and some browsers hold a fixed box inside one.
- Menus and drop-downs are the shared ones as they are (`ActionMenu`, `SelectField`), as Julian asked.
- Checked in a real browser by `pnpm run test:shipping` (`SHIPPING_SHOTS=dir` saves pictures; CI keeps them as `shipping-pictures`). By hand: `admin-fixture.html?page=settings/shipping&on=newshipping&delivery=several` (`new`, `one`, `stop`, `many`, `none`; `&savefail=1`).
- The "Set shipping prices" guide points at the earlier pages' words. Give it these pages' stops when the switch goes on for everyone.
