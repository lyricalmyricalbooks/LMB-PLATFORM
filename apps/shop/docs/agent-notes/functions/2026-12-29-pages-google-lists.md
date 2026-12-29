# Which pages Google lists (29 December 2026)

`functions/searchFinding.js`, run by `googlePagesSweep` every 15 minutes, read through op `finding` in `adminReports.js`.

- Reads the shop's own `/sitemap.xml` and asks Google's URL Inspection about at most 10 pages a round and 60 a night, between
  1 and 6 in the shop's own time. Pages left out are asked again nightly, listed ones weekly. The first visit asks up to
  30 at once. Google allows 2,000 a day per property and it is free: keep the caps.
- Kept in server-only `helperSearch/index` inside the shop's folder; the browser never reads it directly.
- Does nothing while `searchfind` is off or the shop has no Google sign-in. A failed round waits 10 minutes.
