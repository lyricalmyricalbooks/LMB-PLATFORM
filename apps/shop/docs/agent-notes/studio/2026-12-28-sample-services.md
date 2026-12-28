# Sample services before the first service (28 December 2026)

- The services side of `2026-12-26-starter-samples.md`, behind the same control room switch (`starterproducts`). `designerBookings.ts` › `standInBookings` decides: under four services of its own, a shop's price list, classes and team are filled with the starter's (else its trade's, else the general) samples.
- It gives two answers. `stage` is for the page being designed; `shopper` is for "See it as a shopper", View website, the Publish picture and check, and Check every page. `exact` in `previewBookings` means an empty list stays empty; `off` means the shop isn't taking bookings, as shoppers would find it.
- Until the shop's services are read (or the switch is off) nothing is marked and both answers are the old one.
- Page side: `data-service-id` and `data-person-id` on every list; `SAMPLE_BOOKINGS` tells `previewBridge.ts` which are samples. A click on a service carries `sampleService`; a click on a person, or on a button's own words, opens the part as before. A new layout for a price list needs `data-service-id` on its rows.
- `StudioAddService.tsx` saves like `overview/QuickFirstService.tsx`: pay in person, or free at 0. It turns online booking on unless unticked, and Undo turns it off again. `AddHereWindow` in `StudioAddHere.tsx` is the shared window.
- `withoutSampleLinks` (`starterDesign.ts`): a real shop's starter links to the shop page where the drawing links to a sample product. The sample shop keeps them. A design started before this keeps its old links; the check before publishing names them.
- Try it: `/studio-fixture.html?starter=starter-salon&sells=hair&empty=1&bookings=1&closed=bookings`. Checks: `designerBookings.test.ts` and "a new shop's sample prices" in `scripts/studio-e2e.mjs`.
