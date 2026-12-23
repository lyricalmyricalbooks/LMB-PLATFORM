# Web address: Settings card and full-screen flow (23 December 2026)

- `CustomDomainCard.tsx` is the card in Settings › Your shop › Web address: the main address on a coloured tile, two ways to get one, and calm rows with rare actions in More. Everything else is `WebAddressFlow.tsx`, over the whole screen.
- Which page an unfinished address shows comes only from `viewOf(check)` in `customDomains.ts`, so closing and coming back lands on the right one. Add a new problem there first, with a row in its table test.
- The right half draws the owner's own shop with `overview/LiveShop.tsx`; its frame styles are repeated in `webAddress.css`, because the opener's sheet isn't loaded in Settings.
- The words Type, A, TXT, CNAME and CAA appear only as values to pick or copy at the seller. No other technical word.
- See every state in the fixture: `/admin-fixture.html?page=settings/general&busy=1&domain=waiting` (or `old`, `cloud`, `locked`, `allow`, `securing`, `taken`, `wanted`, `live`, `wwwleft`), then the Web address tab.
