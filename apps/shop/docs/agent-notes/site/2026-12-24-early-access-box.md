# "You're in early" on the product page (24 December 2026)

- `features/site/earlyAccess.ts` asks the server whether this shopper is in (the email's link, or signed in) only while early access is open. No answer, or a no, leaves the page as Coming soon. The link's pass is kept in this browser (`fm_early`) and taken out of the address, so a copied link isn't theirs.
- Let in: the page behaves like any product on sale (`isComingSoon` is false), with the box above Add to bag (`extras/pdp-early-access`) and "Up to 2 each." under it. All early pieces gone, or their most already bought: the box says so and the Coming soon button stays.
- The bag line carries `earlyPass`; `repriceCart` keeps the line only while early access is open.
- Studio's preview asks nobody. `window.__studioLaunchView = "early"` shows a made-up shopper let in; in the fixture, `/a11y-fixture.html?launch=early&patch={"b1":{…}}`.
