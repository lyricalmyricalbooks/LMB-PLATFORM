# An update keeps the last build's files (24 December 2026)

**What happened.** During an update of the test shops, Test Press US showed an empty page for more than ten minutes. A Hosting deploy
swaps every file at once, but each shop's pages are drawn again one shop at a time afterwards, and Google's copies of a
page live five minutes and may be shown once more after that. Until then a page asks for files that are gone. The more
shops there are, the longer it lasts.

**Decision.** `clients/deploy.js` `pages` runs the shop's own `scripts/carry-previous-assets.mjs` just before the deploy: the
last build's files go out beside the new ones, one generation only. A deploy clears Google's copies, so one is
enough. It never stops a release. The first update after this one only writes the list; the guard works from the second.

**Also.** The release check knew a home page only by its product cards. A home page without any (a shop with no products yet, or
one an owner built from words and links) is healthy too, so the check now also accepts a visible link into the shop. The
candle website on Test Press US showed none for another reason: its rows asked for categories that shop doesn't have (#1565).
