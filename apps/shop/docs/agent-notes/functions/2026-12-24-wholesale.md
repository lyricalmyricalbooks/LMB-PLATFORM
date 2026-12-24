# Wholesale: trade prices, smallest order, trade order page (24 December 2026)

Plan step 3 of 11 (https://claude.ai/artifact/C2oyLSVgdg81Z4QBC5WmAK), designs https://claude.ai/artifact/FqW8zkCskfhtfRDyqUd37u.

- One set of rules, `src/shared/tradeRules.ts`: percent off, up to two quantity steps, smallest order (first time, then
  after), and whether shops may ask to join. It replaced `b2bPriceLists.ts`, which nothing used.
- Saved in `tradeRules/main` (owner only, never public). Shops are `stockists/{lower-case email}`; status `asked` is a
  shop that asked and is never priced as one. `paused` pays normal prices.
- A product's own wholesale price always wins over the shop-wide percent. Quantity steps count every size of a product
  together. Sold by weight or length gets only the everyday percent, because its quantity counts small steps.
- `priceOrder` works everything out again (`functions/tradeDesk.js` `tradePricer`): the page's figures are for show. An
  order below the smallest amount is refused with how much is missing. It counts products only.
- An order on terms is stored `paymentStatus: "paid"` with an open `invoice`; `invoiceOpen` says whether money is owed.
- `/account/trade` (`features/site/account/TradeOrder.tsx`) fills the ordinary bag and goes to the ordinary checkout. The
  shop's own order number is `poNumber` on the order: order page, packing slip, their account; a privacy erase blanks it.
- The welcome email (`tradeWelcome`) goes once per shop, on the owner's tap.
- Admin page: `src/app/admin/trade/`. It replaced the Stockists card on Customers. Look:
  `admin-fixture.html?page=trade&busy=1`, with `&trade=none|first|asked|error`.
- Control room: "Trade accounts" in What shops get counts shops that have approved one.
