# One website's own page (24 December 2026)

`/demo/starters/<id>` is the page behind "Look around" on the public Websites page. It now wears the public website's look
(`waitlist/site.css`: same bar, tiles and type, copied small into `demoShop/libraryPage.ts`, because the demo is built apart
from the public pages). Keep the two alike when one changes.

- The old list with filters at `/demo/starters/` is gone: it goes to `/websites`, and so does a website that isn't offered.
- French with `?lang=fr` (`demoShop/libraryFrench.ts`). A test fails when a website, a strength or a colour has no French.
- "More websites" uses the card pictures in `public/starters/thumbs/`.
