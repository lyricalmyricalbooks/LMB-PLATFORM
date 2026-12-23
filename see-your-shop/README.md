# See your own shop

Type the address of the shop you have on the front page and see it in Colophon's websites, before signing up (item 30,
approved 22 December 2026). A shop with products but no photos is asked for one or two first. No website yet? A name and up to three photos draw it too.

- `app.js`: the page's steps (ask, read, no website yet, the shop itself) in English and French (`?lang=fr`).
- `look.js`: what is kept in the visitor's own browser (30 days), which websites suit, and the preview's address.
- `page.css` and `look/` (a generated copy of `shared/admin-look`).
- The reading is `signup/shopLook.js` (`POST /api/shop-look/name`, `/products`); the drawing is `/demo/?own=1`
  (`apps/shop/src/demoShop/ownShop.ts`); carrying it into sign-up is `join/keep.js` (`/join/?keep=1`).

Nothing is saved on the platform before sign-up, and the page is kept out of search engines. Try it in the walkthrough
with `hollowandpine.example`.
