# The fuller till (24 December 2026)

Customers, store credit, gift cards, rewards, held sales and sellers on Stockroom › Sales › Till. Rules: `stockroom/tillCounter.ts`
(pure, tested). Windows: `TillPay.tsx`, `TillPeople.tsx`, `TillDay.tsx`. Server: `functions/tillTabs.js`, action `till`.

- **Money order.** Credit, cards and a reward are taken by the server (`spend`) before the sale is recorded; the sale is recorded only
  when it says yes. A refusal (`TillRefusal`) took nothing. No answer may have taken something, so the till says `back` until it is
  heard. What the server still has to hear waits on the device (`lm-admin-till-tell`), written before the call, so a till closed
  halfway gives the money back when it opens again, after `TRYING_MS` (longer than the call can take).
- **A reward comes off the line prices** (`spreadReward`, whole cents, sometimes two rows for one product), so the stock history, tax and
  reports see the real price. Credit and gift cards are ways of paying and never change a price.
- `sold` is told only after the Undo has passed and the lines are stored. Points count what was paid in money (`paidMinor`).
- Several history rows with the same number and day are one sale (`withInPerson`, `src/shared/customerGroups.ts`).
- Sales on hold live on the device only and hold no stock. Bringing one back puts the current cart on hold.
- Sellers' names are the stockroom setting `tillPeople`; who is selling now is per device. No seller button shows until a name exists.
- No signal: the till sells as before; customers' credit and gift cards wait for a signal.
- Look at it: `admin-fixture.html?page=stockroom/pos&till=busy` (or `till=quiet`).
