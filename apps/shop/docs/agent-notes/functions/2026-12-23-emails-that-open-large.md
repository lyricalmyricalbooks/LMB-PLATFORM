# Emails that open large, and paper that matches (23 December 2026)

- **Shop emails** (`functions/emailTheme.js`, mirrored in `src/app/admin/emailTheme.ts`; the parity test compares them line
  for line). `risoLayout` puts the email's opening words on the accent tile. `emailOpening` takes the body's own first
  heading (`<h4>` small line, then `<h2>`) and removes it from the body; a body with no heading opens with its `subject`,
  where `[NEW ORDER] TP-1` reads "New order" over "TP-1". So never write the subject again as a heading in the body, and
  give an owner email an `<h4>` for what happened and an `<h2>` for who or how much. Subject tags stay as they are.
- **Lines and totals**: `risoLines`, `risoLine`, `risoTotal` draw the one tile used by order emails (`orderLinesTile` in
  `index.js`), the till receipt and the admin preview. Photos come from `orderPictures`, up to 12 products; an email never
  waits on or fails for one. A gift card's code goes through `risoCode`.
- Old inline boxes (outlined, amber, green, violet) are turned into soft tiles by `risoize`. New ones: use the shared parts.
- **Colophon's own emails** (`services/email/look.js`): each kind has a tile colour and a picture from `site/mail/`. A new
  kind needs a line in `LOOKS`; `catalog.test.js` fails without it.
- **Paper**: the packing slip, pick list and day list use `src/shared/documentKit.ts`. The tally sheet has its own page
  because its rows are sized to fill one sheet: keep its header and grand total within `TALLY_CHROME_PX`.
