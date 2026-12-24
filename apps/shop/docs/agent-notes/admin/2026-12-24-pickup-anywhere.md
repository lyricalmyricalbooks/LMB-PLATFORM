# No shop is assumed to be in Toronto (24 December 2026)

- Pickup starts from the shop's own address: `admin/pickupHome.ts` (`shopHome`, `nearArea`, `newPickup`). A shop with
  no province or state fills the pickup spot in first; nothing is saved and no tax province is guessed.
- "Near you" is the start of the shop's own code: three ZIP digits, two postal characters, or one letter for M and H.
  A saved `["M"]` keeps working. An empty saved list means everyone, so "Only the areas you list" refuses an empty one.
- Lists of codes use `CodesField`, which keeps the typed text. Parsing on every key used to eat the comma.
- Name the shop's clock with `timeZoneWords()` (`features/site/shopTime.ts`), never a city.
- A starter's made-up address becomes the shop's town on a real shop (`applyStarter`'s `place`); with no town the map is
  left out. Sample sites keep theirs. Starters' sample sentences still name their made-up shop's town.
- Examples use Vancouver / V6B 1A1 or Portland / 97205; sample emails say "Canvas tote bag", never a real customer or book.
- Stockroom: `lib/home-region.js` names the first shipping price after the sender's own province or state. Its stored key
  is still `ON`, so saved prices carry over. A label with no saved sender has no return address, never someone else's.
- Fixture: `/admin-fixture.html?page=settings/shipping/local&pickup=vancouver` (`portland`, or `new` for no address yet).
