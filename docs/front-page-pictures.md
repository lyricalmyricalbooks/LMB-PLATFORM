# The public website's pictures

`waitlist/pictures/` holds real pieces of the real product, never drawings and never stock photos of people or places
(Julian, 23 December 2026: "just stick to the colophon look and things inside the admin").

- `admin-*`: single tiles and lists cut from the sample admin (`apps/shop/admin-fixture.html`) at 2x or more, never a whole screen
  shrunk down. Pages: `overview` (today, best sellers, orders), `bookings` (the week), `inventory&busy=1&hidden=1` (shelf, check first),
  Online store (Mix your own). The sample shop is called Fern & Kiln. Retake one when its part of the admin changes.
- `product-*`, `book-*`: product cards from `page=catalog` (`&sold=books&hidden=1` for the books).
- `website-*`: every website to pick from as its own sample shop, 1500 by 1055, and four on a phone. Retake them with
  `npm run website-pictures` once a changed starter is live. Their photos belong to the sample shops, not to these pages.
- `helper-*`: the Helper's answers, for the pages `site/pages/switches.js` keeps hidden until it is open to real shops.

Keep each under about 120 KB, and give each its width and height in the page so nothing jumps while it loads.
