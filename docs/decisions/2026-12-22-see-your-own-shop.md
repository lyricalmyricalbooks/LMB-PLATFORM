# See your own shop before signing up (item 30)
Julian approved the design ("Yes, after the setup pages"). The front page's box takes the address of the shop someone has;
`/see-your-shop/` reads what any shopper can see there (`signup/shopLook.js`, the same careful reader as Bring your shop,
20 an hour per network) and draws it with the shop's own pages (`/demo/?own=1`, `apps/shop/src/demoShop/ownShop.ts`).
- What was found stays in the visitor's browser for 30 days (`see-your-shop/look.js`); the platform saves nothing before sign-up.
- A starter's sample words are promises this shop never made ("Free returns"), so its sections are rewritten from the
  shop's own facts, and any that could only be a claim are left out (`ownSections`; `ownShop.test.ts` checks every starter).
- Keep this shop signs up with it: the name, website and what it sells are filled in, and the products are read again as
  the signed-in owner and kept as the new shop's product file. A read that fails never stops the sign-up.
