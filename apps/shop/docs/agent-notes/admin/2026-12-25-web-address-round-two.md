# Web address, round two (25 December 2026)

Follows `2026-12-23-web-address-*.md`. Server: `services/domains`; screens: `WebAddressFlow.tsx`, `customDomains.ts`.

- **The seller's own form.** `SELLERS` has `path` (the words to press) and `boxes` (what the form calls each box) for the
  five biggest sellers, read in their help pages on 25 December 2026. They are exact on-screen words, so they may be
  technical, like `pick`; `steps` still may not. A seller without them gets Type, Name and Value.
- **A name nobody owns.** `domains.connect` from the shop's admin asks the registry first (`readyFor`) and refuses with
  `not_registered`. Only for a name straight under an ending in `ENDINGS`; an unknown answer never stops anyone.
  `sure: true` skips it (bought a minute ago, or coming from the buying pages). Setup through the shop maker isn't checked.
- **A different address.** `instead` removes the unfinished address after the new one passed its checks. One that works,
  worked before, is main or sends the shop's emails is kept.
- **Nearly right lines.** `markSlips`: `slip: "name"` (the domain is in the name twice) or `"value"` (another
  `hosting-site=`). Looked for only while a line is missing.
- **A slow padlock.** `securingAt` on the entry; `slow: true` after a day changes only the words.
- Look at each state: `admin-fixture.html?page=settings/general&domain=waiting&seller=Porkbun`, `domain=slip`, `slow`,
  `broken`, and any typed name ending in `free.com`.
